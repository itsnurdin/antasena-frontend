import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, catalogApi, metadataApi, specsApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
import facilityMetadata from "@/test/facility-metadata.json";
import { datasetFixture, tableFixture } from "@/test/metadata-fixtures";
import { CatalogView } from "./catalog-view";
import { TableDetail } from "./table-detail";

// router.replace and push change the URL that useSearchParams reports, as in Next.js.
const navigation = vi.hoisted(() => {
	const listeners = new Set<() => void>();
	const go = (href: string) => {
		state.params = new URLSearchParams(href.split("?")[1] ?? "");
		for (const listener of listeners) listener();
	};
	let params = new URLSearchParams();
	const state = {
		go,
		get params() {
			return params;
		},
		// The view also reads the address itself, so both always agree.
		set params(next: URLSearchParams) {
			params = next;
			History.prototype.replaceState.call(window.history, null, "", `/catalog?${next}`);
		},
		listeners,
		entries: [] as string[],
		replace: vi.fn(go),
		push: vi.fn((href: string) => {
			state.entries.push(`?${state.params}`);
			go(href);
		}),
		back: vi.fn(() => go(state.entries.pop() ?? "")),
	};
	return state;
});
vi.mock("next/navigation", async () => {
	const { useSyncExternalStore } = await import("react");
	return {
		useRouter: () => navigation,
		useSearchParams: () =>
			useSyncExternalStore(
				(listener) => {
					navigation.listeners.add(listener);
					return () => navigation.listeners.delete(listener);
				},
				() => navigation.params,
			),
	};
});
// A tab change writes the address directly; Next.js passes that on to useSearchParams.
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (data, title, href) => {
	replaceState(data, title, href);
	navigation.go(String(href));
};
vi.mock("./lineage-graph", () => ({ LineageGraph: () => <p>Lineage diagram</p> }));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	catalogApi: { table: vi.fn(), inventory: vi.fn(), lineage: vi.fn() },
	jobsApi: { list: async () => [] },
	metadataApi: { dataset: vi.fn() },
	specsApi: { contract: vi.fn() },
}));
/** The name of a record can wrap after `.` and `_`, which the test library reads as spaces. */
const named = (id: string) => (name: string) => name.replaceAll(" ", "") === id;
function view(component: React.ReactNode) {
	const c = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={c}>{component}</QueryClientProvider>);
}
beforeEach(() => {
	localStorage.clear();
	navigation.push.mockClear();
	navigation.back.mockClear();
	navigation.entries.length = 0;
	navigation.params = new URLSearchParams();
	vi.mocked(catalogApi.table).mockResolvedValue(tableFixture);
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "complete",
		source: "metadata_service",
	});
	vi.mocked(metadataApi.dataset).mockResolvedValue(datasetFixture);
	vi.mocked(catalogApi.lineage).mockResolvedValue({
		root: tableFixture.id,
		nodes: [],
		edges: [],
		note: "Derived from Morax specs",
	});
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
it("offers nine detail tabs with keyboard selection and working original columns", async () => {
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} />);
	const tabs = await screen.findAllByRole("tab");
	expect(tabs.map((t) => t.querySelector("span")?.textContent)).toEqual([
		"Overview",
		"Columns",
		"Lineage",
		"ERD (ontology)",
		"Quality",
		"Drift",
		"Governance",
		"Usage",
		"Access",
	]);
	fireEvent.click(screen.getByRole("tab", { name: "Columns" }));
	expect(screen.getByText("Business key")).toBeTruthy();
	// The arrow keys move between the tabs; Enter or Space opens the one in focus.
	screen.getByRole("tab", { name: "Columns" }).focus();
	fireEvent.keyDown(screen.getByRole("tab", { name: "Columns" }), { key: "ArrowUp" });
	expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Overview" }));
	fireEvent.click(screen.getByRole("tab", { name: "Overview" }));
	expect(await screen.findByRole("link", { name: "Incident" })).toHaveProperty(
		"href",
		expect.stringContaining("/ontology?domain=proactive"),
	);
});
it("shows explicit states for quality (no contract) and usage (not connected)", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(404, "none"));
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="quality" />);
	expect(await screen.findByText("No data contract is declared for this table")).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Usage" }));
	expect(await screen.findByText(/Usage readings are not connected/)).toBeTruthy();
});
it("uses actual ontology relationships in ERD", async () => {
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="erd" />);
	expect(
		await screen.findByRole("table", { name: "Declared ontology relationships" }),
	).toBeTruthy();
	expect(screen.getByText("site_code = site_code")).toBeTruthy();
});
it("keeps original catalog columns available when metadata fails", async () => {
	vi.mocked(metadataApi.dataset).mockRejectedValue(new Error("offline"));
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} />);
	expect(await screen.findByText("Semantic metadata unavailable")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Columns" }));
	expect(screen.getByText("Business key")).toBeTruthy();
});
it("sends existing tier, PII, federation and search filters to the API", async () => {
	view(<CatalogView />);
	await screen.findByRole("button", { name: tableFixture.id });
	expect(screen.getByText(/complete for this source snapshot/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "gold" }));
	fireEvent.click(screen.getByRole("button", { name: /^Has PII/ }));
	fireEvent.click(screen.getByRole("button", { name: "federated_" }));
	fireEvent.change(screen.getByLabelText("Search the catalog"), {
		target: { value: "incident" },
	});
	await waitFor(() =>
		expect(catalogApi.inventory).toHaveBeenLastCalledWith(
			expect.objectContaining({ tier: "gold", pii: true, federated: true, q: "incident" }),
		),
	);
});
it("shows empty and error catalog states", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [],
		coverage: "complete",
		source: "metadata_service",
	});
	const first = view(<CatalogView />);
	expect(await screen.findByText("No matching tables.")).toBeTruthy();
	first.unmount();
	vi.mocked(catalogApi.inventory).mockRejectedValue(new Error("unreachable"));
	view(<CatalogView />);
	expect(await screen.findByText(/Catalog unavailable/)).toBeTruthy();
});

