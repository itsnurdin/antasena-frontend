import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { jobsApi } from "@/lib/api";
import type { JobDetail, Lineage } from "@/lib/types";
import { LineageGraph } from "./catalog/lineage-graph";
import { JobDetailView } from "./jobs/job-detail-view";
import { JobsView } from "./jobs/jobs-view";
import { AppShell } from "./layout/app-shell";

const mocks = vi.hoisted(() => ({ theme: "dark", setTheme: vi.fn(), pathname: "/jobs/fixture" }));
vi.mock("next/navigation", async () => ({
	...(await import("@/test/navigation")),
	usePathname: () => mocks.pathname,
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next-themes", () => ({
	useTheme: () => ({ resolvedTheme: mocks.theme, setTheme: mocks.setTheme }),
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	jobsApi: { list: vi.fn(), detail: vi.fn() },
}));
vi.mock("./jobs/job-runs", () => ({
	JobRuns: ({ jobId }: { jobId: string }) => <output>Runs for {jobId}</output>,
}));
vi.mock("@xyflow/react", () => ({
	Background: () => null,
	Controls: () => null,
	Handle: () => null,
	Position: { Left: "left", Right: "right" },
	ReactFlow: ({
		nodes,
		edges,
		nodeTypes,
	}: {
		nodes: { id: string; data: unknown }[];
		edges: { id: string; label?: string }[];
		nodeTypes: { box: ComponentType<{ data: unknown }> };
	}) => (
		<>
			{nodes.map((node) => (
				<nodeTypes.box key={node.id} data={node.data} />
			))}
			{edges.map((edge) => (
				<span key={edge.id}>{edge.label}</span>
			))}
		</>
	),
}));

const job: JobDetail = {
	id: "facility/weekly",
	namespace: "operations",
	tier: "silver",
	owner: "Facility",
	task: "python",
	interval: null,
	output: "facility_silver.weekly",
	dependencies: ["facility.raw"],
	source_path: "jobs/operations/facility_silver/weekly/job.yaml",
	start_date: null,
	preset: null,
	window: { size: "1d" },
	hooks: ["check"],
	example: false,
};

function view(component: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(component, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		),
	});
}
beforeEach(() => {
	vi.resetAllMocks();
	mocks.theme = "dark";
	mocks.pathname = "/jobs/fixture";
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

it("filters jobs by namespace and search, with examples hidden until asked for", async () => {
	vi.mocked(jobsApi.list).mockImplementation(async (filters) =>
		filters?.includeExample
			? [job, { ...job, id: "example", namespace: "_example", owner: "" }]
			: [job],
	);
	localStorage.clear();
	view(<JobsView />);
	expect((await screen.findByRole("link", { name: job.id })).getAttribute("href")).toBe(
		"/jobs/facility%2Fweekly",
	);
	expect(jobsApi.list).toHaveBeenLastCalledWith({ includeExample: false });
	expect(screen.queryByText("No owner specified")).toBeNull();
	fireEvent.click(screen.getByLabelText("Include examples"));
	expect(await screen.findByText("No owner specified")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Filter namespace"), { target: { value: "_example" } });
	expect(screen.queryByRole("link", { name: job.id })).toBeNull();
	fireEvent.click(screen.getByLabelText("Include examples"));
	await screen.findByRole("link", { name: job.id });
	expect(screen.queryByText("No owner specified")).toBeNull();
	// Switching back shows the list read a moment ago instead of asking again.
	expect(jobsApi.list).toHaveBeenCalledTimes(2);
	fireEvent.change(screen.getByLabelText("Search jobs"), {
		target: { value: "  FACILITY_SILVER  " },
	});
	expect(screen.getByRole("link", { name: job.id })).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Search jobs"), { target: { value: "absent" } });
	expect(screen.getByText("No jobs found")).toBeTruthy();
});

it("keeps the job list empty on failure and retries the same request", async () => {
	vi.mocked(jobsApi.list).mockRejectedValueOnce(new Error("unavailable")).mockResolvedValue([]);
	view(<JobsView />);
	expect(screen.getByText("Loading Morax jobs...")).toBeTruthy();
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("unavailable"),
	);
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByText("No jobs found")).toBeTruthy();
	expect(jobsApi.list).toHaveBeenCalledTimes(2);
});

it("loads the requested job after retry and renders declared details and history identity", async () => {
	vi.mocked(jobsApi.detail).mockRejectedValueOnce(new Error("denied")).mockResolvedValue(job);
	view(<JobDetailView jobId={job.id} />);
	expect(screen.getByText("Loading job details...")).toBeTruthy();
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("denied"),
	);
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByRole("heading", { name: job.id })).toBeTruthy();
	for (const value of [
		"Manual",
		"1d",
		"facility.raw",
		"check",
		job.source_path,
		"Runs for facility/weekly",
	]) {
		expect(screen.getByText(value)).toBeTruthy();
	}
	expect(jobsApi.detail).toHaveBeenLastCalledWith(job.id);
});

