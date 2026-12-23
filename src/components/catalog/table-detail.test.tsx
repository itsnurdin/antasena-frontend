import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ApiError, catalogApi, jobsApi, metadataApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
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
	specsApi: { contract: vi.fn().mockRejectedValue({ status: 404 }) },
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
		expect(screen.queryByText("Declared columns match ClickHouse")).toBeNull();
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
	expect(screen.getByText("Declared columns match ClickHouse")).toBeTruthy();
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
	expect(screen.queryByText("Recorded system")).toBeNull();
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
	expect(screen.getByText("One row per site")).toBeTruthy();
	expect(screen.getByText("metabase:fixture")).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Quality" }));
	expect(await screen.findByRole("heading", { name: "Declared SLA" })).toBeTruthy();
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

it("clamps a long description behind a More/Less toggle", async () => {
	const description = "A long description of this dataset. ".repeat(8).trim();
	renderTable({ ...baseEntry, description });

	const more = await screen.findByRole("button", { name: "More description" });
	const paragraph = document.getElementById(more.getAttribute("aria-controls") ?? "");
	expect(more.getAttribute("aria-expanded")).toBe("false");
	expect(paragraph?.className).toContain("line-clamp-2");

	fireEvent.click(more);
	const less = screen.getByRole("button", { name: "Less description" });
	expect(less.getAttribute("aria-expanded")).toBe("true");
	expect(paragraph?.className).not.toContain("line-clamp-2");
});

it("offers no toggle for a short description", async () => {
	renderTable({ ...baseEntry, description: "Short." });

	await screen.findByRole("tab", { name: "Overview" });
	expect(screen.queryByRole("button", { name: "More description" })).toBeNull();
});

it("groups what is not declared on the overview and shows the description once", async () => {
	renderTable(baseEntry);

	const missing = (await screen.findByText("Not declared:")).parentElement;
	expect(missing?.textContent).toContain("Classification, Produced by");
	expect(missing?.textContent).not.toContain("Owner");
	expect(screen.getAllByText("Description from Morax")).toHaveLength(1);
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