it("labels actual Facility dataset metadata draft and keeps its missing joins empty", async () => {
	vi.mocked(metadataApi.dataset).mockResolvedValue(facilityMetadata.dataset as DatasetMetadata);
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="erd" />);
	expect(await screen.findByText("Draft metadata · awaiting domain-owner approval")).toBeTruthy();
	expect(screen.getByRole("link", { name: "PueWeekly" }).getAttribute("href")).toBe(
		"/ontology?domain=facility&entity=facility.PueWeekly",
	);
	expect(
		screen.getByRole("img", { name: "incident, without declared relationships" }),
	).toBeTruthy();
	expect(screen.queryByText("site_code = site_code")).toBeNull();
});

it.each([false, true])(
	"labels partial inventory and never shows a total (has rows: %s)",
	async (hasRows) => {
		vi.mocked(catalogApi.inventory).mockResolvedValue({
			items: hasRows ? [tableFixture] : [],
			source: "metadata_service",
			coverage: "partial",
		});
		view(<CatalogView />);
		expect(await screen.findByText(/Partial catalog/)).toBeTruthy();
		expect(screen.queryByText("No matching tables.")).toBeNull();
		expect(screen.queryByText(/^\d+ of \d|indexed$/)).toBeNull();
		if (hasRows) expect(screen.getByRole("button", { name: tableFixture.id })).toBeTruthy();
	},
);

it("withdraws stale rows on a timed-out refresh and recovers without a false zero", async () => {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	render(
		<QueryClientProvider client={client}>
			<CatalogView />
		</QueryClientProvider>,
	);
	await screen.findByRole("button", { name: tableFixture.id });
	vi.mocked(catalogApi.inventory).mockRejectedValueOnce(new ApiError(504, "fixture timeout"));
	void client.invalidateQueries({ queryKey: ["catalog-inventory"] });
	expect(await screen.findByText(/previous results were hidden/i)).toBeTruthy();
	expect(screen.queryByRole("button", { name: tableFixture.id })).toBeNull();
	expect(screen.queryByText(/^0 (of|available|found)|indexed/)).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByRole("button", { name: tableFixture.id })).toBeTruthy();
});

