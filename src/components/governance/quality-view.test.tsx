import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "@/lib/api";
import type { DeclaredCheck } from "@/lib/spec-types";
import { tableFixture } from "@/test/metadata-fixtures";
import { check, contract, definition, show, TABLE } from "./governance-test-kit";
import { QualityView } from "./quality-view";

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

const answer = (...checks: DeclaredCheck[]) =>
	vi.mocked(specsApi.quality).mockResolvedValue({
		checks,
		results_connected: false,
		note: "Declared rules only.",
	});
const list = () => screen.getByRole("table", { name: "Datasets with declared checks" });

it("shows declared rules with no result, never a pass or a percentage", async () => {
	answer(check, { ...check, name: "building_not_null", origin: "column", severity: null });
	show(<QualityView />);
	expect(await screen.findByText("2 checks declared, no results", { exact: false })).toBeTruthy();
	expect(screen.getByRole("note").textContent).toBe("Declared rules only.");
	const row = within(list()).getByRole("link", { name: TABLE }).closest("tr") as HTMLElement;
	expect(row.textContent).toMatch(/2No result$/);
	expect(screen.queryByText(/%/)).toBeNull();
	expect(screen.queryByRole("img", { name: "Passed" })).toBeNull();
	expect(screen.getAllByRole("img", { name: "No result" })).toHaveLength(2);
	expect(screen.getByText("Not stated")).toBeTruthy();
	expect(screen.getAllByText(/more_than 0/)).toHaveLength(2);
});

it("filters declared quality rules by origin", async () => {
	answer(check, { ...check, name: "building_not_null", origin: "column", severity: null });
	window.history.replaceState(null, "", "/quality?origin=column");
	show(<QualityView />);
	expect(await screen.findByText("building_not_null")).toBeTruthy();
	expect(screen.queryByText("rows_present")).toBeNull();
	expect(screen.getByText(/1 of 2 checks declared/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
	expect(screen.getByText("rows_present")).toBeTruthy();
});

it("searches declared rules by check, dataset or column", async () => {
	answer(check, { ...check, name: "level_known", table: "other.table", column: "level" });
	show(<QualityView />);
	fireEvent.click(await screen.findByRole("button", { name: "Filter" }));
	fireEvent.change(screen.getByRole("searchbox", { name: "Search rules" }), {
		target: { value: "level" },
	});
	expect(within(list()).queryByRole("link", { name: TABLE })).toBeNull();
	expect(screen.getByText("level_known")).toBeTruthy();
	expect(screen.getByText("1 of 2")).toBeTruthy();
});

it("links a dataset only when the catalog lists it, and sorts by name", async () => {
	answer({ ...check, table: TABLE }, { ...check, table: "a.gone" });
	window.history.replaceState(null, "", "/quality?dataset=a.gone&sort=dataset");
	show(<QualityView />);
	await waitFor(() => expect(catalogApi.inventory).toHaveBeenCalled());
	expect(
		within(await screen.findByRole("table", { name: "Datasets with declared checks" }))
			.getAllByRole("link")
			.slice(0, 2)
			.map((link) => link.getAttribute("aria-label")),
	).toEqual(["a.gone", TABLE]);
	expect(
		screen
			.getAllByRole("link", { name: "a.gone" })
			.some((link) => link.getAttribute("href")?.startsWith("/catalog")),
	).toBe(false);
	cleanup();
	window.history.replaceState(null, "", `/quality?dataset=${TABLE}`);
	show(<QualityView />);
	await waitFor(() =>
		expect(
			screen
				.getAllByRole("link", { name: TABLE })
				.some((link) => link.getAttribute("href") === `/catalog?table=${TABLE}`),
		).toBe(true),
	);
});

it("keeps to the namespace, and never drops a rule it cannot place", async () => {
	answer(
		check,
		{ ...check, table: "p.order", source_path: "resources/business/p/order/contract.yaml" },
		{ ...check, table: null, source_path: "somewhere.yaml" },
	);
	show(<QualityView />, ["operations", "business"]);
	expect(await screen.findByText("datasets in operations")).toBeTruthy();
	expect(within(list()).queryByRole("link", { name: "p.order" })).toBeNull();
	expect(within(list()).getByRole("link", { name: "(no dataset named)" })).toBeTruthy();
	// Another namespace is one choice away, also one that the menu does not offer.
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	fireEvent.change(screen.getByLabelText("Filter namespace"), { target: { value: "business" } });
	expect(await screen.findByText("datasets in business")).toBeTruthy();
	expect(within(list()).getByRole("link", { name: "p.order" })).toBeTruthy();
	expect(window.location.search).toBe("?namespace=business");
});

it("shows example results only for an example stream", async () => {
	answer(check);
	window.history.replaceState(null, "", "/quality?dataset=kafka%3Arobot-mail-alert");
	show(<QualityView />);
	expect(await screen.findByText(/4 of 4 checks passing/)).toBeTruthy();
	expect(screen.getByText("Sample results.", { exact: false })).toBeTruthy();
	expect(screen.getByText("1 · 2 sample")).toBeTruthy();
});

it("keeps a failed read an error with a retry", async () => {
	vi.mocked(specsApi.quality).mockRejectedValue(new ApiError(503, "down"));
	show(<QualityView />);
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});

it("says that changing the rules of a real dataset changed nothing", async () => {
	answer(check);
	show(<QualityView />);
	const button = await screen.findByRole("button", { name: "Change rules" });
	const fetch = vi.spyOn(globalThis, "fetch");
	const said = vi.fn();
	window.addEventListener("antasena:toast", said, { once: true });
	fireEvent.click(button);
	expect((said.mock.calls[0][0] as CustomEvent).detail).toMatch(/Nothing was changed/);
	expect(fetch).not.toHaveBeenCalled();
	fetch.mockRestore();
});
