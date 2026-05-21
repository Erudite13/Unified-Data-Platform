export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type DatasetLifecycle = "registered" | "ingested" | "parsed" | "quality_checked" | "normalized" | "profiled" | "curated" | "published" | "failed";
export type ConnectorType = "csv" | "json" | "jdbc" | "s3" | "mongodb" | "elasticsearch";
export type NotebookCellType = "sql" | "python";
export type RecipeType = "join" | "filter" | "aggregate" | "sql" | "python" | "column_operations" | "date_parse";
export interface ApiError { code: string; message: string; details?: unknown; }
export interface ApiResponse<T> { success: boolean; data: T | null; error: ApiError | null; correlationId: string; }
export interface ColumnSchema { name: string; type: string; nullable: boolean; sampleValues?: unknown[]; }
export interface DatasetSummary { id: string; name: string; lifecycle: DatasetLifecycle; rowCount?: number; columns: ColumnSchema[]; createdAt: string; updatedAt: string; }
export interface ConnectorConfig { id?: string; name: string; type: ConnectorType; config: Record<string, unknown>; }
export interface ProfileSummary { rowCount: number; columnCount: number; missingByColumn: Record<string, number>; histograms: Record<string, Array<{ bucket: string; count: number }>>; correlations: Array<{ left: string; right: string; value: number }>; }
export interface NotebookCell { id: string; type: NotebookCellType; source: string; status: JobStatus; output?: string; elapsedMs?: number; }
export interface NotebookDocument { id: string; name: string; datasetIds: string[]; cells: NotebookCell[]; updatedAt: string; }