describe("catalog filters in the URL", () => {
	const view2 = {
		...tableFixture,
		id: "finance_gold.ledger",
		namespace: "finance",
		kind: "view",
	};
	beforeEach(() => {
		vi.mocked(catalogApi.inventory).mockResolvedValue({
			items: [tableFixture, view2],
			coverage: "complete",
			source: "metadata_service",
		});
	});

	it("restores namespace, kind and the other filters from a link", async () => {
		navigation.params = new URLSearchParams(
			"namespace=finance&kind=view&tier=gold&pii=true&q=ledger&examples=false",
		);
		view(<CatalogView />);
		await waitFor(() =>
			expect(catalogApi.inventory).toHaveBeenCalledWith({
				q: "ledger",
				namespace: "finance",
				kind: "view",
				tier: "gold",
				pii: true,
				federated: undefined,
				includeExample: false,
			}),
		);
		expect((screen.getByLabelText("Namespace") as HTMLSelectElement).value).toBe("finance");
		expect((screen.getByLabelText("Kind") as HTMLSelectElement).value).toBe("view");
		expect((screen.getByLabelText("Search the catalog") as HTMLInputElement).value).toBe(
			"ledger",
		);
		expect(screen.getByRole("button", { name: "gold" }).getAttribute("aria-pressed")).toBe(
			"true",
		);
		expect(screen.getByLabelText<HTMLInputElement>("Include examples").checked).toBe(false);
	});

	it("offers namespace and kind options from the unfiltered inventory and writes the choice", async () => {
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: "More filters" }));
		const namespace = (await screen.findByLabelText("Namespace")) as HTMLSelectElement;
		await screen.findByRole("option", { name: "finance" });
		expect([...namespace.options].map((option) => option.value)).toEqual([
			"",
			"finance",
			"operations",
		]);
		fireEvent.change(namespace, { target: { value: "finance" } });
		fireEvent.change(screen.getByLabelText("Kind"), { target: { value: "view" } });
		expect(window.location.search).toBe("?namespace=finance&kind=view");
		await waitFor(() =>
			expect(catalogApi.inventory).toHaveBeenLastCalledWith(
				expect.objectContaining({ namespace: "finance", kind: "view" }),
			),
		);
		fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "" } });
		expect(navigation.params.get("namespace")).toBeNull();
		expect(navigation.params.get("kind")).toBe("view");
	});

	it("keeps a linked value selectable when it is not in the available options", async () => {
		navigation.params = new URLSearchParams("namespace=archived");
		view(<CatalogView />);
		// A filter from a link opens the panel that holds it.
		expect(screen.getByRole("button", { name: "More filters (1)" })).toBeTruthy();
		await screen.findByRole("option", { name: "archived" });
		expect((screen.getByLabelText("Namespace") as HTMLSelectElement).value).toBe("archived");
	});

	it("keeps filters when a table is opened and clears them without closing it", async () => {
		navigation.params = new URLSearchParams("namespace=operations&tier=silver");
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		expect(navigation.params.toString()).toBe(
			`namespace=operations&tier=silver&table=${encodeURIComponent(tableFixture.id)}`,
		);
		// A selection is a history entry, so the browser's Back returns to the one before.
		expect(navigation.push).toHaveBeenCalledTimes(1);
		fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
		expect(navigation.params.toString()).toBe(`table=${encodeURIComponent(tableFixture.id)}`);
		expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
	});

	it("keeps both of two filters chosen before the page catches up", async () => {
		view(<CatalogView />);
		await screen.findByRole("button", { name: tableFixture.id });
		act(() => {
			screen.getByRole("button", { name: /^bronze/ }).click();
			screen.getByRole("button", { name: /^Has PII/ }).click();
		});
		expect(window.location.search).toBe("?tier=bronze&pii=true");
	});

	it("clears a search that is still waiting for its pause", async () => {
		navigation.params = new URLSearchParams("namespace=operations");
		view(<CatalogView />);
		const box = await screen.findByLabelText<HTMLInputElement>("Search the catalog");
		fireEvent.change(box, { target: { value: "ledger" } });
		fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
		expect(box.value).toBe("");
		await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
		expect(window.location.search).toBe("");
	});

	it("says so for a link to an unknown table, without a pointless Retry or another table", async () => {
		navigation.params = new URLSearchParams("table=nope.bad");
		vi.mocked(catalogApi.table).mockRejectedValue(new ApiError(404, "unknown table"));
		view(<CatalogView />);
		expect((await screen.findByRole("alert")).textContent).toContain(
			"nope.bad is not in the catalog",
		);
		expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
		expect(catalogApi.table).toHaveBeenCalledExactlyOnceWith("nope.bad");
		expect(await screen.findByRole("button", { name: tableFixture.id })).toBeTruthy();
	});

	it("files a waiting search under the list entry when a row is opened", async () => {
		const replaceState = vi.spyOn(window.history, "replaceState");
		view(<CatalogView />);
		const row = await screen.findByRole("button", { name: tableFixture.id });
		fireEvent.change(screen.getByLabelText("Search the catalog"), {
			target: { value: "ledger" },
		});
		fireEvent.click(row);
		expect(replaceState).toHaveBeenLastCalledWith(null, "", "/catalog?q=ledger");
		expect(navigation.push).toHaveBeenLastCalledWith(
			`/catalog?q=ledger&table=${encodeURIComponent(tableFixture.id)}`,
			{ scroll: false },
		);
		// The cancelled timer must not fire afterwards and replace the entry again.
		replaceState.mockClear();
		await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
		expect(replaceState).not.toHaveBeenCalled();
		replaceState.mockRestore();
	});

	it("gives the focus to the row of the table that Back returns to", async () => {
		vi.mocked(catalogApi.table).mockImplementation(async (id) => ({ ...tableFixture, id }));
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		fireEvent.click(screen.getByRole("button", { name: view2.id }));
		await waitFor(() => expect(document.activeElement?.textContent).toBe(view2.id));
		expect(document.activeElement?.tagName).toBe("SPAN");
		act(() => navigation.back());
		await screen.findByRole("heading", { name: named(tableFixture.id) });
		expect(document.activeElement).toBe(screen.getByRole("button", { name: tableFixture.id }));
	});

	it("writes search text to the URL after a pause and follows back/forward", async () => {
		view(<CatalogView />);
		const box = (await screen.findByLabelText("Search the catalog")) as HTMLInputElement;
		fireEvent.change(box, { target: { value: "ledger " } });
		expect(navigation.params.get("q")).toBeNull();
		await waitFor(() => expect(navigation.params.get("q")).toBe("ledger"));
		expect(box.value).toBe("ledger ");
		act(() => {
			navigation.params = new URLSearchParams("q=incident");
			for (const listener of navigation.listeners) listener();
		});
		expect(box.value).toBe("incident");
	});

	it("says when filter options are incomplete or unavailable", async () => {
		vi.mocked(catalogApi.inventory).mockResolvedValue({
			items: [tableFixture],
			coverage: "partial",
			source: "metadata_service",
		});
		navigation.params = new URLSearchParams("kind=table");
		const first = view(<CatalogView />);
		expect(
			await screen.findByText(
				"Namespace, database and kind options list the available results only.",
			),
		).toBeTruthy();
		first.unmount();
		vi.mocked(catalogApi.inventory).mockRejectedValue(new Error("unreachable"));
		view(<CatalogView />);
		expect(
			await screen.findByText(/Namespace, database and kind options are unavailable/),
		).toBeTruthy();
	});
});

