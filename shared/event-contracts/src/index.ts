export const EXCHANGE = "udp.pipeline";

export const QUEUES = {
  ingestion:     "udp.ingestion",
  parsing:       "udp.parsing",
  quality:       "udp.quality",
  normalization: "udp.normalization",
  profiling:     "udp.profiling",
  recipes:       "udp.recipes",
  notebooks:     "udp.notebooks",
  storage:       "udp.storage",
  notifications: "udp.notifications",
  projects:      "udp.projects",
  catalog:       "udp.catalog",
  governance:    "udp.governance",
  compute:       "udp.compute",
} as const;

export type PipelineEventType =
  // Dataset lifecycle
  | "dataset.ingested"
  | "dataset.parsed"
  | "dataset.quality.checked"
  | "dataset.normalized"
  | "dataset.profiled"
  | "dataset.published"
  | "dataset.tagged"
  // Recipe / notebook
  | "recipe.executed"
  | "notebook.executed"
  // Flow / orchestration
  | "flow.run.started"
  | "flow.run.completed"
  | "flow.run.failed"
  // Compute / Spark
  | "compute.job.submitted"
  | "compute.job.completed"
  | "compute.job.failed"
  // Project management
  | "project.created"
  | "project.deleted"
  // Errors / notifications
  | "job.failed"
  | "notification.created";

export interface PipelineEvent<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: PipelineEventType;
  correlationId: string;
  tenantId: string;       // orgId
  projectId: string;
  datasetId: string;
  jobId: string;
  timestamp: string;
  producer: string;
  payload: TPayload;
  error?: { code: string; message: string; details?: unknown } | null;
}

export function nextRoutingKey(eventType: PipelineEventType): string {
  return eventType;
}
