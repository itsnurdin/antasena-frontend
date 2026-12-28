import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, runsApi } from "@/lib/api";
import type { JobDetail } from "@/lib/types";
import { tableFixture } from "@/test/metadata-fixtures";
import { JobDetailView } from "./job-detail-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn(), detail: vi.fn(), runs: vi.fn() },
	runsApi: { list: vi.fn() },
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
const open = (tab: string) => window.history.replaceState(null, "", `/jobs/ops.daily?tab=${tab}`);
const toasts: string[] = [];
const listen = (event: Event) => toasts.push((event as CustomEvent<string>).detail);

beforeEach(() => {
	toasts.length = 0;
	window.addEventListener("antasena:toast", listen);
	window.history.replaceState(null, "", "/jobs/ops.daily");
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [], next_offset: null, truncated: false });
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
	window.removeEventListener("antasena:toast", listen);
	vi.resetAllMocks();
});

it("links the output and the jobs around it, but only ids that exist", async () => {
	open("dep");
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
	expect(screen.queryByText(/met in the last run/)).toBeNull();
});

it("does not say that nothing depends on the job when the job list failed", async () => {
	vi.mocked(jobsApi.list).mockRejectedValue(new ApiError(503, "down"));
	vi.mocked(catalogApi.inventory).mockRejectedValue(new ApiError(503, "down"));
	open("dep");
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
	expect(await screen.findByRole("region", { name: job.id })).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect((await screen.findByRole("link", { name: job.id })).getAttribute("href")).toBe(
		"/catalog?table=ops.daily",
	);
});

it("writes the spec from declared facts only and says that it is not the file", async () => {
	view();
	const code = await waitFor(() => {
		const node = document.querySelector("pre.code");
		if (!node) throw new Error("no spec yet");
		return node.textContent ?? "";
	});
	expect(code).toContain("# jobs/ops/daily/job.yaml");
	expect(code).toContain("not the file itself");
	expect(code).toContain('interval: "0 7 * * *"   # Daily at 07:00');
	expect(code).toContain("start_date:   # not declared");
	expect(code).toContain("window:   # no execution window settings defined");
	expect(code).toContain("  - job: ops.raw");
	// Keys of the design example that the API does not give.
	expect(code).not.toMatch(/version|retry|catch_up|location|UTC|WIB/);
});

it("changes nothing on Pause, Change or Delete and says so", async () => {
	view();
	for (const name of ["Pause", "Change via MR", "Delete via MR"]) {
		fireEvent.click(await screen.findByRole("button", { name }));
		expect(toasts.at(-1)).toMatch(/ops\.daily.*sample only, nothing was changed/);
	}
	expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
	expect(screen.queryByText(/paused/i)).toBeNull();
	expect(screen.getByRole("link", { name: "Replay / backfill" }).getAttribute("href")).toBe(
		"/runs?job=ops.daily",
	);
});

it("names no alert target and marks the changelog as an example", async () => {
	open("notif");
	view();
	expect(await screen.findAllByText("Not connected")).toHaveLength(3);
	expect(screen.queryByText("Sample")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: "Changelog" }));
	expect(await screen.findByText("Sample")).toBeTruthy();
	expect(screen.getByText(/not those of this job/)).toBeTruthy();
	expect(window.location.search).toBe("?tab=log");
});

it("lists declared hooks without a result", async () => {
	vi.mocked(jobsApi.detail).mockResolvedValue({ ...job, hooks: ["ch-sensor"] });
	open("hooks");
	view();
	expect(await screen.findByText("ch-sensor")).toBeTruthy();
	expect(screen.getByText(/last result is not measured/)).toBeTruthy();
	expect(document.querySelector(".dot.ok")).toBeNull();
});

it("opens the run history for the address local help links to", async () => {
	window.history.replaceState(null, "", "/jobs/ops.daily#execution-history");
	view();
	expect(await screen.findByRole("heading", { name: "Execution history" })).toBeTruthy();
	expect(screen.getByRole("tab", { name: "Run history" }).getAttribute("aria-selected")).toBe(
		"true",
	);
});
