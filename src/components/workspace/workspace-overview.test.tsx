import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, runsApi } from "@/lib/api";
import { operationsApi, type Session } from "@/lib/operations-api";
import { tableFixture } from "@/test/metadata-fixtures";
import { readArrangement, WorkspaceOverview } from "./workspace-overview";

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
function view(session?: Partial<Session>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	if (session) client.setQueryData(["session"], session);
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

const card = (name: string) => within(screen.getByRole("region", { name }));

it("shows loading states instead of inventing zero counts", () => {
	vi.mocked(catalogApi.inventory).mockReturnValue(new Promise(() => {}));
	vi.mocked(jobsApi.list).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading catalog summary…")).toBeTruthy();
	expect(screen.getByText("Loading job summary…")).toBeTruthy();
	expect(card("Data assets").queryByText(/tables? in/)).toBeNull();
	expect(screen.queryByText("0")).toBeNull();
});

it("never states a freshness, an approval or an activity that was not read", async () => {
	view();
	expect(await screen.findByText("Not measured")).toBeTruthy();
	expect(screen.getByText("stale tables, not measured").previousElementSibling?.textContent).toBe(
		"–",
	);
	expect(
		screen.getByText("waiting for approval, not connected").previousElementSibling?.textContent,
	).toBe("–");
	for (const name of ["My tasks", "Data quality", "Stream", "Recent activity"])
		expect(card(name).getByText("Sample")).toBeTruthy();
	for (const name of ["Job health", "Data assets"])
		expect(card(name).queryByText("Sample")).toBeNull();
	// What the rows say is invented, so they never lead to a record.
	for (const link of card("My tasks").getAllByRole("link"))
		expect(["/changes", "/catalog", "/home"]).toContain(link.getAttribute("href"));
});

it("requests examples only on opt-in", async () => {
	view();
	await screen.findByText("1 table and 1 view in 1 database");
	expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: false });
	fireEvent.click(screen.getByRole("button", { name: "Example definitions", hidden: true }));
	await waitFor(() =>
		expect(catalogApi.inventory).toHaveBeenCalledWith({ includeExample: true }),
	);
	expect(jobsApi.list).toHaveBeenCalledWith({ includeExample: true });
});

it("counts the chosen namespace only, and links every count to exactly those datasets", async () => {
	const row = (id: string, tier: string, extra = {}) => ({
		...tableFixture,
		id,
		database: id.split(".")[0],
		namespace: "operations",
		tier,
		has_pii: false,
		federated: false,
		...extra,
	});
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [
			row("a_bronze.one", "bronze", { has_pii: true }),
			row("a_bronze.two", "bronze", { declared: false }),
			row("b_bronze.one", "bronze", { federated: true }),
			row("a_gold.one", "gold"),
			row("loose.one", ""),
			row("c_gold.one", "gold", { namespace: "business" }),
		],
		coverage: "complete",
		source: "morax_preview",
	});
	view({ namespaces: ["operations", "business"] });
	expect(await screen.findByText("5 tables in 4 databases")).toBeTruthy();
	const link = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");
	expect(link(/^bronze: 3/)).toBe("/catalog?namespace=operations&tier=bronze");
	expect(link(/^gold: 1/)).toBe("/catalog?namespace=operations&tier=gold");
	expect(link(/1 with PII/)).toBe("/catalog?namespace=operations&pii=true");
	expect(link(/1 fed by a sheet/)).toBe("/catalog?namespace=operations&federated=true");
	expect(screen.getByText(/1 not declared in Morax/)).toBeTruthy();
	expect(
		screen.getByRole("img", { name: "Tables by tier: bronze 3, gold 1, no tier 1" }),
	).toBeTruthy();
});

it("keeps available jobs visible when catalog fails and recovers with retry", async () => {
	vi.mocked(catalogApi.inventory).mockRejectedValueOnce(new Error("offline"));
	view();
	await screen.findByText("Catalog summary unavailable");
	expect(await screen.findByText("1 job, no finished run known")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Retry catalog" }));
	expect(await screen.findByText("1 table and 1 view in 1 database")).toBeTruthy();
});

it("keeps catalog available when jobs are unauthorized and supports recovery", async () => {
	vi.mocked(jobsApi.list).mockRejectedValueOnce(new Error("unauthorized"));
	view();
	await screen.findByText("Job summary unavailable");
	expect(await screen.findByText("1 table and 1 view in 1 database")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Retry jobs" }));
	expect(await screen.findByText("1 job, no finished run known")).toBeTruthy();
});

it("displays real empty responses as empty", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [],
		coverage: "complete",
		source: "morax_preview",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([]);
	view();
	expect(await screen.findByText("0 tables in 0 databases")).toBeTruthy();
	expect(await screen.findByText("Jobs declared for this namespace appear here.")).toBeTruthy();
});

it("labels a partial snapshot without displaying comprehensive totals", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "partial",
		source: "metadata_service",
	});
	view();
	expect(await screen.findByText(/Partial catalog/)).toBeTruthy();
	expect(screen.queryByText(/in 1 database/)).toBeNull();
	expect(card("Data assets").queryByRole("link", { name: /bronze|PII/ })).toBeNull();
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
	card("Job health")
		.getAllByRole("link")
		.map((link) => link.getAttribute("href"))
		.filter((href) => href?.startsWith("/jobs/"));

