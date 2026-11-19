// Mirrors src/modules/catalog/schemas.py in antasena-backend.

export type DriftStatus =
	| "ok"
	| "type_mismatch"
	| "missing_live"
	| "extra_live"
	| "name_only"
	| "no_live";

export interface ColumnInfo {
	name: string;
	declared_type: string;
	live_type: string | null;
	comment: string;
	drift: DriftStatus;
}

export interface LiveInfo {
	exists: boolean;
	rows: number | null;
	bytes: number | null;
	engine: string | null;
	modified_at: string | null;
}

export interface CatalogSummary {
	id: string;
	database: string;
	name: string;
	kind: string;
	namespace: string;
	tier: string;
	owner: string;
	description: string;
	federated: boolean | null;
	has_pii: boolean | null;
	example: boolean | null;
	column_count: number;
	rows: number | null;
	producer: string | null;
	/** false: found only in live ClickHouse, not declared in Morax. Absent on older backends. */
	declared?: boolean;
}

export interface OpenMetadataTable {
	id: string;
	fqn: string;
	name: string;
	description: string | null;
	tags: string[];
	owners: string[];
}

export interface CatalogInventory {
	items: CatalogSummary[];
	coverage: "complete" | "partial";
	source: "metadata_service" | "morax_preview" | "morax_clickhouse_preview";
}

export interface CatalogEntry extends CatalogSummary {
	openmetadata?: OpenMetadataTable | null;
	engine: string | null;
	order_by: string[];
	partition_by: string | null;
	ttl_rule: string | null;
	ttl_rationale: string | null;
	pii_classification: string | null;
	pii_rationale: string | null;
	query: string | null;
	source_path: string;
	columns: ColumnInfo[];
	live: LiveInfo;
	drift_count: number;
	upstream: string[];
	downstream: string[];
}

export type LineageKind = "table" | "view" | "materialized_view" | "job" | "external" | "unknown";

export interface LineageNode {
	id: string;
	kind: LineageKind;
	label: string;
	namespace: string | null;
	tier: string | null;
	depth: number;
}

export interface LineageEdge {
	source: string;
	target: string;
	via: string | null;
}

export interface Lineage {
	source?: "morax_preview" | "metadata_service";
	status?: "available" | "partial" | "unavailable";
	root: string;
	nodes: LineageNode[];
	edges: LineageEdge[];
	note: string;
}

export interface CatalogFilters {
	q?: string;
	namespace?: string;
	tier?: string;
	kind?: string;
	pii?: boolean;
	federated?: boolean;
	includeExample?: boolean;
}

export interface JobSummary {
	id: string;
	namespace: string;
	tier: string;
	owner: string;
	task: string;
	interval: string | null;
	output: string | null;
	dependencies: string[];
	source_path: string;
}

export interface JobDetail extends JobSummary {
	start_date: string | null;
	preset: string | null;
	window: Record<string, string>;
	hooks: string[];
	example: boolean | null;
}

export interface JobFilters {
	q?: string;
	namespace?: string;
	includeExample?: boolean;
}

export interface JobRun {
	run_id: string;
	state: string;
	run_type: string | null;
	logical_date: string | null;
	started_at: string | null;
	ended_at: string | null;
}

export interface JobRunsResponse {
	job_id: string;
	runs: JobRun[];
	count: number;
}

export interface WorkspaceRunsResponse {
	runs: (JobRun & { job_id: string })[];
	next_offset: number | null;
	truncated: boolean;
}
