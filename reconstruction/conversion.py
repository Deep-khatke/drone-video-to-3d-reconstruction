"""
open3d.TriangleMesh -> model.glb, plus the matching camera-pose axis
conversion so Person 5's viewer never has to think about COLMAP's
coordinate convention.

Axis conversion, precisely:
COLMAP/OpenCV convention is right-handed with X-right, Y-DOWN, Z-forward
(camera looks down +Z). glTF is right-handed with X-right, Y-UP,
Z-backward (camera looks down -Z). The fixed transform between the two
is a 180-degree rotation about the X axis:

    (x, y, z) -> (x, -y, -z)

We apply this to every mesh vertex and every camera position/rotation
before export. This does NOT solve "which way is gravity-up" in an
absolute sense - SfM has no gravity reference unless given IMU/GPS
priors, so the whole scene can still come out tilted relative to a
real-world horizon. That's a separate, harder problem; flagging it in
reconstruction_metadata.json rather than silently pretending it's
solved is the honest 48-hour answer.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import trimesh

from .schemas import CameraPose, ErrorCode

_COLMAP_TO_GLTF = np.diag([1.0, -1.0, -1.0])


class ConversionError(Exception):
    def __init__(self, error_code: ErrorCode, message: str, recommendation: str):
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.recommendation = recommendation


def _quat_wxyz_to_xyzw_flip(w: float, x: float, y: float, z: float) -> tuple[float, float, float, float]:
    """Apply the same 180-degree-about-X change of basis to a
    world-from-camera quaternion. Conjugating by diag(1,-1,-1) negates
    the y and z components of the vector part; w is unchanged."""
    return (w, x, -y, -z)


def mesh_to_glb(mesh, output_path: Path) -> Path:
    """mesh is an open3d.geometry.TriangleMesh with vertex colors already
    baked on (see mesh.py)."""

    vertices = np.asarray(mesh.vertices) @ _COLMAP_TO_GLTF.T
    faces = np.asarray(mesh.triangles)

    vertex_colors = None
    if mesh.has_vertex_colors():
        rgb = (np.asarray(mesh.vertex_colors) * 255).astype(np.uint8)
        alpha = np.full((rgb.shape[0], 1), 255, dtype=np.uint8)
        vertex_colors = np.hstack([rgb, alpha])

    tmesh = trimesh.Trimesh(
        vertices=vertices, faces=faces, vertex_colors=vertex_colors, process=False
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        tmesh.export(output_path, file_type="glb")
    except Exception as exc:  # noqa: BLE001
        raise ConversionError(
            ErrorCode.GLB_CONVERSION_FAILED,
            f"trimesh failed to export GLB: {exc}",
            "Check that the mesh has valid, non-degenerate geometry "
            "(no NaNs, at least one triangle).",
        ) from exc

    return output_path


def convert_camera_poses(poses: list[CameraPose]) -> list[CameraPose]:
    """Applies the same axis conversion to camera poses so they line up
    with the converted mesh in the same glTF-convention scene."""

    converted = []
    for pose in poses:
        x, y, z = pose.position
        new_position = [x, -y, -z]
        w, qx, qy, qz = pose.rotation
        new_rotation = list(_quat_wxyz_to_xyzw_flip(w, qx, qy, qz))
        converted.append(
            CameraPose(
                image=pose.image,
                camera_id=pose.camera_id,
                position=new_position,
                rotation=new_rotation,
                intrinsics=pose.intrinsics,
            )
        )
    return converted