describe("focus after choosing a dataset", () => {
	it("moves focus to the name of the loaded table after a selection", async () => {
		view(<CatalogView />);
		const choice = await screen.findByRole("button", { name: tableFixture.id });
		choice.focus();
		fireEvent.click(choice);
		const heading = await screen.findByRole("heading", { name: named(tableFixture.id) });
		await waitFor(() => expect(heading.contains(document.activeElement)).toBe(true));
		expect(screen.getByRole("tabpanel", { name: tableFixture.id })).toBeTruthy();
	});

	it("leaves focus alone when a deep link or reload opens the dataset", async () => {
		navigation.params = new URLSearchParams({ table: tableFixture.id });
		view(<CatalogView />);
		await screen.findByText("Incident records");
		expect(document.activeElement).toBe(document.body);
	});

	it("moves focus to the error when the chosen dataset cannot load", async () => {
		vi.mocked(catalogApi.table).mockRejectedValue(new ApiError(503, "metadata offline"));
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain(`Unable to load ${tableFixture.id}`);
		// The name of the table, with its error right after it.
		await waitFor(() => expect(document.activeElement?.textContent).toBe(tableFixture.id));
	});

	it("moves focus to the next dataset opened from the lineage relationships", async () => {
		const upstream = { ...tableFixture, id: "proactive_bronze.incident_raw" };
		vi.mocked(catalogApi.lineage).mockResolvedValue({
			source: "morax_preview",
			status: "available",
			root: tableFixture.id,
			nodes: [
				{
					id: tableFixture.id,
					kind: "table",
					label: "incident",
					namespace: null,
					tier: null,
					depth: 0,
				},
				{
					id: upstream.id,
					kind: "table",
					label: "incident_raw",
					namespace: null,
					tier: null,
					depth: -1,
				},
			],
			edges: [{ source: upstream.id, target: tableFixture.id, via: null }],
			note: "Preview",
		});
		vi.mocked(catalogApi.table).mockImplementation(async (id) =>
			id === upstream.id ? upstream : tableFixture,
		);
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		await screen.findByRole("heading", { name: named(tableFixture.id) });
		fireEvent.click(screen.getByRole("tab", { name: "Lineage" }));
		fireEvent.click(await screen.findByRole("button", { name: upstream.id }));
		const next = await screen.findByRole("heading", { name: named(upstream.id) });
		await waitFor(() => expect(next.contains(document.activeElement)).toBe(true));
	});
});

