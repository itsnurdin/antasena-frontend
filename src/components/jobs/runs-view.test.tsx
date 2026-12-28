import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, jobsApi, runsApi } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { RunsView } from "./runs-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	jobsApi: { list: vi.fn(), runs: vi.fn() },
	runsApi: { list: vi.fn() },
}));
const job = {
	id: "ops.job",
	namespace: "operations",
	tier: "silver",
	owner: "ops",
	task: "ch-sql",
	interval: "0 22 * * *",
	output: null,
	dependencies: [],
	source_path: "",
};
const row = {
	job_id: "ops.job",
	run_id: "manual_test",
	state: "success",
	run_type: "manual",
	logical_date: null,
	started_at: null,
	ended_at: null,
};
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={client}>
			<RunsView />
		</QueryClientProvider>,
	);
}
const toasts: string[] = [];
const listen = (event: Event) => toasts.push((event as CustomEvent<string>).detail);
beforeEach(() => {
	toasts.length = 0;
	window.addEventListener("antasena:toast", listen);
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [row], next_offset: 20, truncated: false });
	vi.mocked(jobsApi.list).mockResolvedValue([job]);
	vi.mocked(jobsApi.runs).mockResolvedValue({ job_id: job.id, runs: [], count: 0 });
});
afterEach(() => {
	cleanup();
	window.removeEventListener("antasena:toast", listen);
	window.history.replaceState(null, "", "/");
	vi.resetAllMocks();
});

it("waits for real history and disables navigation during loading", () => {
	vi.mocked(runsApi.list).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading run history…")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
});

it("gives the focus back to the opened job after Back", async () => {
	window.history.replaceState(null, "", "/runs");
	view();
	fireEvent.click(await screen.findByRole("link", { name: "ops.job" }));
	cleanup();
	window.history.replaceState(null, "", "/runs");
	view();
	const link = await screen.findByRole("link", { name: "ops.job" });
	window.dispatchEvent(new PopStateEvent("popstate"));
	await waitFor(() => expect(document.activeElement).toBe(link));
});

it("renders job links and follows server pagination including filtered empty pages", async () => {
	vi.mocked(runsApi.list).mockImplementation(async (offset) => ({
		runs: offset ? [row] : [],
		next_offset: 20,
		truncated: false,
	}));
	view();
	await screen.findByText(/No visible runs/);
	fireEvent.click(screen.getByRole("button", { name: "Next" }));
	await screen.findByText("manual_test");
	expect(runsApi.list).toHaveBeenCalledWith(20);
	expect(screen.getByRole("link", { name: "ops.job" }).getAttribute("href")).toBe(
		"/jobs/ops.job",
	);
	expect(screen.getByText("Not started")).toBeTruthy();
	expect(window.location.search).toBe("?offset=20");
	fireEvent.click(screen.getByRole("button", { name: "Previous" }));
	await waitFor(() => expect(screen.getByText("History window 1")).toBeTruthy());
});

it.each([
	[404, /disabled by the operator/],
	[403, /do not allow access to run history/],
	[503, /unavailable/],
] as const)("shows %s and recovers with refresh", async (status, message) => {
	let down = true;
	vi.mocked(runsApi.list).mockImplementation(async () => {
		if (down) throw new ApiError(status, "private sentinel");
		return { runs: [row], next_offset: 20, truncated: false };
	});
	view();
	expect((await screen.findByRole("alert")).textContent).toMatch(message);
	expect(screen.queryByText("private sentinel")).toBeNull();
	down = false;
	fireEvent.click(screen.getByRole("button", { name: "Refresh history" }));
	expect(await screen.findByText("manual_test")).toBeTruthy();
});

it("stops pagination at the server limit without implying all history was read", async () => {
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [], next_offset: null, truncated: true });
	view();
	await screen.findByText(/History browsing limit reached/);
	expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
});

