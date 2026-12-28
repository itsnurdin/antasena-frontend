import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, jobsApi, runsApi } from "@/lib/api";
import type { JobSummary, WorkspaceRunsResponse } from "@/lib/types";
import { FirstJob } from "./first-job";
import { JobsView } from "./jobs-view";

const mocks = vi.hoisted(() => ({ pathname: "/jobs" }));
vi.mock("next/navigation", async () => ({
	...(await import("@/test/navigation")),
	usePathname: () => mocks.pathname,
}));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	jobsApi: { list: vi.fn(), detail: vi.fn(() => new Promise(() => {})) },
	runsApi: { list: vi.fn() },
}));

const job = (id: string, more: Partial<JobSummary> = {}): JobSummary => ({
	id,
	namespace: "operations",
	tier: "silver",
	owner: "facility-team",
	task: "sql",
	interval: "0 22 * * *",
	output: null,
	dependencies: [],
	source_path: `jobs/${id}.yaml`,
	...more,
});
const history = (
	states: Record<string, string>,
	more: Partial<WorkspaceRunsResponse> = {},
): WorkspaceRunsResponse => ({
	runs: Object.entries(states).map(([job_id, state]) => ({
		job_id,
		run_id: `scheduled__${job_id}`,
		state,
		run_type: "scheduled",
		logical_date: null,
		started_at: "2026-12-28T01:00:00Z",
		ended_at: null,
	})),
	next_offset: null,
	truncated: false,
	...more,
});

function view(namespaces: string[] = ["operations", "business"]) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(["session"], { namespaces });
	return render(
		<QueryClientProvider client={client}>
			<JobsView>
				<FirstJob />
			</JobsView>
		</QueryClientProvider>,
	);
}
const rowOf = async (id: string) =>
	(await screen.findByRole("link", { name: id })).closest("tr") as HTMLTableRowElement;

beforeEach(() => {
	mocks.pathname = "/jobs";
	localStorage.clear();
	window.history.replaceState(null, "", "/jobs");
	vi.mocked(jobsApi.list).mockResolvedValue([
		job("ops.daily"),
		job("ops.weekly"),
		job("biz.orders", { namespace: "business" }),
	]);
	vi.mocked(runsApi.list).mockResolvedValue(
		history({ "ops.daily": "failed", "ops.weekly": "success", "biz.orders": "failed" }),
	);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("lists the jobs of the chosen namespace with the state Airflow reported last", async () => {
	view();
	const row = await rowOf("ops.daily");
	expect(row.cells[0].textContent).toBe("ops.dailysql");
	expect(row.cells[1].textContent).toBe("Daily at 22:00");
	await waitFor(() => expect(row.cells[2].textContent).toBe("failed"));
	expect(row.className).toContain("sel");
	expect(screen.queryByRole("link", { name: "biz.orders" })).toBeNull();
	expect(screen.getByRole("heading", { name: "Jobs in operations" })).toBeTruthy();
	expect(document.querySelector(".cn")?.textContent).toBe("2 jobs, 1 failed");
	fireEvent.click(screen.getByRole("button", { name: "See all namespaces" }));
	expect((await rowOf("biz.orders")).cells[0].textContent).toContain("business");
	expect(document.querySelector(".cn")?.textContent).toBe("3 jobs, 2 failed");
	fireEvent.click(screen.getByRole("button", { name: "Only operations" }));
	expect(screen.queryByRole("link", { name: "biz.orders" })).toBeNull();
});

it("does not guess the state of a job outside the runs that were read", async () => {
	vi.mocked(runsApi.list).mockResolvedValue(
		history({ "ops.daily": "failed" }, { next_offset: 100 }),
	);
	view();
	const row = await rowOf("ops.weekly");
	await waitFor(() => expect(row.cells[2].textContent).toBe("no recent run"));
	expect(screen.getByText(/not among the newest 100 runs/)).toBeTruthy();
	expect(document.querySelector(".cn")?.textContent).toBe("2 jobs, at least 1 failed");
});

it.each([
	[404, "Run history is disabled by the operator."],
	[503, "Airflow execution history is currently unavailable."],
])("keeps the list and claims no state when the runs answer %s", async (status, message) => {
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(status, "private sentinel"));
	view();
	expect(await screen.findByText(message)).toBeTruthy();
	expect((await rowOf("ops.daily")).cells[2].textContent).toBe("not known");
	expect(document.querySelector(".cn")?.textContent).toBe("2 jobs");
	expect(screen.queryByText(/private sentinel/)).toBeNull();
});

it("marks the job of the address and keeps the filters in every link", async () => {
	mocks.pathname = "/jobs/ops.weekly";
	window.history.replaceState(null, "", "/jobs/ops.weekly?tab=runs&sort=-id");
	view();
	expect((await rowOf("ops.weekly")).className).toContain("sel");
	expect((await rowOf("ops.daily")).className).not.toContain("sel");
	expect(screen.getByRole("link", { name: "ops.daily" }).getAttribute("href")).toBe(
		"/jobs/ops.daily?tab=runs&sort=-id",
	);
	expect(
		[...document.querySelectorAll("tbody tr a")].map((link) => link.getAttribute("aria-label")),
	).toEqual(["ops.weekly", "ops.daily"]);
	// A list that is narrowed or sorted shows by what.
	fireEvent.click(screen.getByRole("button", { name: "Clear and close the filters" }));
	expect(window.location.search).toBe("?tab=runs");
});

it("lists an example whose namespace nobody can choose, once examples are asked for", async () => {
	vi.mocked(jobsApi.list).mockImplementation(async (filters) =>
		filters?.includeExample
			? [job("ops.daily"), job("example.widget", { namespace: "_example" })]
			: [job("ops.daily")],
	);
	view();
	await rowOf("ops.daily");
	fireEvent.click(screen.getByRole("button", { name: "Search and filter jobs" }));
	fireEvent.click(screen.getByLabelText("Include examples"));
	expect(await rowOf("example.widget")).toBeTruthy();
	expect(screen.queryByRole("link", { name: "biz.orders" })).toBeNull();
});

it("opens the first job that is listed, or none when the filters leave none", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue([
		job("ops.daily"),
		job("ops.weekly", { task: "python" }),
	]);
	window.history.replaceState(null, "", "/jobs?task=python");
	view();
	expect((await rowOf("ops.weekly")).className).toContain("sel");
	expect(screen.getByRole("tabpanel", { name: "ops.weekly" })).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Search jobs"), { target: { value: "absent" } });
	expect(screen.getByRole("heading", { name: "No job open" })).toBeTruthy();
	expect(screen.queryByRole("tabpanel")).toBeNull();
});

it("keeps the filters open and the keyboard in them while the search is emptied", async () => {
	window.history.replaceState(null, "", "/jobs?q=daily");
	view();
	await rowOf("ops.daily");
	const search = screen.getByLabelText("Search jobs");
	search.focus();
	fireEvent.change(search, { target: { value: "" } });
	await waitFor(() => expect(window.location.search).toBe(""));
	expect(document.activeElement).toBe(screen.getByLabelText("Search jobs"));
	fireEvent.click(screen.getByRole("button", { name: "Clear and close the filters" }));
	const open = screen.getByRole("button", { name: "Search and filter jobs" });
	expect(document.activeElement).toBe(open);
	fireEvent.click(open);
	expect(document.activeElement).toBe(screen.getByLabelText("Search jobs"));
});
