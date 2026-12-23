import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { catalogApi, jobsApi } from "@/lib/api";
import { tableFixture } from "@/test/metadata-fixtures";
import { WorkspaceOverview } from "./workspace-overview";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
}));
const job = {
	id: "db.job",
	namespace: "operations",
	tier: "silver",
	owner: "fixture",
	task: "ch-sql",
	interval: null,
	output: null,
	dependencies: [],
	source_path: "jobs/fixture/job.yaml",
};
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={client}>
			<WorkspaceOverview />
		</QueryClientProvider>,
	);
}
beforeEach(() => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture, { ...tableFixture, id: "db.view", kind: "view" }],
		coverage: "complete",
		source: "morax_preview",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([job]);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("shows loading states instead of inventing zero counts", () => {
	vi.mocked(catalogApi.inventory).mockReturnValue(new Promise(() => {}));
	vi.mocked(jobsApi.list).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading catalog summary…")).toBeTruthy();
	expect(screen.getByText("Loading job summary…")).toBeTruthy();
	expect(screen.queryByText("Datasets")).toBeNull();
});

it("summarizes returned definitions and explicitly requests examples only on opt-in", async () => {
	view();
	const catalog = within(screen.getByRole("region", { name: "Catalog summary" }));
	await catalog.findByText("Datasets");
	expect(catalog.getByText("2")).toBeTruthy();
	expect(await screen.findByText("Namespaces with jobs")).toBeTruthy();
	expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: false });
	fireEvent.click(screen.getByRole("checkbox", { name: "Include example definitions" }));
	await waitFor(() =>
		expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: true }),
	);
	expect(jobsApi.list).toHaveBeenCalledWith({ includeExample: true });
});

it("keeps available jobs visible when catalog fails and recovers with retry", async () => {
	vi.mocked(catalogApi.inventory).mockRejectedValueOnce(new Error("offline"));
	view();
	await screen.findByText("Catalog summary unavailable");
	expect(await screen.findByText("Job definitions")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Retry catalog" }));
	expect(await screen.findByText("Datasets")).toBeTruthy();
});

it("keeps catalog available when jobs are unauthorized and supports recovery", async () => {
	vi.mocked(jobsApi.list).mockRejectedValueOnce(new Error("unauthorized"));
	view();
	await screen.findByText("Job summary unavailable");
	expect(await screen.findByText("Datasets")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Retry jobs" }));
	expect(await screen.findByText("Job definitions")).toBeTruthy();
});

it("displays real empty responses as zero definitions", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [],
		coverage: "complete",
		source: "morax_preview",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([]);
	view();
	await screen.findByText("Datasets");
	await screen.findByText("Job definitions");
	expect(screen.getAllByText("0")).toHaveLength(6);
	expect(screen.getByRole("link", { name: "Explore datasets" }).getAttribute("href")).toBe(
		"/catalog",
	);
});

it("labels a partial snapshot without displaying comprehensive totals", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "partial",
		source: "metadata_service",
	});
	view();
	expect(await screen.findByText(/Partial catalog/)).toBeTruthy();
	expect(screen.queryByText("Datasets")).toBeNull();
});
