"""
Project state machine and store.

Guide section 15 says NOT to add a database. Projects live in an
in-memory dict plus a small JSON file per project on disk so the state
survives a restart (important for demo resilience). The state machine
enforces legal transitions so a stray call can't move a FAILED project
back to PROCESSING.
"""

from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

from ..config import get_settings
from ..models import (
    AnalyticsResponse,
    ProcessingError,
    ProcessingStage,
    ProjectStatus,
    SemanticObject,
)

# Legal transitions. CREATED -> UPLOADING -> PROCESSING -> COMPLETED,
# with FAILED reachable from any active state.
_ALLOWED: Dict[ProjectStatus, set] = {
    ProjectStatus.CREATED: {ProjectStatus.UPLOADING, ProjectStatus.FAILED},
    ProjectStatus.UPLOADING: {ProjectStatus.PROCESSING, ProjectStatus.FAILED},
    ProjectStatus.PROCESSING: {ProjectStatus.COMPLETED, ProjectStatus.FAILED},
    ProjectStatus.COMPLETED: set(),
    ProjectStatus.FAILED: set(),
}


class Project:
    def __init__(self, project_id: str, name: str):
        self.project_id = project_id
        self.name = name
        self.created_at = datetime.now(timezone.utc).isoformat()
        self.status: ProjectStatus = ProjectStatus.CREATED
        self.stage: Optional[ProcessingStage] = None
        self.progress: Optional[float] = None
        self.message: Optional[str] = None
        self.error: Optional[ProcessingError] = None

        self.video_filename: Optional[str] = None
        self.model_path: Optional[str] = None  # absolute path to model.glb
        self.analytics: Optional[AnalyticsResponse] = None
        self.objects: List[SemanticObject] = []
        # SIH differentiators
        self.capture_quality: Optional[dict] = None
        self.metric_scale: Optional[dict] = None
        self.confidence: Optional[dict] = None
        self.dynamic_masking: Optional[dict] = None

    # -- transitions ---------------------------------------------------------

    def transition(self, new_status: ProjectStatus) -> None:
        if new_status == self.status:
            return
        allowed = _ALLOWED.get(self.status, set())
        if new_status not in allowed:
            raise ValueError(
                f"Illegal transition {self.status.value} -> {new_status.value}"
            )
        self.status = new_status

    def fail(self, error: ProcessingError) -> None:
        # FAILED is reachable from any non-terminal state.
        if self.status not in {ProjectStatus.COMPLETED, ProjectStatus.FAILED}:
            self.status = ProjectStatus.FAILED
        self.error = error
        self.stage = None
        self.progress = None
        self.message = error.title

    def to_status_payload(self) -> dict:
        return {
            "project_id": self.project_id,
            "status": self.status,
            "stage": self.stage,
            "progress": self.progress,
            "message": self.message,
            "error": self.error,
        }

    def capture_quality_payload(self) -> Optional[dict]:
        return self.capture_quality

    def to_disk_dict(self) -> dict:
        return {
            "project_id": self.project_id,
            "name": self.name,
            "created_at": self.created_at,
            "status": self.status.value,
            "video_filename": self.video_filename,
            "model_path": self.model_path,
        }


class ProjectStore:
    """Thread-safe in-memory store with per-project JSON persistence."""

    def __init__(self) -> None:
        self._projects: Dict[str, Project] = {}
        self._lock = threading.RLock()
        self._counter = 0

    def _persist(self, project: Project) -> None:
        settings = get_settings()
        pdir = settings.project_dir(project.project_id)
        pdir.mkdir(parents=True, exist_ok=True)
        (pdir / "project.json").write_text(
            json.dumps(project.to_disk_dict(), indent=2)
        )

    def create(self, name: str) -> Project:
        with self._lock:
            self._counter += 1
            project_id = f"proj_{datetime.now().strftime('%Y%m%d')}_{self._counter:04d}"
            project = Project(project_id, name)
            self._projects[project_id] = project
            self._persist(project)
            return project

    def get(self, project_id: str) -> Optional[Project]:
        with self._lock:
            return self._projects.get(project_id)

    def save(self, project: Project) -> None:
        with self._lock:
            self._persist(project)

    def all(self) -> List[Project]:
        with self._lock:
            return list(self._projects.values())


# Singleton store used by the API layer.
STORE = ProjectStore()
