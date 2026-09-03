"""
Analytics module adapter (Person 6's territory).

Contract (guide section 6):
    analytics.process(frame_result, reconstruction_result, ai_result)
        -> AnalyticsResult

Person 6 has not merged a real module into this tree yet. This adapter
computes analytics deterministically from the other modules' outputs —
this is a genuine aggregation, not fabricated data. When Person 6 ships
an `analytics/` package, delegate to it and flip USE_MOCK_ANALYTICS.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from ..models import (
    AnalyticsResponse,
    ConfidenceSummary,
    DynamicMaskingSummary,
    MetricScale,
    SemanticCategory,
    SemanticObject,
)
from ..utils import get_logger, log_module_event

logger = get_logger("backend.services.analytics")


def process(
    project_id: str,
    frame_result: Any,
    reconstruction: Dict[str, Any],
    ai_result: Dict[str, Any],
    metric_scale: Optional[Dict[str, Any]] = None,
    confidence: Optional[Dict[str, Any]] = None,
    dynamic_masking: Optional[Dict[str, Any]] = None,
) -> AnalyticsResponse:
    start = time.perf_counter()

    objects: List[SemanticObject] = ai_result.get("objects", [])

    vehicles = sum(1 for o in objects if o.category == SemanticCategory.VEHICLE)
    buildings = sum(1 for o in objects if o.category == SemanticCategory.BUILDING)
    people = sum(1 for o in objects if o.category == SemanticCategory.PERSON)
    vegetation = sum(1 for o in objects if o.category == SemanticCategory.VEGETATION)

    confidences = [o.confidence for o in objects]
    avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

    input_images = int(reconstruction.get("input_images", 0)) or getattr(
        frame_result, "selected_frames", 0
    )
    registered = int(reconstruction.get("registered_images", 0))
    reg_rate = reconstruction.get("registration_rate")
    if reg_rate is None:
        reg_rate = round(100 * registered / input_images, 2) if input_images else 0.0

    # Sum of module processing times we know about.
    proc_time = round(
        float(getattr(frame_result, "processing_time_seconds", 0.0))
        + float(reconstruction.get("adapter_time_seconds", 0.0))
        + float(ai_result.get("adapter_time_seconds", 0.0)),
        2,
    )

    response = AnalyticsResponse(
        input_images=input_images,
        registered_images=registered,
        registration_rate=float(reg_rate),
        sparse_points=int(reconstruction.get("sparse_points") or 0),
        dense_points=int(reconstruction.get("dense_points") or 0),
        objects=len(objects),
        vehicles=vehicles,
        buildings=buildings,
        people=people,
        vegetation=vegetation,
        average_detection_confidence=avg_conf,
        processing_time_seconds=proc_time,
        metric_scale=MetricScale(**metric_scale) if metric_scale else None,
        confidence=ConfidenceSummary(**confidence) if confidence else None,
        dynamic_masking=(
            DynamicMaskingSummary(
                dynamic_detections=dynamic_masking.get("dynamic_detections", 0),
                images_masked=dynamic_masking.get("images_masked", 0),
                total_images=dynamic_masking.get("total_images", 0),
                mean_masked_fraction=dynamic_masking.get("mean_masked_fraction", 0.0),
            )
            if dynamic_masking
            else None
        ),
    )

    elapsed = round(time.perf_counter() - start, 3)
    log_module_event(
        logger,
        project_id=project_id,
        module="analytics",
        status="COMPLETED",
        processing_time=elapsed,
    )
    return response
