import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
import type { DefinitionDetail } from "@/lib/spec-types";
import type { CatalogEntry } from "@/lib/types";
import metadataFixture from "../../../e2e/fixtures/metadata.json";
import ontologyFixture from "../../../e2e/fixtures/ontology.json";
import { TableDetail } from "./table-detail";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("@/lib/api", () => ({
	metadataApi: {
		dataset: vi.fn().mockResolvedValue({
			status: "not_configured",
			diagnostics: [],
			entities: [],
			products: [],
			glossary_terms: [],
			relationships: [],
			related_entities: [],
		}),
	},
	jobsApi: { list: vi.fn().mockResolvedValue([]) },
	catalogApi: {
		table: vi.fn(),
		lineage: vi.fn(),
	},
	// The Quality tab reads the Morax contract; here none exists (404), so only Durin's shows.
	specsApi: {
		contract: vi.fn().mockRejectedValue({ status: 404 }),
		definition: vi.fn(),
	},
	ApiError: class ApiError extends Error {
		constructor(
			readonly status: number,
			message: string,
		) {
			super(message);
		}
	},
}));

const baseEntry: CatalogEntry = {
	id: "facility_silver.water_usage",
	database: "facility_silver",
	name: "water_usage",
	kind: "table",
	namespace: "facility",
	tier: "silver",
	owner: "facility-team",
	description: "Description from Morax",
	federated: false,
	has_pii: false,
	example: false,
	column_count: 0,
	rows: null,
	producer: null,
	engine: null,
	order_by: [],
	partition_by: null,
	ttl_rule: null,
	ttl_rationale: null,
	pii_classification: null,
	pii_rationale: null,
	query: null,
	source_path: "resources/facility/water_usage.yaml",
	columns: [],
	live: {
		exists: false,
		rows: null,
		bytes: null,
		engine: null,
		modified_at: null,
	},
	drift_count: 0,
	upstream: [],
	downstream: [],
	openmetadata: null,
};

function renderTable(entry: CatalogEntry) {
	vi.mocked(catalogApi.table).mockResolvedValue(entry);

	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
		},
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<TableDetail id={entry.id} onOpen={vi.fn()} />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("labels the remote catalog block Durin and shows descriptions, owners, and tags", async () => {
	renderTable({
		...baseEntry,
		openmetadata: {
			id: "metadata-123",
			fqn: "clickhouse.default.facility_silver.water_usage",
			name: "water_usage",
			description: "Description from OpenMetadata",
			owners: ["data-team"],
			tags: ["Classification.Internal"],
		},
	});

	fireEvent.click(await screen.findByRole("tab", { name: "Governance" }));

	expect(await screen.findByText("Description from OpenMetadata")).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Durin catalog" })).toBeTruthy();
	expect(screen.queryByRole("heading", { name: "OpenMetadata" })).toBeNull();
	expect(screen.getByText("data-team")).toBeTruthy();
	expect(screen.getAllByText("Classification.Internal").length).toBeGreaterThan(0);
});

it("works when the Durin catalog is unavailable", async () => {
	renderTable(baseEntry);

	fireEvent.click(await screen.findByRole("tab", { name: "Governance" }));

	expect(await screen.findByText(/Durin catalog information is not available/)).toBeTruthy();

	expect(screen.getByText("facility-team")).toBeTruthy();
});

it("preserves Morax ownership and descriptions", async () => {
	renderTable({
		...baseEntry,
		openmetadata: {
			id: "metadata-123",
			fqn: "clickhouse.default.facility_silver.water_usage",
			name: "water_usage",
			description: "Description from OpenMetadata",
			owners: ["data-team"],
			tags: [],
		},
	});

	expect((await screen.findAllByText("Description from Morax")).length).toBeGreaterThan(0);

	fireEvent.click(screen.getByRole("tab", { name: "Governance" }));

	expect(screen.getByText("facility-team")).toBeTruthy();
	expect(screen.getByText("data-team")).toBeTruthy();
});

it.each(["empty", "name_only"] as const)(
	"does not claim schema parity when column evidence is %s",
	async (evidence) => {
		renderTable({
			...baseEntry,
			live: { ...baseEntry.live, exists: true },
			columns:
				evidence === "empty"
					? []
					: [
							{
								name: "record_id",
								declared_type: "",
								live_type: "UInt64",
								comment: "",
								drift: "name_only",
							},
						],
		});
		fireEvent.click(await screen.findByRole("tab", { name: "Drift" }));
		expect(screen.getByText("Column comparison incomplete")).toBeTruthy();
		expect(screen.queryByText("Spec and ClickHouse match for these columns")).toBeNull();
	},
);

