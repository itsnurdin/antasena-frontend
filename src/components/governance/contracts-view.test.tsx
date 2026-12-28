import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "@/lib/api";
import { tableFixture } from "@/test/metadata-fixtures";
import { ContractsView } from "./contracts-view";
import { contract, contractRow, definition, show, TABLE } from "./governance-test-kit";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
	metadataApi: { dataset: vi.fn() },
	specsApi: {
		definitions: vi.fn(),
		definition: vi.fn(),
		contracts: vi.fn(),
		contract: vi.fn(),
		quality: vi.fn(),
	},
}));

beforeEach(() => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [{ ...tableFixture, id: TABLE }],
		coverage: "complete",
		source: "morax_preview",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([]);
	vi.mocked(metadataApi.dataset).mockRejectedValue(new ApiError(503, "down"));
	vi.mocked(specsApi.definition).mockResolvedValue(definition);
	vi.mocked(specsApi.contract).mockResolvedValue(contract);
	vi.mocked(specsApi.contracts).mockResolvedValue([contract]);
});

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	window.history.replaceState(null, "", "/");
});

const listed = () =>
	within(screen.getByRole("table", { name: "Data contracts" }))
		.getAllByRole("link")
		.map((link) => link.getAttribute("aria-label"))
		.filter((name) => !name?.startsWith("kafka:"));

it("opens the first contract beside the list, with its rules and no result", async () => {
	show(<ContractsView />);
	expect(await screen.findByText("Declared rules only.")).toBeTruthy();
	const row = screen
		.getAllByRole("link", { name: TABLE })
		.find((link) => link.getAttribute("aria-current") === "page");
	expect(row?.getAttribute("href")).toBe(`/contracts/${TABLE}`);
	expect(screen.getByText("192 hours")).toBeTruthy();
	expect(screen.getByText("more_than 0")).toBeTruthy();
	expect(screen.getByText("No consumers declared.")).toBeTruthy();
	// A declared rule is not a passed one.
	expect(screen.getByRole("img", { name: "No result" })).toBeTruthy();
	expect(screen.queryByRole("img", { name: "Passed" })).toBeNull();
	expect(
		screen
			.getAllByRole("link", { name: TABLE })
			.some((link) => link.getAttribute("href") === `/jobs/${TABLE}`),
	).toBe(true);
});

it("tells what could not be loaded from what is not declared", async () => {
	show(<ContractsView selected={TABLE} />);
	const value = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
	expect(await screen.findByText("facility-team")).toBeTruthy();
	expect(value("Support")).toBe("Not declared");
	expect(value("Freshness column")).toBe("Not declared");
	expect(value("Retention")).toBe("Not declared");
	await vi.waitFor(() => expect(value("Steward")).toBe("Could not load"));
	expect(value("Update schedule")).toBe("No job that you can see writes this table");
});

it("keeps the contract when its table definition is missing or cannot be read", async () => {
	vi.mocked(specsApi.definition).mockRejectedValue(new ApiError(404, "none"));
	show(<ContractsView selected={TABLE} />);
	expect(await screen.findByText(/so its columns are not declared/)).toBeTruthy();
	expect(screen.queryByRole("link", { name: "View table definition" })).toBeNull();
	cleanup();
	vi.mocked(specsApi.definition).mockRejectedValue(new ApiError(503, "down"));
	show(<ContractsView selected={TABLE} />);
	expect(
		await screen.findByText(/could not be loaded, so its columns are not shown/),
	).toBeTruthy();
});

it("states the schedule of the job that writes the table, without a timezone", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue([
		{
			id: "facility_silver.pue_weekly",
			namespace: "operations",
			tier: "silver",
			owner: "facility-team",
			task: "ch-sql",
			interval: "0 22 * * 0",
			output: TABLE,
			dependencies: [],
			source_path: "jobs/x/job.yaml",
		},
	]);
	show(<ContractsView selected={TABLE} />);
	expect(await screen.findByText(/derived from the job: Sundays at 22:00/)).toBeTruthy();
	expect(screen.queryByText(/WIB/)).toBeNull();
});

it("reads structured support and consumers in plain words", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue({
		...contract,
		support: { channel: "#facility", escalation: "facility-team" },
		consumers: ["metabase:dashboard/9"],
		change_policy: { breaking: "major version", notice_days: 14 },
	});
	vi.mocked(specsApi.definition).mockResolvedValue({ ...definition, owner: "" });
	show(<ContractsView selected={TABLE} />);
	expect(await screen.findByText("#facility (escalation: facility-team)")).toBeTruthy();
	expect(screen.getByText("metabase:dashboard/9")).toBeTruthy();
	expect(screen.getByText("breaking: major version; notice days: 14")).toBeTruthy();
});

