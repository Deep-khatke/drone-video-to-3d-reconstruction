"""
Dense-cloud cleanup only. Deliberately conservative (guide section 18:
"do not aggressively remove points" - a hackathon demo should prioritize
preserving the scene over a textbook-clean cloud).
"""

from __future__ import annotations

from pathlib import Path

import open3d as o3d


def load_and_clean(
    ply_path: Path,
    voxel_size: float | None = None,
    nb_neighbors: int = 20,
    std_ratio: float = 2.5,
) -> o3d.geometry.PointCloud:
    """std_ratio=2.5 is intentionally loose (a stricter, more common
    default is ~2.0) so we don't strip real but sparse geometry."""

    pcd = o3d.io.read_point_cloud(str(ply_path))

    if voxel_size:
        pcd = pcd.voxel_down_sample(voxel_size)

    if len(pcd.points) > 0:
        pcd, _ = pcd.remove_statistical_outlier(
            nb_neighbors=nb_neighbors, std_ratio=std_ratio
        )

    if not pcd.has_normals():
        pcd.estimate_normals()
        pcd.orient_normals_consistent_tangent_plane(k=15)

    return pcd


def export_cloud(pcd: o3d.geometry.PointCloud, output_path: Path) -> int:
    o3d.io.write_point_cloud(str(output_path), pcd)
    return len(pcd.points)
