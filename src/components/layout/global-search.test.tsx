import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "@/lib/api";
import type { GlossaryResponse } from "@/lib/metadata-types";
import type { ContractSummary } from "@/lib/spec-types";
import { tableFixture } from "@/test/metadata-fixtures";
import { GlobalSearch } from "./global-search";
import { openSearch } from "./open-search";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
	specsApi: { contracts: vi.fn() },
	metadataApi: { glossary: vi.fn() },
}));

const job = {
	id: "ops.incident_load",
	namespace: "operations",
	tier: "silver",
	owner: "fixture",
	task: "ch-sql",
	interval: "0 7 * * *",
	output: null,
	dependencies: [],
	source_path: "jobs/x/job.yaml",
};
const contract = (dataset: string, example: boolean): ContractSummary => ({
	dataset,
	namespace: "operations",
	version: "1.0.0",
	status: "draft",
	effective_from: null,
	description: "",
	check_count: 1,
	enforced_by: [],
	example,
	source_path: "resources/x/contract.yaml",
});

function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<button type="button" onClick={openSearch}>
				Search
			</button>
			<GlobalSearch />
		</QueryClientProvider>,
	);
}
const press = (key: string, extra = {}) => fireEvent.keyDown(window, { key, ...extra });
const type = (value: string) =>
	fireEvent.change(screen.getByRole("combobox", { name: "Search everything" }), {
		target: { value },
	});
const selected = () =>
	screen.getAllByRole("option").find((node) => node.getAttribute("aria-selected") === "true");

beforeEach(() => {
	localStorage.clear();
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "complete",
		source: "morax_preview",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([job]);
	vi.mocked(specsApi.contracts).mockResolvedValue([
		contract("ops.incident_contract", false),
		contract("_example.incident_contract", true),
	]);
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		terms: [
			{
				id: "t1",
				name: "Incident",
				definition: "An event",
				domain: "proactive",
				synonyms: [],
			},
		],
	} as unknown as GlossaryResponse);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("reads nothing until it is opened, then offers the pages", async () => {
	view();
	expect(catalogApi.inventory).not.toHaveBeenCalled();
	press("k", { ctrlKey: true });
	const pages = await screen.findByRole("group", { name: "Pages" });
	expect(within(pages).getByText("Data catalog")).toBeTruthy();
	// Only the first pages are listed; the scope of its own shows them all, examples marked.
	expect(within(pages).queryByText("Streams")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: /^Pages/ }));
	const streams = screen.getByText("Streams", { selector: "b" }).closest("[role=option]");
	expect(streams?.textContent).toContain("Sample");
	await waitFor(() => expect(catalogApi.inventory).toHaveBeenCalledTimes(1));
	press("k", { ctrlKey: true });
	await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());
});

it("finds datasets, jobs, contracts and terms, and opens the chosen one from the keyboard", async () => {
	view();
	fireEvent.click(screen.getByRole("button", { name: "Search" }));
	type("incident");
	expect(await screen.findByRole("group", { name: "Tables" })).toBeTruthy();
	expect(await screen.findByRole("group", { name: "Jobs" })).toBeTruthy();
	expect(screen.getByText("Job ch-sql · Daily at 07:00 · fixture")).toBeTruthy();
	expect(await screen.findByRole("group", { name: "Contracts" })).toBeTruthy();
	const terms = await screen.findByRole("group", { name: "Terms" });
	expect(within(terms).getByText("proactive")).toBeTruthy();
	expect(screen.queryByText("_example.incident_contract")).toBeNull();

	type("incident_load");
	const box = screen.getByRole("combobox");
	expect(selected()?.textContent).toContain(job.id);
	expect(box.getAttribute("aria-activedescendant")).toBe(selected()?.id);
	fireEvent.keyDown(box, { key: "Enter" });
	expect(router.push).toHaveBeenCalledExactlyOnceWith("/jobs/ops.incident_load");
	await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());
});