it("searches, filters and sorts contracts, kept in the address", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([
		contractRow("a.pue", "draft", 2),
		contractRow("b.wue", "active", 9),
		contractRow("c.wue", null, 5),
	]);
	show(<ContractsView selected={TABLE} />);
	await screen.findByRole("link", { name: "a.pue" });
	// The filters stay folded until they are asked for.
	expect(screen.queryByRole("searchbox", { name: "Search contracts" })).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	fireEvent.change(screen.getByRole("searchbox", { name: "Search contracts" }), {
		target: { value: "WUE" },
	});
	expect(listed()).toEqual(["b.wue", "c.wue"]);
	fireEvent.change(screen.getByRole("combobox", { name: "Sort contracts" }), {
		target: { value: "checks" },
	});
	expect(listed()).toEqual(["c.wue", "b.wue"]);
	expect(window.location.search).toBe("?q=WUE&sort=checks");
	// The next record keeps them.
	expect(screen.getByRole("link", { name: "c.wue" }).getAttribute("href")).toBe(
		"/contracts/c.wue?q=WUE&sort=checks",
	);
	fireEvent.change(screen.getByRole("combobox", { name: "Filter status" }), {
		target: { value: "not stated" },
	});
	expect(listed()).toEqual(["c.wue"]);
	expect(screen.getByText("1 of 3")).toBeTruthy();
	fireEvent.change(screen.getByRole("combobox", { name: "Filter status" }), {
		target: { value: "draft" },
	});
	expect(screen.getByText(/No contracts found/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
	expect(listed()).toEqual(["a.pue", "b.wue", "c.wue"]);
	expect(window.location.search).toBe("");
});

it("lists the chosen namespace and still opens a record of another one", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([
		contractRow("a.pue"),
		contractRow("p.order", "draft", 1, "business"),
	]);
	show(<ContractsView />, ["operations", "business"]);
	await screen.findByRole("link", { name: "a.pue" });
	expect(listed()).toEqual(["a.pue"]);
	expect(screen.getByText("dataset with a contract")).toBeTruthy();
	cleanup();
	show(<ContractsView selected="p.order" />, ["operations", "business"]);
	await screen.findByRole("link", { name: "a.pue" });
	expect(listed()).toEqual(["a.pue", "p.order"]);
});

it("reaches the contracts of a namespace that is not in the menu", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([
		contractRow("a.pue"),
		contractRow("x.sample", "draft", 1, "examples"),
	]);
	window.history.replaceState(null, "", "/contracts?namespace=examples");
	show(<ContractsView />, ["operations"]);
	await screen.findByRole("link", { name: "x.sample" });
	expect(listed()).toEqual(["x.sample"]);
	fireEvent.change(screen.getByLabelText("Filter namespace"), { target: { value: "" } });
	expect(listed()).toEqual(["a.pue"]);
	cleanup();
	// Nothing in the namespace of the menu: the others are offered in its place.
	window.history.replaceState(null, "", "/contracts");
	show(<ContractsView />, ["business"]);
	fireEvent.click(await screen.findByRole("button", { name: "View examples" }));
	expect(window.location.search).toBe("?namespace=examples");
	expect(listed()).toEqual(["x.sample"]);
});

it("names the jobs that read the contract, also when it declares no check", async () => {
	vi.mocked(specsApi.contract).mockResolvedValue({
		...contract,
		checks: [],
		enforced_by: ["ops.reader"],
	});
	show(<ContractsView selected={TABLE} />);
	expect((await screen.findByRole("link", { name: "ops.reader" })).getAttribute("href")).toBe(
		"/jobs/ops.reader",
	);
});

it("marks the example streams and never counts them as contracts", async () => {
	show(<ContractsView selected="kafka:robot-mail-alert" />);
	expect(await screen.findByText("1 · 2 sample")).toBeTruthy();
	expect(screen.getByRole("heading", { name: "kafka:robot-mail-alert" })).toBeTruthy();
	expect(screen.getAllByText("Sample")).toHaveLength(3);
	expect(specsApi.contract).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("tab", { name: /Stream schemas/ }));
	expect(window.location.search).toBe("?tab=schemas");
	expect(screen.getByRole("table", { name: "Stream schemas" })).toBeTruthy();
	expect(screen.getAllByText("Sample")).toHaveLength(1);
});

it("says a contract is not declared instead of raising an alarm, and links the dataset", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([contractRow("a.pue")]);
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(404, "none"));
	show(<ContractsView selected={TABLE} />);
	expect(await screen.findByText(/No data contract is declared/)).toBeTruthy();
	expect(screen.getByRole("region", { name: TABLE })).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
	expect((await screen.findByRole("link", { name: TABLE })).getAttribute("href")).toBe(
		`/catalog?table=${TABLE}`,
	);
	// The list is still there to go on with.
	expect(screen.getByRole("link", { name: "a.pue" })).toBeTruthy();
});

it("keeps a failed contract an error with a retry", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(503, "down"));
	show(<ContractsView selected={TABLE} />);
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});

it("shows no count and no example record when the list cannot be read", async () => {
	vi.mocked(specsApi.contracts).mockRejectedValue(new ApiError(403, "Forbidden"));
	show(<ContractsView />);
	expect(await screen.findByText(/do not allow access to Morax metadata/)).toBeTruthy();
	expect(screen.queryByText(/with a contract/)).toBeNull();
	expect(screen.queryByText("kafka:robot-mail-alert")).toBeNull();
});

it("offers no filter where nothing is declared, and keeps one that hides everything", async () => {
	vi.mocked(specsApi.contracts).mockResolvedValue([contractRow("a.pue")]);
	show(<ContractsView />, ["business"]);
	expect(await screen.findByText("No datasets in this namespace.")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Filter" })).toBeNull();
	cleanup();
	window.history.replaceState(null, "", "/contracts?q=zzz");
	show(<ContractsView />, ["business"]);
	expect(await screen.findByText(/No contracts found/)).toBeTruthy();
	expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy();
});

it("says that proposing a change to a real contract changed nothing", async () => {
	show(<ContractsView selected={TABLE} />);
	const button = await screen.findByRole("button", { name: "Propose change" });
	const fetch = vi.spyOn(globalThis, "fetch");
	const said = vi.fn();
	window.addEventListener("antasena:toast", said, { once: true });
	fireEvent.click(button);
	expect((said.mock.calls[0][0] as CustomEvent).detail).toMatch(/Nothing was changed/);
	expect(fetch).not.toHaveBeenCalled();
	fetch.mockRestore();
});