it("lists failures first by the latest run, and rates only runs that ended", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue(
		["ops.ok", "ops.bad", "ops.fixed", "ops.now", "ops.never"].map((id) => ({ ...job, id })),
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
	expect(
		await screen.findByText("1 of 3 jobs failed in the last run · 2 running or not known"),
	).toBeTruthy();
	expect(screen.getByText("Needs action")).toBeTruthy();
	expect(screen.getByText("67%")).toBeTruthy();
	expect(runRows()).toEqual(["/jobs/ops.bad"]);
	expect(screen.getByText(/from the newest 100 runs/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "2 other" }));
	expect(runRows()).toEqual(["/jobs/ops.now", "/jobs/ops.never"]);
	expect(screen.getByText("no recent run")).toBeTruthy();
	expect(runsApi.list).toHaveBeenCalledWith(0, 100);
});

it("leaves the failed run of an example job out until examples are asked for", async () => {
	vi.mocked(jobsApi.list).mockImplementation(async (options) =>
		options?.includeExample ? [job, { ...job, id: "example.job" }] : [job],
	);
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [run("example.job", "failed", 23)],
		next_offset: null,
		truncated: false,
	});
	view();
	expect(await screen.findByText("1 job, no finished run known")).toBeTruthy();
	expect(screen.queryByText("Needs action")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Example definitions", hidden: true }));
	expect(await screen.findByText("Needs action")).toBeTruthy();
	expect(runRows()).toEqual(["/jobs/example.job"]);
});

it("does not call jobs healthy while some have no known run", async () => {
	view();
	expect(await screen.findByText("1 job, no finished run known")).toBeTruthy();
	expect(screen.queryByText("Healthy")).toBeNull();
	expect(screen.getByText("last runs succeeded").previousElementSibling?.textContent).toBe("–");
});

it("treats switched-off run history as a setting and a failure as a failure", async () => {
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(404, "Run history is not enabled"));
	view();
	expect(await screen.findByText("Run history is disabled by the operator.")).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(runRows()).toEqual(["/jobs/db.job"]);
	cleanup();
	vi.mocked(runsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view();
	expect(await screen.findByRole("button", { name: "Retry recent runs" })).toBeTruthy();
	expect(screen.queryByText(/failed in the last run/)).toBeNull();
	expect(await screen.findByText("1 table and 1 view in 1 database")).toBeTruthy();
});

it("shows the real audit log where records are switched on, and never an example instead", async () => {
	const audit = vi.spyOn(operationsApi, "audit").mockRejectedValueOnce(new Error("down"));
	view({ namespaces: ["operations"], workflows_enabled: true });
	const retry = await screen.findByRole("button", { name: "Retry recent activity" });
	audit.mockResolvedValue({
		order: "desc",
		before: null,
		items: [
			{
				seq: 1,
				at: 1_798_000_000,
				actor: "ani",
				action: "request.save",
				namespace: "operations",
				resource: "r-1",
			},
		],
	});
	fireEvent.click(retry);
	expect(await screen.findByText(/request.save r-1/)).toBeTruthy();
	expect(card("Recent activity").queryByText("Sample")).toBeNull();
	expect(screen.queryByText(/MR !214 opened/)).toBeNull();
});

it("does not say nothing ever happened while older audit pages exist", async () => {
	const other = {
		seq: 9,
		at: 1_798_000_000,
		actor: "ani",
		action: "request.save",
		namespace: "business",
		resource: "r-1",
	};
	vi.spyOn(operationsApi, "audit").mockResolvedValue({
		order: "desc",
		before: 9,
		items: [other],
	});
	view({ namespaces: ["operations", "business"], workflows_enabled: true });
	expect(await screen.findByText("None in the newest 1 event")).toBeTruthy();
	expect(screen.queryByText("No activity yet")).toBeNull();
});

it("folds, hides and remembers the cards", async () => {
	view();
	fireEvent.click(screen.getByRole("button", { name: "Collapse Stream" }));
	expect(card("Stream").queryByText("mail-alert")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Data quality", hidden: true }));
	expect(screen.queryByRole("region", { name: "Data quality" })).toBeNull();
	cleanup();
	view();
	expect(screen.getByRole("button", { name: "Open Stream" })).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
	fireEvent.click(screen.getByRole("button", { name: "Open all" }));
	expect(card("Stream").getByText("mail-alert")).toBeTruthy();
	expect(readArrangement("not json")).toEqual({ cols: 2, shut: [], hide: [] });
	expect(readArrangement('{"cols":1,"hide":["quick","gone"]}').hide).toEqual(["quick"]);
});