it("limits a successful drift verdict to compared columns", async () => {
	renderTable({
		...baseEntry,
		live: { ...baseEntry.live, exists: true },
		columns: [
			{
				name: "record_id",
				declared_type: "UInt64",
				live_type: "UInt64",
				comment: "",
				drift: "ok",
			},
		],
	});
	fireEvent.click(await screen.findByRole("tab", { name: "Drift" }));
	expect(screen.getByText("Spec and ClickHouse match for these columns")).toBeTruthy();
});

it("does not infer provenance or physical absence from incomplete service metadata", async () => {
	renderTable({
		...baseEntry,
		federated: null,
		has_pii: null,
		example: null,
		source_path: "metadata-service:clickhouse.default.facility_silver.water_usage",
	});
	fireEvent.click(await screen.findByRole("tab", { name: "Governance" }));
	expect(screen.queryByText("System of record")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: "Drift" }));
	expect(screen.getByText(/physical table existence has not been verified/)).toBeTruthy();
});

it("links a dataset product and displays its declared contract terms", async () => {
	const product = ontologyFixture.products[0];
	vi.mocked(metadataApi.dataset).mockResolvedValueOnce({
		...(metadataFixture as unknown as DatasetMetadata),
		products: [product],
		contract: {
			version: "1.0.0",
			status: null,
			sla: { freshness_max_hours: 192 },
			quality: {},
			guarantees: ["One row per site"],
			consumers: ["metabase:fixture"],
		},
	});
	renderTable(baseEntry);
	const link = await screen.findByRole("link", { name: product.name });
	expect(link.getAttribute("href")).toBe("/products#product-facility_energy");
	expect(screen.getByText(/target 192 h/)).toBeTruthy();
	expect(screen.getByText("Not measured")).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Quality" }));
	expect(await screen.findByText("Declared SLA")).toBeTruthy();
	expect(screen.getByText("metabase:fixture")).toBeTruthy();
	expect(screen.getByText("One row per site")).toBeTruthy();
	expect(screen.getByText(/Execution results are unavailable/)).toBeTruthy();
});

it.each([
	[403, "Your current permissions do not allow access to facility_silver.water_usage."],
	[401, "Your session has expired. Sign in again to continue."],
])("shows an access message instead of the raw error on HTTP %i", async (status, text) => {
	vi.mocked(catalogApi.table).mockRejectedValue(new ApiError(status, "raw detail"));
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	render(
		<QueryClientProvider client={queryClient}>
			<TableDetail id="facility_silver.water_usage" onOpen={vi.fn()} />
		</QueryClientProvider>,
	);
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toBe(`Unable to load facility_silver.water_usage${text}`);
});

it("says on the overview what is not declared, and only once the metadata has answered", async () => {
	vi.mocked(metadataApi.dataset).mockResolvedValueOnce({
		...(metadataFixture as unknown as DatasetMetadata),
		status: "available",
		domain: null,
		steward: null,
		contract: null,
	});
	renderTable(baseEntry);
	const cell = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
	expect(await screen.findByText("Description from Morax")).toBeTruthy();
	expect(cell("Contract")).toBe("Loading…");
	await waitFor(() => expect(cell("Contract")).toBe("Not declared"));
	expect(cell("Classification")).toBe("Not declared");
	expect(cell("Domain / namespace")).toBe("Not declared / facility");
	expect(cell("Freshness")).toBe("Not measured");
});

it.each([
	["Usage", "Usage readings are not connected"],
	["Access", "cannot verify your effective access"],
])("marks the %s tab as an example that is not about this table", async (tab, reason) => {
	renderTable(baseEntry);
	fireEvent.click(await screen.findByRole("tab", { name: tab }));
	expect(screen.getAllByText("Sample")).toHaveLength(1);
	expect(screen.getByText(/Not about this table/).textContent).toContain(reason);
});

