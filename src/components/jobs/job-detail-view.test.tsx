import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi } from "@/lib/api";
import type { JobDetail } from "@/lib/types";
import { tableFixture } from "@/test/metadata-fixtures";
import { JobDetailView } from "./job-detail-view";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn(), detail: vi.fn(), runs: vi.fn() },
}));

const job: JobDetail = {
	id: "ops.daily",
	namespace: "operations",
	tier: "silver",
	owner: "ops",
	task: "ch-sql",
	interval: "0 7 * * *",
	output: tableFixture.id,
	dependencies: ["ops.raw", "ops.retired"],
	source_path: "jobs/ops/daily/job.yaml",
	start_date: null,
	preset: null,
	window: {},
	hooks: [],
	example: false,
};

function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<JobDetailView jobId={job.id} />
		</QueryClientProvider>,
	);
}
beforeEach(() => {
	vi.mocked(jobsApi.detail).mockResolvedValue(job);
	vi.mocked(jobsApi.runs).mockResolvedValue({ job_id: job.id, runs: [], count: 0 });
	vi.mocked(jobsApi.list).mockResolvedValue([
		job,
		{ ...job, id: "ops.raw", dependencies: [] },
		{ ...job, id: "ops.report", dependencies: ["ops.daily"] },
	]);
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "complete",
		source: "morax_preview",
	});
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("links the output and the jobs around it, but only ids that exist", async () => {
	view();
	expect((await screen.findByRole("link", { name: "ops.raw" })).getAttribute("href")).toBe(
		"/jobs/ops.raw",
	);
	expect(screen.getByRole("link", { name: "ops.report" })).toBeTruthy();
	expect(screen.getByText("ops.retired").closest("a")).toBeNull();
	expect((await screen.findByRole("link", { name: job.output ?? "" })).getAttribute("href")).toBe(
		`/catalog?table=${encodeURIComponent(tableFixture.id)}`,
	);
	expect(screen.getByText("Daily at 07:00")).toBeTruthy();
	expect(screen.getByText("0 7 * * *")).toBeTruthy();
});

it("does not say that nothing depends on the job when the job list failed", async () => {
	vi.mocked(jobsApi.list).mockRejectedValue(new ApiError(503, "down"));
	vi.mocked(catalogApi.inventory).mockRejectedValue(new ApiError(503, "down"));
	view();
	expect(await screen.findByText("ops.raw")).toBeTruthy();
	expect(screen.queryByText("Needed by")).toBeNull();
	expect(screen.queryByRole("link", { name: "ops.raw" })).toBeNull();
	expect(screen.getByText("Daily at 07:00")).toBeTruthy();
});

it("says no access on a 403 and offers no retry", async () => {
	vi.mocked(jobsApi.detail).mockRejectedValue(new ApiError(403, "private sentinel"));
	view();
	expect((await screen.findByRole("alert")).textContent).toContain(
		"Your current permissions do not allow access to ops.daily.",
	);
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
	expect(screen.queryByText(/private sentinel/)).toBeNull();
});

it("names a job that is not there, and points to the dataset with that name", async () => {
	vi.mocked(jobsApi.detail).mockRejectedValue(new ApiError(404, "Job not found"));
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [{ ...tableFixture, id: job.id }],
		coverage: "complete",
		source: "morax_preview",
	});
	view();
	expect(await screen.findByRole("heading", { level: 1, name: job.id })).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect((await screen.findByRole("link", { name: job.id })).getAttribute("href")).toBe(
		"/catalog?table=ops.daily",
	);
});