it("keeps the count of example results apart from the real ones", async () => {
	view();
	press("k", { ctrlKey: true });
	await waitFor(() => expect(catalogApi.inventory).toHaveBeenCalled());
	type("alarm");
	expect(await screen.findByRole("button", { name: /^All \d+ · \d+ sample$/ })).toBeTruthy();
	expect(screen.getByRole("button", { name: /^Streams \d+ sample$/ })).toBeTruthy();
	type("incident_load");
	expect(await screen.findByRole("button", { name: /^All \d+$/ })).toBeTruthy();
});

it("moves through the options and wraps, ending with a catalog search for the same words", async () => {
	view();
	press("k", { metaKey: true });
	type("no such thing");
	const box = await screen.findByRole("combobox");
	expect(screen.getByText("Nothing matches")).toBeTruthy();
	expect(selected()?.textContent).toContain("Search columns and descriptions");
	fireEvent.keyDown(box, { key: "ArrowDown" });
	fireEvent.keyDown(box, { key: "Enter" });
	expect(router.push).toHaveBeenCalledWith("/catalog?q=no%20such%20thing");
});

it("names the sources it could not search and still finds the rest", async () => {
	vi.mocked(jobsApi.list).mockRejectedValue(new ApiError(403, "private sentinel"));
	view();
	press("k", { ctrlKey: true });
	type("incident");
	// Shown in the list, and read out with the number of matches.
	expect(await screen.findAllByText(/could not search jobs/)).toHaveLength(2);
	expect(screen.getByRole("status").textContent).toContain("could not search jobs");
	expect(screen.queryByText(/private sentinel/)).toBeNull();
	expect(await screen.findByRole("group", { name: "Tables" })).toBeTruthy();
});

it("leaves other shortcuts alone and stores nothing that was typed", async () => {
	view();
	act(() => void press("k"));
	press("k", { ctrlKey: true, shiftKey: true });
	expect(screen.queryByRole("combobox")).toBeNull();
	press("k", { ctrlKey: true });
	type("secret words");
	expect(JSON.stringify({ ...localStorage })).not.toContain("secret words");
});

describe("while the slow catalog read is still running", () => {
	const twin = { ...tableFixture, id: job.id };
	let arrive: () => void;
	beforeEach(() => {
		vi.mocked(catalogApi.inventory).mockReturnValue(
			new Promise((resolve) => {
				arrive = () =>
					resolve({ items: [twin], coverage: "complete", source: "morax_preview" });
			}),
		);
		vi.mocked(specsApi.contracts).mockResolvedValue([
			contract("ops.incident_load", false),
			contract("ops.incident_load_history", false),
		]);
	});
	const groups = () =>
		screen.getAllByRole("group").map((node) => node.getAttribute("aria-label"));

	it("keeps the option the reader chose, and Enter opens that one", async () => {
		view();
		press("k", { ctrlKey: true });
		type("incident_load");
		await screen.findByRole("group", { name: "Jobs" });
		await screen.findByRole("group", { name: "Contracts" });
		const box = screen.getByRole("combobox");
		fireEvent.keyDown(box, { key: "ArrowDown" });
		fireEvent.keyDown(box, { key: "ArrowDown" });
		const chosen = selected()?.textContent;
		const before = groups();
		act(() => arrive());
		await screen.findByRole("group", { name: "Tables" });
		expect(selected()?.textContent).toBe(chosen);
		expect(box.getAttribute("aria-activedescendant")).toBe(selected()?.id);
		// Late results go below what is already on screen.
		expect(groups()).toEqual([...before, "Tables"]);
		fireEvent.keyDown(box, { key: "Enter" });
		expect(router.push).toHaveBeenCalledExactlyOnceWith("/contracts/ops.incident_load_history");
	});

	it("does not swap the first suggestion for a dataset of the same name", async () => {
		view();
		press("k", { ctrlKey: true });
		type("incident_load");
		await screen.findByRole("group", { name: "Jobs" });
		await screen.findByRole("group", { name: "Contracts" });
		const first = selected()?.textContent;
		act(() => arrive());
		await screen.findByRole("group", { name: "Tables" });
		expect(selected()?.textContent).toBe(first);
	});
});
