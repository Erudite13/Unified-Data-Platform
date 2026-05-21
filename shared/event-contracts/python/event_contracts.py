from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4
from pydantic import BaseModel, Field
PipelineEventType = Literal["dataset.ingested", "dataset.parsed", "dataset.quality.checked", "dataset.normalized", "dataset.profiled", "recipe.executed", "notebook.executed", "dataset.published", "job.failed", "notification.created"]
class EventError(BaseModel):
    code: str
    message: str
    details: Any | None = None
class PipelineEvent(BaseModel):
    eventId: str = Field(default_factory=lambda: str(uuid4()))
    eventType: PipelineEventType
    correlationId: str
    tenantId: str
    projectId: str
    datasetId: str
    jobId: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    producer: str
    payload: dict[str, Any]
    error: EventError | None = None