it("takes the PII columns from the definition, and says so when it cannot be read", async () => {
	const columns = ["email", "code"].map((name) => ({
		name,
		declared_type: "String",
		live_type: null,
		comment: "",
		drift: "no_live" as const,
	}));
	const pii = (name: string) =>
		screen.getByText(name).closest("tr")?.querySelector("td:last-child")?.textContent;
	vi.mocked(specsApi.definition).mockResolvedValue({
		pii_columns: ["email"],
	} as DefinitionDetail);
	renderTable({ ...baseEntry, has_pii: true, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("email")).toBe("PII"));
	expect(pii("code")).toBe("-");
	cleanup();
	// The table has PII, but no column is named: that is not the same as "no PII".
	vi.mocked(specsApi.definition).mockResolvedValue({
		pii_columns: [],
	} as unknown as DefinitionDetail);
	renderTable({ ...baseEntry, has_pii: true, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("code")).toBe("Not declared"));
	cleanup();
	// Nor is it when the catalog does not know, unless the definition says there is none.
	renderTable({ ...baseEntry, has_pii: null, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("code")).toBe("Not declared"));
	cleanup();
	vi.mocked(specsApi.definition).mockResolvedValue({
		pii_columns: [],
		pii_classification: "none",
	} as unknown as DefinitionDetail);
	renderTable({ ...baseEntry, has_pii: null, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("code")).toBe("-"));
	cleanup();
	// The catalog answers false for a table without a PII block, too.
	vi.mocked(specsApi.definition).mockResolvedValue({
		pii_columns: [],
		pii_classification: null,
	} as unknown as DefinitionDetail);
	renderTable({ ...baseEntry, has_pii: false, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("code")).toBe("Not declared"));
	fireEvent.click(screen.getByRole("tab", { name: /^Governance/ }));
	expect(await screen.findByText("PII policy")).toBeTruthy();
	expect(screen.queryByText("No PII columns")).toBeNull();
	cleanup();
	vi.mocked(specsApi.definition).mockRejectedValue(new ApiError(503, "down"));
	renderTable({ ...baseEntry, has_pii: true, columns });
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	await waitFor(() => expect(pii("code")).toBe("Could not load"));
});

it("offers a note as a sample that changes nothing", async () => {
	const said = vi.fn();
	window.addEventListener("antasena:toast", said);
	renderTable(baseEntry);
	fireEvent.click(await screen.findByRole("tab", { name: "Governance" }));
	fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
	expect(said.mock.calls[0][0].detail).toMatch(/nothing was changed/);
	window.removeEventListener("antasena:toast", said);
});

it("offers the job with the same name only when no producer is declared, and never calls it one", async () => {
	const jobs = [{ id: baseEntry.id }] as Awaited<ReturnType<typeof jobsApi.list>>;
	vi.mocked(jobsApi.list).mockResolvedValue(jobs);
	renderTable(baseEntry);
	const link = await screen.findByRole("link", { name: "Job with the same name" });
	expect(link.getAttribute("href")).toBe(`/jobs/${baseEntry.id}`);
	expect(screen.queryByRole("link", { name: "Producer job" })).toBeNull();
	cleanup();
	renderTable({ ...baseEntry, producer: "ops.load" });
	expect(await screen.findByRole("link", { name: "Producer job" })).toBeTruthy();
	expect(screen.queryByRole("link", { name: "Job with the same name" })).toBeNull();
});

it("does not call a type declared that only ClickHouse reports", async () => {
	const column = { name: "code", live_type: "String", comment: "" };
	renderTable({
		...baseEntry,
		columns: [{ ...column, declared_type: "", drift: "extra_live" as const }],
	});
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	expect(
		await screen.findByText(/Types not declared in Morax are read from ClickHouse/),
	).toBeTruthy();
	cleanup();
	renderTable({
		...baseEntry,
		columns: [{ ...column, declared_type: "String", drift: "ok" as const }],
	});
	fireEvent.click(await screen.findByRole("tab", { name: /^Columns/ }));
	expect(await screen.findByText(/as declared in Morax/)).toBeTruthy();
	expect(screen.queryByText(/read from ClickHouse/)).toBeNull();
});

it("does not call a value undeclared that Durin's own records never carry", async () => {
	const cell = (label: string) =>
		screen.getByText(label, { selector: "dt, th" }).nextElementSibling?.textContent;
	renderTable({ ...baseEntry, source_path: "metadata-service:clickhouse.default.x.y" });
	expect(await screen.findByText("Update schedule")).toBeTruthy();
	expect(screen.queryByText("No producer job declared")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: /^Governance/ }));
	await screen.findByText("Retention (TTL)");
	for (const label of ["Retention (TTL)", "Engine", "Order by", "Partition by", "Produced by"])
		expect(cell(label)).toBe("Not in the catalog data");
	cleanup();
	renderTable(baseEntry);
	fireEvent.click(await screen.findByRole("tab", { name: /^Governance/ }));
	await screen.findByText("Retention (TTL)");
	expect(cell("Retention (TTL)")).toBe("Not declared");
	expect(cell("Produced by")).toBe("No producer job declared");
});
