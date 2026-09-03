"""
Orchestrates the full frames -> GLB pipeline. This is the only module
that knows the PHASE ORDER; colmap_runner/pointcloud/mesh/conversion
each only know how to do their one job.

Golden rule: nothing below ever lets an exception escape to the caller.
Every phase-level error (ColmapError, MeshError, ConversionError,
ValidationError) is caught and turned into a FAILED ReconstructionResult
with a useful error_code/message/recommendation - Person 1's API layer
never needs a try/except around this call.
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path

from . import colmap_runner, conversion, mesh as mesh_module, pointcloud
from .schemas import (
    ErrorCode,
    GpuInfo,
    ReconstructionConfig,
    ReconstructionError,
    ReconstructionResult,
    ReconstructionStatus,
)
from .validation import ValidationError, validate_glb, validate_input_images

logger = logging.getLogger("drishti3d.reconstruction")

_PHASE_ERRORS = (
    ValidationError,
    colmap_runner.ColmapError,
    mesh_module.MeshError,
    conversion.ConversionError,
)


class EarlyStop(Exception):
    """Raised deliberately (not a bug) when registration quality is too
    low to justify spending GPU time on dense reconstruction."""

    def __init__(self, error: ReconstructionError):
        super().__init__(error.message)
        self.error = error


def _to_reconstruction_error(exc: Exception) -> ReconstructionError:
    return ReconstructionError(
        error_code=getattr(exc, "error_code", ErrorCode.UNKNOWN),
        message=getattr(exc, "message", str(exc)),
        recommendation=getattr(exc, "recommendation", "Check the logs for details."),
    )


def _failed_result(
    project_id: str,
    error: ReconstructionError,
    input_images: int,
    registered_images: int,
    registration_rate: float,
    elapsed: float,
    gpu: GpuInfo,
) -> ReconstructionResult:
    return ReconstructionResult(
        project_id=project_id,
        status=ReconstructionStatus.FAILED,
        input_images=input_images,
        registered_images=registered_images,
        registration_rate=registration_rate,
        processing_time_seconds=round(elapsed, 2),
        gpu=gpu,
        error=error,
    )


def run(
    frames_directory: str,
    project_id: str,
    output_dir: str | Path,
    config: ReconstructionConfig | None = None,
) -> ReconstructionResult:
    config = config or ReconstructionConfig()
    start = time.perf_counter()
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    gpu = colmap_runner.detect_gpu(config.use_gpu)
    logger.info("GPU: %s", gpu)

    input_images = 0
    registered_images = 0
    registration_rate = 0.0

    try:
        # --- Phase 1: validate input --------------------------------------
        validated = validate_input_images(frames_directory)
        input_images = len(validated)

        # --- Phase 2-4: feature extraction, matching, SfM -----------------
        db_path = out / "database.db"

        # Challenge (iv): mask dynamic objects out of feature extraction.
        mask_path = None
        mask_info = None
        if getattr(config, "mask_dynamic_objects", False):
            from . import masking

            mask_dir = out / "masks"
            mask_result = masking.generate_masks(frames_directory, mask_dir)
            mask_info = mask_result.to_dict()
            if mask_result.enabled and mask_result.total_images:
                mask_path = mask_dir
                logger.info(
                    "Dynamic masking: %d detections masked across %d/%d frames",
                    mask_result.dynamic_detections,
                    mask_result.images_masked,
                    mask_result.total_images,
                )

        colmap_runner.run_feature_extraction(
            db_path, Path(frames_directory), config.max_image_size, gpu.available,
            mask_path=mask_path,
        )
        colmap_runner.run_feature_matching(db_path, config.matcher_type, gpu.available)

        sparse_dir = out / "sparse"
        reconstruction = colmap_runner.run_sfm(db_path, Path(frames_directory), sparse_dir)

        registered_images = reconstruction.num_reg_images()
        registration_rate = round(100 * registered_images / input_images, 2)
        logger.info(
            "Registered %d/%d images (%.2f%%)", registered_images, input_images, registration_rate
        )

        # --- Early stop: don't burn GPU time on a doomed reconstruction ---
        if (registered_images / input_images) < config.min_registered_ratio:
            raise EarlyStop(
                ReconstructionError(
                    error_code=ErrorCode.INSUFFICIENT_REGISTRATION,
                    message=(
                        f"Only {registered_images} of {input_images} images were "
                        f"registered ({registration_rate}%), below the "
                        f"{config.min_registered_ratio * 100:.0f}% minimum."
                    ),
                    recommendation=(
                        "Capture the scene more slowly with greater overlap "
                        "between consecutive frames, and avoid motion blur."
                    ),
                )
            )

        # --- Camera poses + sparse cloud (always produced from here on) ---
        camera_poses = colmap_runner.extract_camera_poses(reconstruction)
        camera_poses = conversion.convert_camera_poses(camera_poses)

        sparse_cloud_path = out / "cloud_sparse.ply"
        sparse_points = colmap_runner.export_sparse_cloud(reconstruction, sparse_cloud_path)

        # --- Phase 5: dense reconstruction (requires CUDA) -----------------
        mesh_source_path = sparse_cloud_path
        warnings: list[str] = []

        want_dense = config.dense_reconstruction_enabled
        # Dense MVS needs CUDA. The pip pycolmap wheel is CPU-only, so we
        # look for a separately-installed CUDA COLMAP CLI (COLMAP_PATH). This
        # is independent of `use_gpu`, which controls CPU/GPU SIFT (the pip
        # wheel has no GPU SIFT, so feature extraction stays on CPU).
        dense_cli = colmap_runner._find_colmap_cli()
        dense_available = bool(dense_cli and colmap_runner._colmap_cli_has_cuda(dense_cli))

        if want_dense and not dense_available:
            warnings.append(
                "Dense reconstruction (patch-match stereo) requires a CUDA "
                "COLMAP. None found (set COLMAP_PATH to a CUDA colmap.exe), "
                "so meshing fell back to the sparse cloud. Quality will be "
                "noticeably lower."
            )
        elif want_dense:
            dense_dir = out / "dense"
            mesh_source_path = colmap_runner.run_dense_reconstruction(
                reconstruction, sparse_dir, Path(frames_directory), dense_dir, True
            )

        # --- Phase 6-7: cleanup + mesh ---------------------------------------
        dense_points = mesh_vertices = mesh_faces = None
        model_glb_path = mesh_output_path = None
        point_cloud_path = sparse_cloud_path

        if config.mesh_reconstruction_enabled:
            pcd = pointcloud.load_and_clean(mesh_source_path)
            if mesh_source_path != sparse_cloud_path:
                dense_points = len(pcd.points)

            point_cloud_path = out / "cloud.ply"
            pointcloud.export_cloud(pcd, point_cloud_path)

            tri_mesh = mesh_module.generate_mesh(pcd)
            mesh_vertices = len(tri_mesh.vertices)
            mesh_faces = len(tri_mesh.triangles)

            import open3d as o3d  # local import: only needed on this branch

            mesh_output_path = out / "mesh.ply"
            o3d.io.write_triangle_mesh(str(mesh_output_path), tri_mesh)

            # --- Phase 8-9: GLB conversion + validation ----------------------
            model_glb_path = conversion.mesh_to_glb(tri_mesh, out / "model.glb")
            validate_glb(model_glb_path)

        # --- cameras.json (always written once we get this far) --------------
        cameras_path = out / "cameras.json"
        cameras_path.write_text(json.dumps([c.model_dump() for c in camera_poses], indent=2))

        elapsed = time.perf_counter() - start
        status = ReconstructionStatus.WARNING if warnings else ReconstructionStatus.COMPLETED

        result = ReconstructionResult(
            project_id=project_id,
            status=status,
            model=str(model_glb_path) if model_glb_path else None,
            point_cloud=str(point_cloud_path),
            mesh=str(mesh_output_path) if mesh_output_path else None,
            camera_poses=str(cameras_path),
            input_images=input_images,
            registered_images=registered_images,
            registration_rate=registration_rate,
            sparse_points=sparse_points,
            dense_points=dense_points,
            mesh_vertices=mesh_vertices,
            mesh_faces=mesh_faces,
            processing_time_seconds=round(elapsed, 2),
            gpu=gpu,
            error=(
                ReconstructionError(error_code=ErrorCode.UNKNOWN, message="; ".join(warnings), recommendation="")
                if warnings
                else None
            ),
        )

    except EarlyStop as stop:
        elapsed = time.perf_counter() - start
        result = _failed_result(
            project_id, stop.error, input_images, registered_images, registration_rate, elapsed, gpu
        )
    except _PHASE_ERRORS as exc:
        elapsed = time.perf_counter() - start
        result = _failed_result(
            project_id,
            _to_reconstruction_error(exc),
            input_images,
            registered_images,
            registration_rate,
            elapsed,
            gpu,
        )
    except Exception as exc:  # noqa: BLE001 - last-resort safety net
        logger.exception("Unhandled error in reconstruction pipeline")
        elapsed = time.perf_counter() - start
        result = _failed_result(
            project_id,
            ReconstructionError(
                error_code=ErrorCode.UNKNOWN,
                message=f"Unexpected error: {exc}",
                recommendation="Check server logs; this is not a recognized failure mode.",
            ),
            input_images,
            registered_images,
            registration_rate,
            elapsed,
            gpu,
        )

    metadata_path = out / "reconstruction_metadata.json"
    metadata_path.write_text(result.model_dump_json(indent=2))
    return result
