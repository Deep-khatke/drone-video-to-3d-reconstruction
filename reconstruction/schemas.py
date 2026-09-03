"""
Pydantic schemas for the DRISHTI-3D reconstruction module.

These are the ONLY objects the rest of the system (Person 1's backend,
Person 5's viewer, Person 6's stats) should ever need to know about.
Nothing outside this package should import pycolmap, open3d, or trimesh
directly.
"""

from __future__ import annotations

from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


# --------------------------------------------------------------------------
# Config
# --------------------------------------------------------------------------

class ReconstructionConfig(BaseSettings):
    """
    Loaded from environment variables (or a .env file). See README.md for
    a description of each field.
    """

    model_config = SettingsConfigDict(env_prefix="", extra="ignore")

    colmap_path: str = Field(default="colmap", alias="COLMAP_PATH")
    use_gpu: bool = Field(default=True, alias="USE_GPU")
    use_mock_reconstruction: bool = Field(default=False, alias="USE_MOCK_RECONSTRUCTION")
    max_image_size: int = Field(default=2000, alias="MAX_IMAGE_SIZE")
    matcher_type: Literal["sequential", "exhaustive"] = Field(
        default="sequential", alias="MATCHER_TYPE"
    )
    min_registered_ratio: float = Field(default=0.7, alias="MIN_REGISTERED_RATIO")
    dense_reconstruction_enabled: bool = Field(
        default=True, alias="DENSE_RECONSTRUCTION_ENABLED"
    )
    mesh_reconstruction_enabled: bool = Field(
        default=True, alias="MESH_RECONSTRUCTION_ENABLED"
    )
    # Challenge (iv): mask dynamic objects (vehicles/people/animals) out of
    # feature extraction so they don't corrupt the static-scene geometry.
    mask_dynamic_objects: bool = Field(
        default=False, alias="MASK_DYNAMIC_OBJECTS"
    )


# --------------------------------------------------------------------------
# Core value objects
# --------------------------------------------------------------------------

class CameraPose(BaseModel):
    """One registered camera. Position/rotation are in the reconstruction's
    world frame AFTER the COLMAP -> glTF (Y-up) axis conversion, so
    downstream consumers (Person 5) never need to transform these again."""

    image: str
    camera_id: int
    position: list[float] = Field(min_length=3, max_length=3)
    rotation: list[float] = Field(
        min_length=4, max_length=4, description="Quaternion [w, x, y, z]"
    )
    intrinsics: Optional[dict] = None


class GpuInfo(BaseModel):
    available: bool
    name: Optional[str] = None
    vram_mb: Optional[int] = None


class ReconstructionStatus(str, Enum):
    COMPLETED = "COMPLETED"
    WARNING = "WARNING"
    FAILED = "FAILED"


class ErrorCode(str, Enum):
    INVALID_IMAGES = "INVALID_IMAGES"
    TOO_FEW_IMAGES = "TOO_FEW_IMAGES"
    FEATURE_EXTRACTION_FAILED = "FEATURE_EXTRACTION_FAILED"
    INSUFFICIENT_MATCHES = "INSUFFICIENT_MATCHES"
    INSUFFICIENT_REGISTRATION = "INSUFFICIENT_REGISTRATION"
    SFM_FAILED = "SFM_FAILED"
    DENSE_RECONSTRUCTION_FAILED = "DENSE_RECONSTRUCTION_FAILED"
    MESH_GENERATION_FAILED = "MESH_GENERATION_FAILED"
    GLB_CONVERSION_FAILED = "GLB_CONVERSION_FAILED"
    GLB_VALIDATION_FAILED = "GLB_VALIDATION_FAILED"
    COLMAP_NOT_FOUND = "COLMAP_NOT_FOUND"
    UNKNOWN = "UNKNOWN"


class ReconstructionError(BaseModel):
    error_code: ErrorCode
    message: str
    recommendation: str


class ReconstructionResult(BaseModel):
    """The single contract every other team member's code depends on.
    Mock mode and the real pipeline MUST both produce this exact shape."""

    project_id: str
    status: ReconstructionStatus

    model: Optional[str] = None
    point_cloud: Optional[str] = None
    mesh: Optional[str] = None
    camera_poses: Optional[str] = None

    input_images: int
    registered_images: int
    registration_rate: float

    sparse_points: Optional[int] = None
    dense_points: Optional[int] = None
    mesh_vertices: Optional[int] = None
    mesh_faces: Optional[int] = None

    processing_time_seconds: float
    gpu: GpuInfo

    error: Optional[ReconstructionError] = None