it("labels missing job settings without manufacturing dependencies or hooks", async () => {
	vi.mocked(jobsApi.detail).mockResolvedValue({
		...job,
		tier: "",
		dependencies: [],
		window: {},
		hooks: [],
		example: true,
	});
	view(<JobDetailView jobId={job.id} />);
	expect(await screen.findByText("operations / Unclassified")).toBeTruthy();
	expect(screen.getByText("Yes")).toBeTruthy();
	expect(screen.getByText("No upstream job dependencies defined.")).toBeTruthy();
	expect(screen.getByText("No execution window settings defined.")).toBeTruthy();
	expect(screen.getByText("No hooks defined.")).toBeTruthy();
});

it("marks navigation active, disables unavailable pages and toggles the current theme", () => {
	const { rerender } = view(<AppShell>Workspace content</AppShell>);
	const desktop = within(screen.getByLabelText("Main navigation"));
	const mobile = within(screen.getByLabelText("Mobile navigation"));
	expect(desktop.getByRole("link", { name: "Jobs" }).getAttribute("aria-current")).toBe("page");
	expect(mobile.getByRole("link", { name: "Jobs" }).getAttribute("aria-current")).toBe("page");
	expect(
		desktop.getByText("Streams").closest("[aria-disabled]")?.getAttribute("aria-disabled"),
	).toBe("true");
	expect(mobile.queryByText("Streams")).toBeNull();
	expect(desktop.getByRole("link", { name: "Runs" }).getAttribute("href")).toBe("/runs");
	expect(mobile.getByRole("link", { name: "Runs" }).getAttribute("href")).toBe("/runs");
	expect(screen.getByRole("main").textContent).toBe("Workspace content");
	fireEvent.click(screen.getByRole("button", { name: "Switch theme" }));
	expect(mocks.setTheme).toHaveBeenLastCalledWith("light");
	mocks.theme = "light";
	mocks.pathname = "/catalog";
	rerender(<AppShell>Workspace content</AppShell>);
	expect(desktop.getByRole("link", { name: "Data catalog" }).getAttribute("aria-current")).toBe(
		"page",
	);
	fireEvent.click(screen.getByRole("button", { name: "Switch theme" }));
	expect(mocks.setTheme).toHaveBeenLastCalledWith("dark");
});

it("renders lineage provenance and opens only an internal non-root dataset", () => {
	const lineage: Lineage = {
		root: "root",
		note: "",
		nodes: [
			{ id: "root", label: "Root", kind: "table", namespace: null, tier: null, depth: 0 },
			{
				id: "upstream",
				label: "Upstream",
				kind: "materialized_view",
				namespace: "operations",
				tier: "silver",
				depth: -1,
			},
			{
				id: "outside",
				label: "External",
				kind: "external",
				namespace: null,
				tier: null,
				depth: -2,
			},
		],
		edges: [{ source: "upstream", target: "root", via: "declared job" }],
	};
	const onOpen = vi.fn();
	render(<LineageGraph lineage={lineage} onOpen={onOpen} />);
	// The root and an external reference cannot be opened, so they are text, not controls.
	expect(
		screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent),
	).toEqual([expect.stringMatching(/^Open upstream,/), "Pause motion"]);
	for (const name of ["Root", "External"]) {
		fireEvent.click(screen.getByText(name));
	}
	expect(onOpen).not.toHaveBeenCalled();
	expect(screen.getByText("outside the catalog")).toBeTruthy();
	expect(screen.getByText("materialized view · silver")).toBeTruthy();
	expect(screen.getByText("declared job")).toBeTruthy();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Open upstream, upstream, 1 level, materialized view · silver",
		}),
	);
	expect(onOpen).toHaveBeenCalledExactlyOnceWith("upstream");
});
