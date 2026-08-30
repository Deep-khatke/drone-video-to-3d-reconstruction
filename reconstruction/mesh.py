"""
Point cloud -> triangle mesh (guide Phase 7).

Poisson first (guide's recommendation for a general prototype); Ball
Pivoting as a fallback when Poisson can't produce a usable surface
(typically when the cloud is too sparse or the normals are noisy).
Open3D's Poisson reconstruction interpolates vertex colors from the
input cloud automatically when the cloud has colors, which is what we
rely on for the "vertex-color baked texture" strategy - no separate
color-transfer step needed.
"""

from __future__ import annotations

import numpy as np
import open3d as o3d

from .schemas import ErrorCode


class MeshError(Exception):
    def __init__(self, error_code: ErrorCode, message: str, recommendation: str):
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.recommendation = recommendation


def _poisson(pcd: o3d.geometry.PointCloud, depth: int = 9):
    mesh, densities = o3d.geometry.TriangleMesh.create_from_point_cloud_poisson(
        pcd, depth=depth
    )
    # Poisson extrapolates a watertight surface even where the cloud has no
    # support - trim the lowest-density 5% of vertices, which are almost
    # always these hallucinated "floaters" rather than real geometry.
    densities = np.asarray(densities)
    threshold = np.quantile(densities, 0.05)
    mesh.remove_vertices_by_mask(densities < threshold)
    return mesh


def _ball_pivoting(pcd: o3d.geometry.PointCloud):
    distances = pcd.compute_nearest_neighbor_distance()
    avg_dist = np.mean(distances) if len(distances) else 0.01
    radii = o3d.utility.DoubleVector([avg_dist * 2, avg_dist * 3, avg_dist * 4])
    return o3d.geometry.TriangleMesh.create_from_point_cloud_ball_pivoting(pcd, radii)


def generate_mesh(pcd: o3d.geometry.PointCloud, poisson_depth: int = 9):
    if len(pcd.points) < 100:
        raise MeshError(
            ErrorCode.MESH_GENERATION_FAILED,
            f"Only {len(pcd.points)} points in the dense cloud - too few "
            "to mesh.",
            "Check the dense reconstruction step; registration or MVS "
            "likely produced very little geometry.",
        )

    try:
        mesh = _poisson(pcd, depth=poisson_depth)
        if len(mesh.vertices) < 50 or len(mesh.triangles) < 50:
            raise ValueError("Poisson mesh degenerate (too few vertices/triangles)")
    except Exception:  # noqa: BLE001 - fall back rather than fail the run
        try:
            mesh = _ball_pivoting(pcd)
        except Exception as exc:  # noqa: BLE001
            raise MeshError(
                ErrorCode.MESH_GENERATION_FAILED,
                f"Both Poisson and Ball Pivoting meshing failed: {exc}",
                "The dense point cloud is likely too sparse or noisy to "
                "surface reconstruct; inspect cloud.ply directly.",
            ) from exc

    if len(mesh.vertices) == 0 or len(mesh.triangles) == 0:
        raise MeshError(
            ErrorCode.MESH_GENERATION_FAILED,
            "Mesh generation produced zero vertices or triangles.",
            "Inspect the dense point cloud for coverage gaps.",
        )

    mesh.compute_vertex_normals()
    return mesh
