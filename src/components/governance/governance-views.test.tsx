import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NAV_GROUPS } from "@/components/layout/nav-config";
import { ApiError, catalogApi, specsApi } from "@/lib/api";
import type {
	ContractDetail,
	DeclaredCheck,
	DefinitionDetail,
	DefinitionSummary,
	PrivacyEntry,
} from "@/lib/spec-types";
import { tableFixture } from "@/test/metadata-fixtures";
import { ContractDetailView } from "./contract-detail-view";
import { ContractsView } from "./contracts-view";
import { DefinitionDetailView } from "./definition-detail-view";
import { DefinitionsView } from "./definitions-view";
import { PrivacyView } from "./privacy-view";
import { QualityView } from "./quality-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	specsApi: {
		definitions: vi.fn(),
		definition: vi.fn(),
		contracts: vi.fn(),
		contract: vi.fn(),
		quality: vi.fn(),
		privacy: vi.fn(),
	},
}));

const TABLE = "facility_silver.federated_pue_weekly";

beforeEach(() => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [{ ...tableFixture, id: TABLE }],
		coverage: "complete",
		source: "morax_preview",
	});
});

const summary: DefinitionSummary = {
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
	source_path: "resources/operations/facility_silver/federated_pue_weekly/resource.yaml",
};

const view: DefinitionSummary = {
	...summary,
	id: "facility_gold.v_pue",
	kind: "view",
	engine: null,
	has_contract: false,
	pii_classification: null,
};

const check: DeclaredCheck = {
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
	source_path: "resources/operations/facility_silver/federated_pue_weekly/contract.yaml",
	enforced_by: [TABLE],
};

function show(node: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("enables the read-only pages and keeps streams disabled", () => {
	const ready = Object.fromEntries(
		NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.href, item.ready]),
	);
	expect(ready["/tables"]).toBe(true);
	expect(ready["/contracts"]).toBe(true);
	expect(ready["/quality"]).toBe(true);
	expect(ready["/privacy"]).toBe(true);
	expect(ready["/streams"]).toBe(false);
	expect(ready["/streams/new"]).toBe(false);
	// Settings is the read-only Profile & session page (U36); it saves nothing, because the BFF
	// stores no per-user settings. Streams stay disabled: Morax declares no stream spec.
	expect(ready["/settings"]).toBe(true);
});

it("lists definitions, links details and filters by kind", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([summary, view]);
	show(<DefinitionsView />);
	const table = await screen.findByRole("table", { name: "Table definitions" });
	expect(within(table).getByRole("link", { name: TABLE }).getAttribute("href")).toBe(
		`/tables/${TABLE}`,
	);
	expect(within(table).getByText("contract")).toBeTruthy();
	fireEvent.change(screen.getByRole("combobox", { name: "Filter kind" }), {
		target: { value: "view" },
	});
	expect(screen.queryByRole("link", { name: TABLE })).toBeNull();
	expect(screen.getByText("Showing 1 of 2 Morax definitions")).toBeTruthy();
	expect(specsApi.definitions).toHaveBeenCalledWith({ includeExample: false });
});

it("explains a missing permission instead of showing an empty list", async () => {
	vi.mocked(specsApi.definitions).mockRejectedValue(new ApiError(403, "Forbidden"));
	show(<DefinitionsView />);
	expect(await screen.findByText(/do not allow access to Morax metadata/)).toBeTruthy();
});

