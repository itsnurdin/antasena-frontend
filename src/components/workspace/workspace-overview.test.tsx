import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, runsApi } from "@/lib/api";
import { tableFixture } from "@/test/metadata-fixtures";
import { WorkspaceOverview } from "./workspace-overview";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
	runsApi: { list: vi.fn() },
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
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [], next_offset: null, truncated: false });
});
afterEach(() => {
	cleanup();
	localStorage.clear();
	sessionStorage.clear();
	vi.resetAllMocks();
});

it("shows loading states instead of inventing zero counts", () => {
	vi.mocked(catalogApi.inventory).mockReturnValue(new Promise(() => {}));
	vi.mocked(jobsApi.list).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading catalog summary…")).toBeTruthy();
	expect(screen.getByText("Loading job summary…")).toBeTruthy();
	expect(screen.queryByText("Datasets")).toBeNull();
	expect(screen.queryByText("0")).toBeNull();
});

it("summarizes returned definitions and explicitly requests examples only on opt-in", async () => {
	view();
	const catalog = within(screen.getByRole("region", { name: "Catalog summary" }));
	expect((await catalog.findByText("Datasets")).nextElementSibling?.textContent).toBe("2");
	expect(catalog.getByText("Views").nextElementSibling?.textContent).toBe("1");
	expect(await screen.findByRole("link", { name: /Job definitions/ })).toBeTruthy();
	expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: false });
	fireEvent.click(screen.getByRole("checkbox", { name: "Include example definitions" }));
	await waitFor(() =>
		expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: true }),
	);
	expect(jobsApi.list).toHaveBeenCalledWith({ includeExample: true });
});

it("counts each tier and database, and links every count to exactly those datasets", async () => {
	const row = (id: string, tier: string, extra = {}) => ({
		...tableFixture,
		id,
		database: id.split(".")[0],
		tier,
		has_pii: false,
		federated: false,
		...extra,
	});
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [
			row("a_bronze.one", "bronze", { has_pii: true }),
			row("a_bronze.two", "bronze"),
			row("b_bronze.one", "bronze", { federated: true }),
			row("a_gold.one", "gold"),
			row("loose.one", ""),
		],
		coverage: "complete",
		source: "morax_preview",
	});
	view();
	const link = async (name: string | RegExp) =>
		(await screen.findByRole("link", { name })).getAttribute("href");
	expect(await link(/^3\s*bronze/)).toBe("/catalog?tier=bronze");
	expect(await link(/^a_bronze\s*2 bronze datasets$/)).toBe(
		"/catalog?tier=bronze&database=a_bronze",
	);
	expect(await link(/^a_gold\s*1 gold dataset$/)).toBe("/catalog?tier=gold&database=a_gold");
	// Bars share one scale, so one gold dataset is as long as one bronze dataset.
	const width = (database: string) =>
		document.querySelector<HTMLElement>(`[data-bar="${database}"]`)?.style.width;
	expect(width("a_bronze")).toBe("100%");
	expect(width("b_bronze")).toBe("50%");
	expect(width("a_gold")).toBe("50%");
	expect(screen.getByText("No silver datasets are visible to you.")).toBeTruthy();
	// A dataset without a tier is not dropped from sight.
	expect(screen.getByText(/1 more dataset without a bronze, silver or gold tier/)).toBeTruthy();
	expect(await link(/personal data \(PII\)\s*1/)).toBe("/catalog?pii=true");
	expect(await link(/spreadsheet or by hand\s*1/)).toBe("/catalog?federated=true");
	expect(await link(/in operations\s*1/)).toBe("/jobs?namespace=operations");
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
	for (const total of ["Datasets", "Databases", "Tables", "Views"])
		expect(screen.getByText(total).nextElementSibling?.textContent).toBe("0");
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
	expect(screen.queryByText("Handle with care")).toBeNull();
	expect(screen.queryByRole("link", { name: /bronze/ })).toBeNull();
});

const run = (job_id: string, state: string, day: number) => ({
	job_id,
	state,
	run_id: `${job_id}-${day}`,
	run_type: "scheduled",
	logical_date: null,
	started_at: `2026-12-${day}T01:00:00Z`,
	ended_at: null,
});
const runRows = () =>
	within(screen.getByRole("region", { name: "Job summary" }))
		.getAllByRole("link")
		.map((link) => link.getAttribute("href"))
		.filter((href) => href?.startsWith("/jobs/"));

it("lists the latest run of each job with failures first", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue(
		["ops.ok", "ops.bad", "ops.fixed", "ops.now"].map((id) => ({ ...job, id })),
	);
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [
			run("ops.ok", "success", 23),
			run("ops.now", "running", 23),
			run("ops.fixed", "success", 22),
			run("ops.bad", "failed", 21),
			// Followed by a good run, so not a failure any more.
			run("ops.fixed", "failed", 20),
		],
		next_offset: 100,
		truncated: false,
	});
	view();
	expect(await screen.findByText("1 job failed in the latest run")).toBeTruthy();
	expect(runRows()).toEqual([
		"/jobs/ops.bad",
		"/jobs/ops.now",
		"/jobs/ops.ok",
		"/jobs/ops.fixed",
	]);
	expect(screen.getByText(/From the newest 100 runs/)).toBeTruthy();
	expect(runsApi.list).toHaveBeenCalledWith(0, 100);
});

it("leaves example jobs out of the runs until they are asked for", async () => {
	vi.mocked(jobsApi.list).mockImplementation(async (options) =>
		options?.includeExample ? [job, { ...job, id: "example.job" }] : [job],
	);
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [run("example.job", "failed", 23)],
		next_offset: null,
		truncated: false,
	});
	view();
	expect(await screen.findByText("No runs of these jobs were found.")).toBeTruthy();
	expect(screen.getByText(/1 example job left out/)).toBeTruthy();
	fireEvent.click(screen.getByRole("checkbox", { name: "Include example definitions" }));
	await waitFor(() => expect(runRows()).toEqual(["/jobs/example.job"]));
});

it("treats switched-off run history as a setting and a failure as a failure", async () => {
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(404, "Run history is not enabled"));
	view();
	expect(await screen.findByText("Run history is switched off by the operator.")).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.getByRole("link", { name: /Job definitions/ })).toBeTruthy();
	cleanup();
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view();
	expect(await screen.findByRole("button", { name: "Retry recent runs" })).toBeTruthy();
	expect(screen.queryByText(/No job failed/)).toBeNull();
	expect(await screen.findByText("Datasets")).toBeTruthy();
});
