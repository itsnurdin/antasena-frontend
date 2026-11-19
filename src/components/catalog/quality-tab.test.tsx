import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, metadataApi, specsApi } from "@/lib/api";
import type { ContractDetail, DeclaredCheck } from "@/lib/spec-types";
import { datasetFixture, tableFixture } from "@/test/metadata-fixtures";
import { TableDetail } from "./table-detail";

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./lineage-graph", () => ({ LineageGraph: () => <p>Lineage diagram</p> }));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	catalogApi: { table: vi.fn(), list: vi.fn(), lineage: vi.fn() },
	metadataApi: { dataset: vi.fn() },
	specsApi: { contract: vi.fn() },
}));

const check: DeclaredCheck = {
	name: "incident_id_not_null",
	type: "not_null",
	origin: "column",
	severity: "error",
	description: "Every incident has an id",
	table: null,
	column: "incident_id",
	tolerance: null,
	params: null,
	query: null,
	expect_empty: null,
	source_path: "resources/operations/proactive_silver/incident/contract.yaml",
	enforced_by: ["proactive_silver.incident_check"],
};
const contract: ContractDetail = {
	dataset: tableFixture.id,
	namespace: "operations",
	version: "1.2.0",
	status: "active",
	effective_from: "2026-11-01",
	description: "Incident contract",
	check_count: 1,
	enforced_by: ["proactive_silver.incident_check"],
	example: false,
	source_path: check.source_path,
	sla: { freshness_max_hours: 24, freshness_column: "ingested_at" },
	guarantees: [],
	consumers: [],
	change_policy: null,
	support: null,
	checks: [check],
	spec_text: null,
	results_note: "Declared rules only. A declared rule is not a passing test.",
};

function open(initialTab = "quality") {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={client}>
			<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab={initialTab} />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.mocked(catalogApi.table).mockResolvedValue(tableFixture);
	vi.mocked(catalogApi.list).mockResolvedValue([tableFixture]);
	vi.mocked(catalogApi.lineage).mockResolvedValue({
		root: tableFixture.id,
		nodes: [],
		edges: [],
		note: "",
	});
	vi.mocked(metadataApi.dataset).mockResolvedValue(datasetFixture);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("lists the declared rules from the Morax contract and says results are not connected", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	open();
	expect(await screen.findByRole("table", { name: "Declared checks" })).toBeTruthy();
	expect(screen.getByText("incident_id_not_null")).toBeTruthy();
	expect(screen.getByText("Every incident has an id")).toBeTruthy();
	expect(
		screen.getByText("Declared rules only. A declared rule is not a passing test."),
	).toBeTruthy();
	expect(screen.getByText(/No check results are shown/)).toBeTruthy();
	expect(screen.queryByText("Quality not configured")).toBeNull();
	expect(screen.getByRole("link", { name: /Open the data contract/ }).getAttribute("href")).toBe(
		`/contracts/${encodeURIComponent(tableFixture.id)}`,
	);
	expect(specsApi.contract).toHaveBeenCalledWith(tableFixture.id);
});

it("says plainly that no contract is declared when the BFF answers 404", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(404, "not found"));
	open();
	expect(await screen.findByText("No data contract is declared for this dataset")).toBeTruthy();
	expect(screen.queryByRole("table", { name: "Declared checks" })).toBeNull();
	expect(screen.getByText(/No check results are shown/)).toBeTruthy();
});

it("shows a retryable error, not an empty or passing state, when the rules cannot be loaded", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(503, "down"));
	open();
	expect(await screen.findByText("Declared quality rules could not be loaded")).toBeTruthy();
	expect(screen.queryByText("No data contract is declared for this dataset")).toBeNull();
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByText("incident_id_not_null")).toBeTruthy();
});

it("shows an empty contract as 'no rules declared', never as all-passing", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue({ ...contract, checks: [], check_count: 0 });
	open();
	expect(await screen.findByText("The contract declares no quality rules")).toBeTruthy();
	expect(screen.queryByRole("table", { name: "Declared checks" })).toBeNull();
	expect(screen.queryByText(/\bpassed\b|all checks/i)).toBeNull();
});

