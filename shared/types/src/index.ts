// ── Core status types ──────────────────────────────────────────────────────────

export type JobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export type DatasetLifecycle =
  | "registered"
  | "ingested"
  | "parsed"
  | "quality_checked"
  | "normalized"
  | "profiled"
  | "curated"
  | "published"
  | "failed";

export type StorageLayer = "bronze" | "silver" | "gold";

export type ConnectorType =
  | "csv"
  | "json"
  | "postgresql"
  | "mysql"
  | "s3"
  | "rest_api"
  | "jdbc"
  | "mongodb"
  | "elasticsearch";

export type NotebookCellType = "sql" | "python" | "pyspark" | "markdown";

export type RecipeType =
  | "join"
  | "filter"
  | "aggregate"
  | "sql"
  | "python"
  | "pyspark"
  | "column_operations"
  | "date_parse"
  | "deduplicate"
  | "normalize";

export type OrgRole = "admin" | "analyst" | "viewer";

export type ProjectRole = "owner" | "analyst" | "viewer";

export type OrgPlan = "free" | "pro" | "enterprise";

export type ClassificationLabel = "PII" | "SENSITIVE" | "PUBLIC" | "INTERNAL";

export type GovernancePolicyType =
  | "access_control"
  | "retention"
  | "masking"
  | "classification";

export type AiFeature =
  | "sql_generate"
  | "sql_explain"
  | "python_generate"
  | "insights"
  | "pipeline_suggest";

// ── Auth types ─────────────────────────────────────────────────────────────────

export interface JwtPayload {
  sub: string;      // userId
  orgId: string;
  role: OrgRole;
  email: string;
  iat?: number;
  exp?: number;
}

// ── API envelope ───────────────────────────────────────────────────────────────

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  correlationId: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

// ── Dataset / Schema types ─────────────────────────────────────────────────────

export interface ColumnSchema {
  name: string;
  type: string;
  nullable: boolean;
  sampleValues?: unknown[];
}

export interface DatasetSummary {
  id: string;
  orgId: string;
  projectId: string;
  name: string;
  lifecycle: DatasetLifecycle;
  storageLayer: StorageLayer;
  storagePath?: string;
  rowCount?: number;
  sizeBytes?: number;
  version: number;
  columns: ColumnSchema[];
  createdAt: string;
  updatedAt: string;
}

export interface ConnectorConfig {
  id?: string;
  name: string;
  type: ConnectorType;
  config: Record<string, unknown>;
}

export interface ProfileSummary {
  rowCount: number;
  columnCount: number;
  missingByColumn: Record<string, number>;
  histograms: Record<string, Array<{ bucket: string; count: number }>>;
  correlations: Array<{ left: string; right: string; value: number }>;
}

// ── Notebook types ─────────────────────────────────────────────────────────────

export interface NotebookCell {
  id: string;
  type: NotebookCellType;
  source: string;
  status: JobStatus;
  output?: string;
  elapsedMs?: number;
}

export interface NotebookDocument {
  id: string;
  name: string;
  datasetIds: string[];
  cells: NotebookCell[];
  updatedAt: string;
}

// ── Flow / Orchestration types ─────────────────────────────────────────────────

export interface FlowNode {
  id: string;
  type: "dataset" | "recipe" | "output";
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
}

export interface FlowDefinition {
  id: string;
  orgId: string;
  projectId: string;
  name: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  createdAt: string;
  updatedAt: string;
}

// ── AI types ───────────────────────────────────────────────────────────────────

export interface AiInsight {
  type: "quality" | "pattern" | "anomaly" | "recommendation";
  severity: "info" | "warning" | "critical";
  column?: string;
  message: string;
  recommendation: string;
}

export interface AiPipelineSuggestion {
  nodeType: "recipe" | "notebook" | "dataset";
  recipeType?: RecipeType;
  title: string;
  reason: string;
  configHints: Record<string, unknown>;
}

// ── Catalog / Governance types ─────────────────────────────────────────────────

export interface CatalogTag {
  id: string;
  datasetId: string;
  tag: string;
  classification?: ClassificationLabel;
  addedBy?: string;
  addedAt: string;
}

export interface LineageEdge {
  id: string;
  sourceId: string;
  targetId: string;
  edgeType: "derived_from" | "joined_with" | "unioned_with";
  recipeId?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  orgId: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  detailsJson: Record<string, unknown>;
  ipAddress?: string;
  occurredAt: string;
}
