import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { catalogApi, metadataApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
import facilityMetadata from "@/test/facility-metadata.json";
import { datasetFixture, tableFixture } from "@/test/metadata-fixtures";
import { CatalogView } from "./catalog-view";
import { TableDetail } from "./table-detail";

const navigation = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
	useRouter: () => navigation,
	useSearchParams: () => navigation.params,
}));
vi.mock("./lineage-graph", () => ({ LineageGraph: () => <p>Lineage diagram</p> }));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { table: vi.fn(), list: vi.fn(), lineage: vi.fn(), observations: vi.fn() },
	metadataApi: { dataset: vi.fn() },
}));
function view(component: React.ReactNode) {
	const c = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={c}>{component}</QueryClientProvider>);
}
beforeEach(() => {
	navigation.params = new URLSearchParams();
	vi.mocked(catalogApi.observations).mockImplementation(async (_id, kind) => ({
		...datasetFixture[kind],
		source: "explicit test fixture",
		rows: [],
		observed_at: Date.now(),
		limitations: [],
	}));
	vi.mocked(catalogApi.table).mockResolvedValue(tableFixture);
	vi.mocked(catalogApi.list).mockResolvedValue([tableFixture]);
	vi.mocked(metadataApi.dataset).mockResolvedValue(datasetFixture);
	vi.mocked(catalogApi.lineage).mockResolvedValue({
		root: tableFixture.id,
		nodes: [],
		edges: [],
		note: "Derived from Morax specs",
	});
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
it("offers nine detail tabs with keyboard selection and working original columns", async () => {
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} />);
	const tabs = await screen.findAllByRole("tab");
	expect(tabs.map((t) => t.textContent)).toEqual([
		"Overview",
		"Columns",
		"Lineage",
		"ERD (Ontology)",
		"Quality",
		"Drift",
		"Governance",
		"Usage",
		"Access",
	]);
	fireEvent.click(screen.getByRole("tab", { name: "Columns" }));
	expect(screen.getByText("Business key")).toBeTruthy();
	fireEvent.keyDown(screen.getByRole("tab", { name: "Columns" }), { key: "End" });
	expect(screen.getByRole("tab", { name: "Access" }).getAttribute("aria-selected")).toBe("true");
	expect(await screen.findByText("Access not configured")).toBeTruthy();
	fireEvent.keyDown(screen.getByRole("tab", { name: "Access" }), { key: "Home" });
	expect(screen.getByRole("tab", { name: "Overview" }).getAttribute("aria-selected")).toBe(
		"true",
	);
	expect(await screen.findByRole("link", { name: "Incident" })).toHaveProperty(
		"href",
		expect.stringContaining("/ontology?domain=proactive"),
	);
});
it("shows an explicit unconfigured state for quality and usage", async () => {
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="quality" />);
	expect(await screen.findByText("Quality not configured")).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Usage" }));
	expect(
		await screen.findByText("Query usage and popularity metrics are not connected."),
	).toBeTruthy();
});
it("uses actual ontology relationships in ERD", async () => {
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="erd" />);
	expect(
		await screen.findByRole("table", { name: "Declared ontology relationships" }),
	).toBeTruthy();
	expect(screen.getByText("site_code = site_code")).toBeTruthy();
});
it("keeps original catalog columns available when metadata fails", async () => {
	vi.mocked(metadataApi.dataset).mockRejectedValue(new Error("offline"));
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} />);
	expect(
		await screen.findByText(
			"Semantic metadata is unavailable. Dataset details remain available.",
		),
	).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Columns" }));
	expect(screen.getByText("Business key")).toBeTruthy();
});
it("sends existing tier, PII, federation and search filters to the API", async () => {
	view(<CatalogView />);
	await screen.findByText(tableFixture.id);
	fireEvent.click(screen.getByRole("button", { name: "gold" }));
	fireEvent.click(screen.getByRole("button", { name: "has PII" }));
	fireEvent.click(screen.getByRole("button", { name: "federated_" }));
	fireEvent.change(screen.getByLabelText("Search the catalog"), {
		target: { value: "incident" },
	});
	await waitFor(() =>
		expect(catalogApi.list).toHaveBeenLastCalledWith(
			expect.objectContaining({ tier: "gold", pii: true, federated: true, q: "incident" }),
		),
	);
});
it("shows empty and error catalog states", async () => {
	vi.mocked(catalogApi.list).mockResolvedValue([]);
	const first = view(<CatalogView />);
	expect(await screen.findByText("No table matches these filters.")).toBeTruthy();
	first.unmount();
	vi.mocked(catalogApi.list).mockRejectedValue(new Error("unreachable"));
	view(<CatalogView />);
	expect(await screen.findByText(/Could not reach the Antasena API/)).toBeTruthy();
});

it("labels actual Facility dataset metadata draft and keeps its missing joins empty", async () => {
	vi.mocked(metadataApi.dataset).mockResolvedValue(facilityMetadata.dataset as DatasetMetadata);
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="erd" />);
	expect(await screen.findByText("Draft metadata · awaiting domain-owner approval")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Select entity PueWeekly" })).toBeTruthy();
	expect(screen.queryByText("site_code = site_code")).toBeNull();
});