it("says 'no access' on a 403 and offers no retry", async () => {
	vi.mocked(catalogApi.inventory).mockRejectedValue(new ApiError(403, "forbidden"));
	view(<CatalogView />);
	expect(
		await screen.findByText(/Your current permissions do not allow access to the catalog/),
	).toBeTruthy();
	expect(screen.queryByText("Retry")).toBeNull();
});
it("says that the catalog is complete, or warns above the list that it is partial", async () => {
	view(<CatalogView />);
	expect(
		await screen.findByText(/Durin \(metadata service\) · complete for this source snapshot/),
	).toBeTruthy();
	expect(screen.getByText("1 of 1")).toBeTruthy();
	cleanup();

	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "partial",
		source: "metadata_service",
	});
	view(<CatalogView />);
	const partial = await screen.findByText(/Partial catalog\./);
	expect(screen.getByText("1 available")).toBeTruthy();
	const table = screen.getByRole("table", { name: "Catalog tables" });
	expect(partial.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("filters by database in the address, without sending it to the API", async () => {
	const other = { ...tableFixture, id: "a_gold.ledger", database: "a_gold", tier: "gold" };
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture, other],
		coverage: "complete",
		source: "metadata_service",
	});
	navigation.params = new URLSearchParams("database=a_gold");
	view(<CatalogView />);
	expect(await screen.findByRole("button", { name: other.id })).toBeTruthy();
	expect(screen.queryByRole("button", { name: tableFixture.id })).toBeNull();
	expect(screen.getByText("1 of 2")).toBeTruthy();
	expect(catalogApi.inventory).not.toHaveBeenCalledWith(
		expect.objectContaining({ database: expect.anything() }),
	);
	fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
	expect(await screen.findByRole("button", { name: tableFixture.id })).toBeTruthy();
});

it("counts the whole catalog in the filters, and only when it is complete", async () => {
	view(<CatalogView />);
	await screen.findByRole("button", { name: tableFixture.id });
	expect(screen.getByRole("button", { name: "All tiers" }).title).toBe("1 in the whole catalog");
	expect(screen.getByRole("button", { name: "gold" }).title).toBe("0 in the whole catalog");
	cleanup();
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "partial",
		source: "metadata_service",
	});
	view(<CatalogView />);
	await screen.findByRole("button", { name: tableFixture.id });
	expect(screen.getByRole("button", { name: "All tiers" }).title).toBe("");
});

