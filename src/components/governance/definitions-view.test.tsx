import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "@/lib/api";
import { setShowExamples } from "@/lib/show-examples";
import { tableFixture } from "@/test/metadata-fixtures";
import { DefinitionsView } from "./definitions-view";
import { contract, definition, show, summary, TABLE } from "./governance-test-kit";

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

const view = {
	...summary,
	id: "facility_gold.v_pue",
	kind: "view",
	engine: null,
	has_contract: false,
	pii_classification: null,
};
const database = { ...summary, id: "facility_silver", kind: "database", engine: "Replicated" };

it("starts with the databases that are declared and an example form", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([database, summary, view]);
	show(<DefinitionsView />);
	const table = await screen.findByRole("table", { name: "Existing databases" });
	const silver = await within(table).findByRole("link", { name: "facility_silver" });
	expect(silver.getAttribute("href")).toBe("/tables?database=facility_silver");
	expect(within(table).getByText("Replicated")).toBeTruthy();
	expect(within(table).getByText("1 table")).toBeTruthy();
	// No database definition, so no engine is claimed for it.
	expect(within(table).getByText("Not declared")).toBeTruthy();
	expect(within(table).getByText("1 view")).toBeTruthy();
	expect(screen.getAllByText("Sample")).toHaveLength(1);
	expect(specsApi.definitions).toHaveBeenCalledWith({ includeExample: false });
});

it("checks the new table as it is typed and sends nothing", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([]);
	const fetch = vi.spyOn(globalThis, "fetch");
	show(<DefinitionsView />);
	const open = screen.getByRole<HTMLButtonElement>("button", { name: "Open resource MR" });
	expect(screen.getByText("Ready to submit")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Table name"), { target: { value: "ticket_daily" } });
	expect(screen.getByText("1 to fix")).toBeTruthy();
	expect(open.disabled).toBe(true);
	fireEvent.change(screen.getByLabelText("Table name"), { target: { value: "detail_x" } });
	fireEvent.click(screen.getByLabelText("Column 2 contains PII"));
	expect(screen.getByText(/must be tokenized before writing/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Delete column site" }));
	expect(screen.getByText("not in the column list: site")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("ORDER BY"), { target: { value: "created_date" } });
	const said = vi.fn();
	window.addEventListener("antasena:toast", said);
	fireEvent.click(open);
	expect((said.mock.calls[0][0] as CustomEvent).detail).toMatch(/nothing was changed/);
	expect(fetch).not.toHaveBeenCalled();
	fetch.mockRestore();
});

it("lists the declared definitions for a filter in the address, and keeps the list open", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([summary, view]);
	window.history.replaceState(null, "", "/tables?kind=view");
	show(<DefinitionsView />);
	const table = screen.getByRole("table", { name: "Table definitions" });
	const row = await within(table).findByRole("link", { name: view.id });
	expect(row.getAttribute("href")).toBe(`/tables/${view.id}?kind=view`);
	expect(within(table).queryByRole("link", { name: TABLE })).toBeNull();
	expect(screen.getByText("1 of 2")).toBeTruthy();
	fireEvent.change(screen.getByRole("combobox", { name: "Filter kind" }), {
		target: { value: "" },
	});
	expect(within(table).getByRole("link", { name: TABLE }).getAttribute("href")).toBe(
		`/tables/${TABLE}`,
	);
	expect(window.location.search).toBe("?view=declared");
	expect(screen.queryByText("Sample")).toBeNull();
});

it("shows examples only when the reader asks for them", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([summary]);
	window.history.replaceState(null, "", "/tables?view=declared");
	show(<DefinitionsView />);
	await screen.findByRole("link", { name: TABLE });
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	fireEvent.click(screen.getByRole("checkbox", { name: "Include examples" }));
	expect(specsApi.definitions).toHaveBeenLastCalledWith({ includeExample: true });
	setShowExamples(false);
});

it("explains a missing permission instead of showing an empty list", async () => {
	vi.mocked(specsApi.definitions).mockRejectedValue(new ApiError(403, "Forbidden"));
	show(<DefinitionsView />);
	expect(await screen.findByText(/do not allow access to Morax metadata/)).toBeTruthy();
	cleanup();
	window.history.replaceState(null, "", "/tables?view=declared");
	show(<DefinitionsView />);
	expect(await screen.findByText(/do not allow access to Morax metadata/)).toBeTruthy();
});

it("shows the spec as written and labels the DDL as local only", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([summary]);
	show(<DefinitionsView selected={TABLE} />);
	expect(await screen.findByRole("figure", { name: "Specification source" })).toBeTruthy();
	expect(screen.getByText(/not the production/)).toBeTruthy();
	expect(screen.getByRole("link", { name: "View data contract" }).getAttribute("href")).toBe(
		`/contracts/${TABLE}`,
	);
	expect(screen.getByText("pii:none")).toBeTruthy();
});

it("names a definition that is not there", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([summary]);
	vi.mocked(specsApi.definition).mockRejectedValue(new ApiError(404, "none"));
	show(<DefinitionsView selected="no.such" />);
	expect(await screen.findByText(/Morax has no definition with this name/)).toBeTruthy();
	expect(screen.getByRole("region", { name: "no.such" })).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
});
