// Mirrors src/api/v1/specs.py in antasena-backend: read-only views of what Morax DECLARES.

export type JsonValue =
	| string
	| number
	| boolean
	| null
	| JsonValue[]
	| { [key: string]: JsonValue };

export interface DefinitionColumn {
	name: string;
	type: string;
	comment: string;
	labels: string[];
}

export interface DefinitionSummary {
	id: string;
	kind: string;
	namespace: string;
	tier: string;
	owner: string;
	engine: string | null;
	column_count: number;
	pii_classification: string | null;
	has_contract: boolean;
	example: boolean;
	source_path: string;
}

export interface DefinitionDetail extends DefinitionSummary {
	description: string;
	database: string | null;
	order_by: string[];
	partition_by: string | null;
	version_column: string | null;
	is_deleted_column: string | null;
	ttl_rule: string | null;
	ttl_rationale: string | null;
	pii_rationale: string | null;
	pii_columns: string[];
	pii_reader_role: string | null;
	federated: boolean;
	query: string | null;
	columns: DefinitionColumn[];
	inherited_from: string[];
	spec_text: string | null;
	local_ddl: string | null;
	contract_path: string | null;
}

export interface DefinitionFilters {
	q?: string;
	namespace?: string;
	kind?: string;
	includeExample?: boolean;
}

export type CheckOrigin = "contract" | "column" | "sla" | "asset";

export interface DeclaredCheck {
	name: string;
	type: string;
	origin: CheckOrigin;
	severity: string | null;
	description: string;
	table: string | null;
	column: string | null;
	tolerance: Record<string, JsonValue> | null;
	params: JsonValue;
	query: string | null;
	expect_empty: boolean | null;
	source_path: string;
	enforced_by: string[];
}

export interface ContractSummary {
	dataset: string;
	namespace: string;
	version: string;
	status: string | null;
	effective_from: string | null;
	description: string;
	check_count: number;
	enforced_by: string[];
	example: boolean;
	source_path: string;
}

export interface ContractDetail extends ContractSummary {
	sla: Record<string, JsonValue>;
	guarantees: JsonValue[];
	consumers: JsonValue[];
	change_policy: JsonValue;
	support: JsonValue;
	checks: DeclaredCheck[];
	spec_text: string | null;
	results_note: string;
}

export interface QualityResponse {
	checks: DeclaredCheck[];
	results_connected: boolean;
	note: string;
}

export interface PrivacyColumn {
	name: string;
	labels: string[];
}

export interface PrivacyEntry {
	id: string;
	kind: string;
	namespace: string;
	tier: string;
	owner: string;
	classification: string | null;
	rationale: string | null;
	pii_columns: string[];
	reader_role: string | null;
	ttl_rule: string | null;
	labeled_columns: PrivacyColumn[];
	example: boolean;
	source_path: string;
}

export interface PrivacyResponse {
	entries: PrivacyEntry[];
	note: string;
}