it("shows the spec as written and labels the DDL as local only", async () => {
	const detail: DefinitionDetail = {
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
	vi.mocked(specsApi.definition).mockResolvedValue(detail);
	show(<DefinitionDetailView tableId={TABLE} />);
	expect(await screen.findByRole("figure", { name: "Specification source" })).toBeTruthy();
	expect(screen.getByText(/not the production/)).toBeTruthy();
	expect(screen.getByRole("link", { name: "View data contract" }).getAttribute("href")).toBe(
		`/contracts/${TABLE}`,
	);
	expect(screen.getByText("pii:none")).toBeTruthy();
});

it("lists contracts and shows a contract with the not-results note", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([
		{
			dataset: TABLE,
			namespace: "operations",
			version: "1.0.0",
			status: "draft",
			effective_from: "2026-11-04",
			description: "Weekly.",
			check_count: 1,
			enforced_by: [],
			example: false,
			source_path: check.source_path,
		},
	]);
	show(<ContractsView />);
	expect(await screen.findByRole("link", { name: TABLE })).toBeTruthy();
	expect(screen.getByText("no visible hook")).toBeTruthy();
	cleanup();

	const detail: ContractDetail = {
		dataset: TABLE,
		namespace: "operations",
		version: "1.0.0",
		status: "draft",
		effective_from: "2026-11-04",
		description: "Weekly.",
		check_count: 1,
		enforced_by: [TABLE],
		example: false,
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
	vi.mocked(specsApi.contract).mockResolvedValue(detail);
	show(<ContractDetailView dataset={TABLE} />);
	expect(await screen.findByText("Declared rules only.")).toBeTruthy();
	expect(screen.getByText("more_than 0")).toBeTruthy();
	expect(screen.getByText("192")).toBeTruthy();
	// "Read by" and "Run by": both name the job, and both open it.
	for (const link of screen.getAllByRole("link", { name: TABLE }))
		expect(link.getAttribute("href")).toBe(`/jobs/${TABLE}`);
});

it("filters declared quality rules by origin", async () => {
	vi.mocked(specsApi.quality).mockResolvedValue({
		checks: [check, { ...check, name: "building_not_null", origin: "column", severity: null }],
		results_connected: false,
		note: "Declared rules only.",
	});
	show(<QualityView />);
	expect(await screen.findByText("2 declared rules on 1 dataset")).toBeTruthy();
	fireEvent.change(screen.getByRole("combobox", { name: "Filter origin" }), {
		target: { value: "column" },
	});
	expect(screen.queryByText("rows_present")).toBeNull();
	expect(screen.getByText("building_not_null")).toBeTruthy();
	expect(
		within(screen.getByRole("table", { name: "Declared checks" })).getByText("not stated"),
	).toBeTruthy();
});

it("groups PII declarations by classification and hides examples by default", async () => {
	const entry: PrivacyEntry = {
		id: "odoo_bronze.crm_lead_fetch",
		kind: "table",
		namespace: "business",
		tier: "bronze",
		owner: "",
		classification: "bronze_cleartext",
		rationale: "Raw JSON may hold PII.",
		pii_columns: ["raw_payload"],
		reader_role: "odoo_pii_reader",
		ttl_rule: "fetched_at + INTERVAL 400 DAY",
		labeled_columns: [],
		example: false,
		source_path: "resources/x.yaml",
	};
	vi.mocked(specsApi.privacy).mockResolvedValue({
		entries: [
			entry,
			{ ...entry, id: "a.none", classification: "none", pii_columns: [], reader_role: null },
			{ ...entry, id: "example_silver.x", classification: "tokenized", example: true },
		],
		note: "Declared posture.",
	});
	show(<PrivacyView />);
	expect(await screen.findByRole("button", { name: "All (2)" })).toBeTruthy();
	expect(screen.queryByText("example_silver.x")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "bronze_cleartext (1)" }));
	expect(screen.queryByText("a.none")).toBeNull();
	expect(screen.getByText("odoo_pii_reader")).toBeTruthy();
});

const contract = (dataset: string, status: string | null, checks: number) => ({
	dataset,
	namespace: "operations",
	version: "1.0.0",
	status,
	effective_from: null,
	description: "",
	check_count: checks,
	enforced_by: [`${dataset}_job`],
	example: false,
	source_path: "resources/x/contract.yaml",
});