it("shows a readable start time and keeps the raw value", async () => {
	const raw = "2026-11-16T03:22:50.826545Z";
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [{ ...row, started_at: raw }],
		next_offset: null,
		truncated: false,
	});
	view();
	const time = await screen.findByTitle(raw);
	expect(time.getAttribute("dateTime")).toBe(raw);
	expect(time.textContent).toBe(formatTimestamp(raw));
	expect(screen.queryByText(raw)).toBeNull();
});

const preview = async () =>
	fireEvent.click(await screen.findByRole("button", { name: "Preview first" }));

it("counts a replay from the declared schedule and starts nothing", async () => {
	view();
	await preview();
	expect(await screen.findByText(/^7 runs for ops\.job \(all runs\)/)).toBeTruthy();
	expect(screen.getByText(/timezone is not declared/)).toBeTruthy();
	const requests = document.querySelectorAll(".list>div").length;
	const name = screen.getByLabelText("Confirm the job name");
	fireEvent.change(name, { target: { value: "other" } });
	fireEvent.click(screen.getByRole("button", { name: "Start 7 runs" }));
	expect(toasts.at(-1)).toBe("The job name does not match yet");
	fireEvent.change(name, { target: { value: "job" } });
	fireEvent.click(screen.getByRole("button", { name: "Start 7 runs" }));
	expect(toasts.at(-1)).toBe("Start 7 runs of ops.job: sample only, nothing was changed");
	expect(document.querySelectorAll(".list>div")).toHaveLength(requests);
	expect(screen.queryByText(/queued/)).toBeNull();
});

it.each([
	[null, /has no schedule/],
	["0 22 * * MON", /cannot be read here/],
])("does not count a schedule it cannot read: %s", async (interval, message) => {
	vi.mocked(jobsApi.list).mockResolvedValue([{ ...job, interval }]);
	view();
	await preview();
	expect((await screen.findByRole("alert")).textContent).toMatch(message);
	expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
});

it("says that failed runs are not known instead of counting none", async () => {
	vi.mocked(jobsApi.runs).mockRejectedValue(new ApiError(503, "down"));
	view();
	fireEvent.click(await screen.findByRole("button", { name: "Only failed runs" }));
	await preview();
	expect((await screen.findByRole("alert")).textContent).toMatch(/failed runs are not known/);
	expect(screen.queryByText(/No failed runs/)).toBeNull();
});

it("checks the range before it counts", async () => {
	view();
	fireEvent.change(await screen.findByLabelText("From"), { target: { value: "2020-01-01" } });
	await preview();
	expect(screen.getByRole("alert").textContent).toBe("At most 92 days per request.");
	fireEvent.change(screen.getByLabelText("To"), { target: { value: "2019-01-01" } });
	await preview();
	expect(screen.getByRole("alert").textContent).toMatch(/Swap the two/);
	fireEvent.change(screen.getByLabelText("To"), { target: { value: "" } });
	await preview();
	expect(screen.getByRole("alert").textContent).toBe("Fill in both dates.");
});

it("marks the requests as an example and opens with the job it was asked for", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue([job, { ...job, id: "ops.other" }]);
	window.history.replaceState(null, "", "/runs?job=ops.other");
	view();
	expect(await screen.findByText("Sample")).toBeTruthy();
	expect(screen.getByLabelText("Job")).toHaveProperty("value", "ops.other");
});

it("does not call jobs monitored while their runs cannot be read", async () => {
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view();
	await screen.findByText("Run history unavailable");
	await screen.findByLabelText("From");
	expect(screen.queryByText(/monitored/)).toBeNull();
});

it("says beside the replay form that starting runs is not connected", async () => {
	view();
	expect(await screen.findByText(/Starting runs is not connected/)).toBeTruthy();
	expect(screen.queryByText(/records who asked/)).toBeNull();
	await preview();
	expect(await screen.findByText(/Counted in this browser/)).toBeTruthy();
});
