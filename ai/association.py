"""
association.py

MVP 2D -> reconstruction association (spec sections 10-12).

This is deliberately an approximation, not a monocular 3D localization
system. Language matters here: this module produces "approximate semantic
association", never "centimeter-perfect localization". If the required
reconstruction data isn't available, or a reliable association can't be
made, every output stays None ΓÇö detection remains valid without it.
"""

import logging
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("ai.association")


class ReconstructionAssociator:
    """Associates a 2D detection with reconstructed scene geometry.

    Consumes a plain dict/JSON structure from Person 3 ΓÇö never another
    person's internal Python classes ΓÇö expected roughly shaped like:

        {
          "cameras": {
            "<frame_id>": {"position": [x, y, z], ...}
          },
          "points": [
            {"position": [x, y, z], "frame_ids": [21, 47]},
            ...
          ]
        }

    Any missing piece degrades gracefully to None outputs. This class
    never raises ΓÇö a broken or absent reconstruction must not break
    detection.
    """

    def __init__(self, reconstruction_metadata: Optional[Dict[str, Any]] = None):
        self.metadata = reconstruction_metadata or {}
        self.cameras: Dict[str, Any] = self.metadata.get("cameras", {}) or {}
        self.points: List[Dict[str, Any]] = self.metadata.get("points", []) or []
        self.available = bool(self.cameras) and bool(self.points)
        if not self.available:
            logger.info(
                "Reconstruction metadata unavailable or incomplete ΓÇö "
                "association will return null positions for all objects."
            )

    def _camera_for_frame(self, frame_id: int) -> Optional[Dict[str, Any]]:
        return self.cameras.get(str(frame_id)) or self.cameras.get(frame_id)

    def associate(
        self, bbox: List[float], frame_id: int
    ) -> Tuple[Optional[List[float]], Optional[str], Optional[float]]:
        """Return (estimated_3d_position, semantic_region, association_confidence).

        Heuristic (spec section 11): find reconstructed points that were
        also observed in this frame, and pick the one nearest the camera
        as a coarse proxy for "what this detection is roughly pointing
        at". This is NOT a ray-cast intersection and should not be
        described as precise.
        """
        if not self.available:
            return None, None, None

        camera = self._camera_for_frame(frame_id)
        if camera is None:
            return None, None, None

        cam_pos = camera.get("position")
        if not cam_pos or len(cam_pos) != 3:
            return None, None, None

        candidates = [p for p in self.points if frame_id in p.get("frame_ids", [])]
        if not candidates:
            return None, None, None

        def dist(p: Dict[str, Any]) -> float:
            px, py, pz = p["position"]
            cx, cy, cz = cam_pos
            return ((px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2) ** 0.5

        nearest = min(candidates, key=dist)
        position = list(nearest["position"])

        # More candidate points sharing this frame = more ambiguity about
        # which one the detection actually corresponds to, so confidence
        # falls off with candidate count. Deliberately conservative.
        association_confidence = max(0.1, min(0.6, 1.0 / len(candidates)))

        return position, None, round(association_confidence, 4)