it("searches, filters and sorts contracts, kept in the address", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([
		contract("a.pue", "draft", 2),
		contract("b.wue", "active", 9),
		contract("c.wue", null, 5),
	]);
	show(<ContractsView />);
	const table = await screen.findByRole("table", { name: "Data contracts" });
	const names = () =>
		[...table.querySelectorAll("tbody tr td:first-child a")].map((a) =>
			a.getAttribute("aria-label"),
		);
	expect(screen.getByRole("link", { name: "a.pue_job" }).getAttribute("href")).toBe(
		"/jobs/a.pue_job",
	);
	fireEvent.change(screen.getByRole("searchbox", { name: "Search contracts" }), {
		target: { value: "WUE" },
	});
	expect(names()).toEqual(["b.wue", "c.wue"]);
	fireEvent.click(screen.getByRole("button", { name: "Declared checks" }));
	expect(names()).toEqual(["c.wue", "b.wue"]);
	expect(window.location.search).toBe("?q=WUE&sort=checks");
	fireEvent.change(screen.getByRole("combobox", { name: "Filter status" }), {
		target: { value: "not stated" },
	});
	expect(names()).toEqual(["c.wue"]);
	expect(screen.getByText("Showing 1 of 3 data contracts")).toBeTruthy();
	fireEvent.change(screen.getByRole("combobox", { name: "Filter status" }), {
		target: { value: "draft" },
	});
	expect(screen.getByText("No contracts found")).toBeTruthy();
});

it("searches declared rules by check, dataset or column", async () => {
	vi.mocked(specsApi.quality).mockResolvedValue({
		checks: [check, { ...check, name: "level_known", table: "other.table", column: "level" }],
		results_connected: false,
		note: "Declared rules only.",
	});
	show(<QualityView />);
	const box = await screen.findByRole("searchbox", { name: "Search rules" });
	fireEvent.change(box, { target: { value: "level" } });
	expect(screen.queryByText("rows_present")).toBeNull();
	expect(screen.getByText("1 declared rule on 1 dataset")).toBeTruthy();
});

it("sorts declared rules and links a dataset only when the catalog lists it", async () => {
	vi.mocked(specsApi.quality).mockResolvedValue({
		checks: [
			{ ...check, name: "b_rule", table: TABLE },
			{ ...check, name: "a_rule", table: "gone.table" },
		],
		results_connected: false,
		note: "Declared rules only.",
	});
	show(<QualityView />);
	// The dataset opens in the catalog; "Run by" on the same row opens the job.
	await waitFor(() =>
		expect(
			screen
				.getAllByRole("link", { name: TABLE })
				.some((link) => link.getAttribute("href") === `/catalog?table=${TABLE}`),
		).toBe(true),
	);
	expect(screen.queryByRole("link", { name: "gone.table" })).toBeNull();
	const names = () =>
		screen
			.getAllByRole("row")
			.slice(1)
			.map((row) => row.querySelector("td > div")?.textContent);
	expect(names()).toEqual(["b_rule", "a_rule"]);
	fireEvent.click(screen.getByRole("button", { name: "Check" }));
	expect(names()).toEqual(["a_rule", "b_rule"]);
});

it("says a contract is not declared instead of raising an alarm, and links the dataset", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(404, "none"));
	show(<ContractDetailView dataset={TABLE} />);
	expect(await screen.findByRole("heading", { level: 1, name: TABLE })).toBeTruthy();
	expect(screen.getByText(/No data contract is declared/)).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
	expect((await screen.findByRole("link", { name: TABLE })).getAttribute("href")).toBe(
		`/catalog?table=${TABLE}`,
	);
});

it("keeps a failed contract an error with a retry", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(503, "down"));
	show(<ContractDetailView dataset={TABLE} />);
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});

it("names a definition that is not there", async () => {
	vi.mocked(specsApi.definition).mockRejectedValue(new ApiError(404, "none"));
	show(<DefinitionDetailView tableId="no.such" />);
	expect(await screen.findByRole("heading", { level: 1, name: "no.such" })).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
});