describe("list layout, sorting and tabs in the URL", () => {
	const other = { ...tableFixture, id: "a_gold.ledger", column_count: 99, rows: null };
	const rowIds = () =>
		[...document.querySelectorAll<HTMLElement>("[data-dataset]")].map(
			(node) => node.dataset.dataset,
		);
	beforeEach(() => {
		vi.mocked(catalogApi.inventory).mockResolvedValue({
			items: [{ ...tableFixture, column_count: 3, rows: null }, other],
			coverage: "complete",
			source: "metadata_service",
		});
	});

	it("shows the first table listed beside the list, without naming it in the address or taking focus", async () => {
		vi.mocked(catalogApi.table).mockImplementation(async (id) => ({ ...tableFixture, id }));
		view(<CatalogView />);
		const heading = await screen.findByRole("heading", { name: named(tableFixture.id) });
		await screen.findByText("Incident records");
		expect(window.location.search).toBe("");
		expect(heading.contains(document.activeElement)).toBe(false);
		// It stays while the list changes, and opening a tab names both.
		vi.mocked(catalogApi.inventory).mockResolvedValue({
			items: [other],
			coverage: "complete",
			source: "metadata_service",
		});
		fireEvent.click(screen.getByRole("button", { name: "gold" }));
		await screen.findByText("1 of 2");
		fireEvent.click(screen.getByRole("tab", { name: "Drift" }));
		expect(navigation.params.toString()).toBe(
			`tier=gold&table=${encodeURIComponent(tableFixture.id)}&tab=drift`,
		);
	});

	it("sorts by a header, keeps the order in the address and clears it on the third click", async () => {
		view(<CatalogView />);
		expect(await screen.findByRole("button", { name: other.id })).toBeTruthy();
		const header = screen.getByRole("button", { name: "Table" });
		fireEvent.click(header);
		expect(navigation.params.get("sort")).toBe("id");
		expect(rowIds()).toEqual([other.id, tableFixture.id]);
		fireEvent.click(header);
		expect(rowIds()).toEqual([tableFixture.id, other.id]);
		expect(header.closest("th")?.getAttribute("aria-sort")).toBe("descending");
		fireEvent.click(header);
		expect(navigation.params.get("sort")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "More filters" }));
		fireEvent.change(screen.getByLabelText("Sort by"), { target: { value: "-columns" } });
		expect(rowIds()).toEqual([other.id, tableFixture.id]);
	});

	it("keeps the open tab in the address, without a history entry, and keeps keyboard focus", async () => {
		navigation.params = new URLSearchParams({ table: tableFixture.id, tab: "columns" });
		view(<CatalogView />);
		const columns = await screen.findByRole("tab", { name: "Columns" });
		expect(columns.getAttribute("aria-selected")).toBe("true");
		columns.focus();
		fireEvent.keyDown(columns, { key: "ArrowRight" });
		const lineage = screen.getByRole("tab", { name: "Lineage" });
		fireEvent.click(lineage);
		expect(navigation.params.get("tab")).toBe("lineage");
		expect(lineage.getAttribute("aria-selected")).toBe("true");
		expect(document.activeElement).toBe(lineage);
		fireEvent.click(screen.getByRole("tab", { name: "Overview" }));
		expect(navigation.params.get("tab")).toBeNull();
		expect(navigation.push).not.toHaveBeenCalled();
	});

	it("marks the old rows as updating and never counts them as the new result", async () => {
		view(<CatalogView />);
		await screen.findByText("2 of 2");
		vi.mocked(catalogApi.inventory).mockReturnValue(new Promise(() => {}));
		fireEvent.click(screen.getByRole("button", { name: "gold" }));
		expect(await screen.findByText("Updating…")).toBeTruthy();
		expect(screen.queryByText("2 of 2")).toBeNull();
		expect(document.querySelector("[aria-busy=true]")).toBeTruthy();
	});
});

it("offers Retry when a dataset fails to load, and links its job and definition when it loads", async () => {
	vi.mocked(catalogApi.table)
		.mockRejectedValueOnce(new ApiError(503, "metadata offline"))
		.mockResolvedValue({
			...tableFixture,
			producer: "ops.load",
			source_path: "resources/ops/resource.yaml",
		});
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} />);
	fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
	expect((await screen.findByRole("link", { name: "Producer job" })).getAttribute("href")).toBe(
		"/jobs/ops.load",
	);
	expect(screen.getByRole("link", { name: "Table definition" }).getAttribute("href")).toBe(
		`/tables/${encodeURIComponent(tableFixture.id)}`,
	);
});
