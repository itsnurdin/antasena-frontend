import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { PageMeta } from "@/components/portal/page-head";
import type {
	ContractDetail,
	ContractSummary,
	DeclaredCheck,
	DefinitionDetail,
	DefinitionSummary,
} from "@/lib/spec-types";

/** Records and a renderer shared by the tests of this folder. */

export const TABLE = "facility_silver.federated_pue_weekly";
const FOLDER = "resources/operations/facility_silver/federated_pue_weekly";

export const summary: DefinitionSummary = {
	id: TABLE,
	kind: "table",
	namespace: "operations",
	tier: "silver",
	owner: "facility-team",
	engine: "ReplicatedMergeTree",
	column_count: 1,
	pii_classification: "none",
	has_contract: true,
	example: false,
	source_path: `${FOLDER}/resource.yaml`,
};

export const definition: DefinitionDetail = {
	...summary,
	description: "Weekly PUE.",
	database: null,
	order_by: ["building"],
	partition_by: "tuple()",
	version_column: null,
	is_deleted_column: null,
	ttl_rule: null,
	ttl_rationale: "No TTL.",
	pii_rationale: "No PII.",
	pii_columns: [],
	pii_reader_role: null,
	federated: true,
	query: null,
	columns: [{ name: "building", type: "String", comment: "", labels: ["pii:none"] }],
	inherited_from: [],
	spec_text: "name: facility_silver.federated_pue_weekly\n",
	local_ddl: "CREATE TABLE IF NOT EXISTS x",
	contract_path: "resources/x/contract.yaml",
};

export const check: DeclaredCheck = {
	name: "rows_present",
	type: "row_count",
	origin: "contract",
	severity: "error",
	description: "Not empty.",
	table: TABLE,
	column: null,
	tolerance: { op: "more_than", value: 0 },
	params: null,
	query: null,
	expect_empty: null,
	source_path: `${FOLDER}/contract.yaml`,
	enforced_by: [TABLE],
};

export const contractRow = (
	dataset: string,
	status: string | null = "draft",
	checks = 1,
	namespace = "operations",
): ContractSummary => ({
	dataset,
	namespace,
	version: "1.0.0",
	status,
	effective_from: null,
	description: "",
	check_count: checks,
	enforced_by: [`${dataset}_job`],
	example: false,
	source_path: "resources/x/contract.yaml",
});

export const contract: ContractDetail = {
	...contractRow(TABLE),
	effective_from: "2026-11-04",
	description: "Weekly.",
	enforced_by: [TABLE],
	source_path: check.source_path,
	sla: { freshness_max_hours: 192 },
	guarantees: [],
	consumers: [],
	change_policy: null,
	support: null,
	checks: [check],
	spec_text: null,
	results_note: "Declared rules only.",
};

/** Renders a page of this folder. `namespaces` is what the session may read. */
export function show(node: ReactNode, namespaces: string[] = []) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	if (namespaces.length)
		client.setQueryDefaults(["session"], { gcTime: Number.POSITIVE_INFINITY });
	if (namespaces.length) client.setQueryData(["session"], { namespaces });
	return render(
		<QueryClientProvider client={client}>
			<PageMeta value={{ icon: "contracts" }}>{node}</PageMeta>
		</QueryClientProvider>,
	);
}