it.each([503, 504])("keeps declared rules available when enrichment returns %s", async (status) => {
	vi.mocked(metadataApi.dataset).mockRejectedValue(new ApiError(status, "fixture failure"));
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	open();
	expect(await screen.findByText("incident_id_not_null")).toBeTruthy();
	expect(await screen.findByText("Supplemental metadata unavailable")).toBeTruthy();
	expect(screen.getByText(/No check results are shown/)).toBeTruthy();
	expect(screen.queryByText("Contract as supplied by the metadata service")).toBeNull();
});

it("reports partial enrichment alongside the declared contract", async () => {
	vi.mocked(metadataApi.dataset).mockResolvedValue({
		...datasetFixture,
		status: "partial",
		contract: null,
	});
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	open();
	expect(await screen.findByText("incident_id_not_null")).toBeTruthy();
	expect(await screen.findByText("Supplemental metadata is incomplete")).toBeTruthy();
});

it("shows declared rules while enrichment is still loading", async () => {
	vi.mocked(metadataApi.dataset).mockReturnValue(new Promise(() => {}));
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	open();
	expect(await screen.findByText("incident_id_not_null")).toBeTruthy();
	expect(screen.getByText("Loading supplemental metadata…")).toBeTruthy();
});

it("retries supplemental metadata without hiding the declared contract", async () => {
	vi.mocked(metadataApi.dataset)
		.mockRejectedValueOnce(new ApiError(503, "offline"))
		.mockResolvedValue({
			...datasetFixture,
			contract: {
				version: "1.2.0",
				status: "active",
				sla: {},
				quality: {},
				guarantees: ["Declared fixture guarantee"],
				consumers: [],
			},
		});
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	open();
	expect(await screen.findByText("incident_id_not_null")).toBeTruthy();
	fireEvent.click(await screen.findByRole("button", { name: "Retry supplemental metadata" }));
	expect(await screen.findByText("Contract as supplied by the metadata service")).toBeTruthy();
	expect(screen.queryByText("Supplemental metadata unavailable")).toBeNull();
	expect(screen.getByText("incident_id_not_null")).toBeTruthy();
	expect(specsApi.contract).toHaveBeenCalledTimes(1);
});

it("shows declared freshness during enrichment failure and keeps observations unavailable", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	vi.mocked(metadataApi.dataset).mockRejectedValue(new ApiError(504, "fixture timeout"));
	open();
	const declared = within(
		await screen.findByRole("region", { name: "Declared freshness target" }),
	);
	expect(declared.getByText("24 h")).toBeTruthy();
	expect(declared.getByText("ingested_at")).toBeTruthy();
	const observed = within(screen.getByRole("region", { name: "Observed quality and freshness" }));
	expect(observed.getAllByText("Unavailable")).toHaveLength(2);
	expect(await screen.findByText("Supplemental metadata unavailable")).toBeTruthy();
});

it("does not turn a partial SLA or quality declaration into observed data", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue({
		...contract,
		sla: { freshness_max_hours: 24 },
	});
	open();
	expect(await screen.findByText("No complete freshness target is declared.")).toBeTruthy();
	expect(screen.queryByText("24 h")).toBeNull();
	expect(screen.queryByText(/^PASS$/i)).toBeNull();
});

it("shows access as unverified and links to the existing record workflow without requesting metadata", async () => {
	open("access");
	expect(await screen.findByText(/cannot verify your effective access/)).toBeTruthy();
	expect(screen.getByText(/Request records track what was submitted/)).toBeTruthy();
	expect(
		screen.getByRole("link", { name: "Open dataset access requests" }).getAttribute("href"),
	).toBe("/access/request");
	expect(metadataApi.dataset).not.toHaveBeenCalled();
	expect(screen.queryByText(/^Access granted$/i)).toBeNull();
});
