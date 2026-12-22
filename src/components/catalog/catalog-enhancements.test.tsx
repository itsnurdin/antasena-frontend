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
	const state = {
		params: new URLSearchParams(),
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
vi.mock("./lineage-graph", () => ({ LineageGraph: () => <p>Lineage diagram</p> }));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	catalogApi: { table: vi.fn(), inventory: vi.fn(), lineage: vi.fn() },
	metadataApi: { dataset: vi.fn() },
	specsApi: { contract: vi.fn() },
}));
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
	expect(tabs.map((t) => t.textContent)).toEqual([
		"Overview",
		"Columns",
		"Lineage",
		"ERD",
		"Quality",
		"Drift",
		"Governance",
		"Usage",
		"Access",
	]);
	fireEvent.click(screen.getByRole("tab", { name: "Columns" }));
	expect(screen.getByText("Business key")).toBeTruthy();
	fireEvent.keyDown(screen.getByRole("tab", { name: "Columns" }), { key: "End" });
	expect(screen.getByRole("tab", { name: "Access" }).getAttribute("aria-selected")).toBe("true");
	expect(await screen.findByText("Access not configured")).toBeTruthy();
	fireEvent.keyDown(screen.getByRole("tab", { name: "Access" }), { key: "Home" });
	expect(screen.getByRole("tab", { name: "Overview" }).getAttribute("aria-selected")).toBe(
		"true",
	);
	expect(await screen.findByRole("link", { name: "Incident" })).toHaveProperty(
		"href",
		expect.stringContaining("/ontology?domain=proactive"),
	);
});
it("shows explicit states for quality (no contract) and usage (not connected)", async () => {
	vi.mocked(specsApi.contract).mockRejectedValue(new ApiError(404, "none"));
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="quality" />);
	expect(await screen.findByText("No data contract is declared for this dataset")).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "Usage" }));
	expect(
		await screen.findByText("Query usage and popularity metrics are not connected."),
	).toBeTruthy();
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
	await screen.findByText(tableFixture.id);
	expect(screen.getByText("Complete for this source snapshot.")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "gold" }));
	fireEvent.click(screen.getByRole("button", { name: "has PII" }));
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
	expect(await screen.findByText("No table matches these filters.")).toBeTruthy();
	first.unmount();
	vi.mocked(catalogApi.inventory).mockRejectedValue(new Error("unreachable"));
	view(<CatalogView />);
	expect(await screen.findByText(/Catalog unavailable/)).toBeTruthy();
});

it("labels actual Facility dataset metadata draft and keeps its missing joins empty", async () => {
	vi.mocked(metadataApi.dataset).mockResolvedValue(facilityMetadata.dataset as DatasetMetadata);
	view(<TableDetail id={tableFixture.id} onOpen={vi.fn()} initialTab="erd" />);
	expect(await screen.findByText("Draft metadata · awaiting domain-owner approval")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Select entity PueWeekly" })).toBeTruthy();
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
		expect(screen.queryByText("No table matches these filters.")).toBeNull();
		expect(screen.queryByText("0 table(s)")).toBeNull();
		if (hasRows) expect(screen.getByText(tableFixture.id)).toBeTruthy();
	},
);

it("withdraws stale rows on a timed-out refresh and recovers without a false zero", async () => {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	render(
		<QueryClientProvider client={client}>
			<CatalogView />
		</QueryClientProvider>,
	);
	await screen.findByText(tableFixture.id);
	vi.mocked(catalogApi.inventory).mockRejectedValueOnce(new ApiError(504, "fixture timeout"));
	void client.invalidateQueries({ queryKey: ["catalog-inventory"] });
	expect(await screen.findByText(/previous results were hidden/i)).toBeTruthy();
	expect(screen.queryByText(tableFixture.id)).toBeNull();
	expect(screen.queryByText("0 table(s)")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Retry catalog" }));
	expect(await screen.findByText(tableFixture.id)).toBeTruthy();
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
		expect(screen.getByRole("button", { name: "examples" }).getAttribute("aria-pressed")).toBe(
			"false",
		);
	});

	it("offers namespace and kind options from the unfiltered inventory and writes the choice", async () => {
		view(<CatalogView />);
		const namespace = (await screen.findByLabelText("Namespace")) as HTMLSelectElement;
		await screen.findByRole("option", { name: "finance" });
		expect([...namespace.options].map((option) => option.value)).toEqual([
			"",
			"finance",
			"operations",
		]);
		fireEvent.change(namespace, { target: { value: "finance" } });
		fireEvent.change(screen.getByLabelText("Kind"), { target: { value: "view" } });
		expect(navigation.replace).toHaveBeenLastCalledWith(
			"/catalog?namespace=finance&kind=view",
			{ scroll: false },
		);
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
		// A selection is a history entry, so the browser's Back returns to the list.
		expect(navigation.push).toHaveBeenCalledTimes(1);
		fireEvent.click(screen.getByRole("button", { name: "Back to results" }));
		expect(navigation.params.toString()).toBe("namespace=operations&tier=silver");
		fireEvent.click(screen.getByRole("button", { name: tableFixture.id }));
		fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
		expect(navigation.params.toString()).toBe(`table=${encodeURIComponent(tableFixture.id)}`);
		expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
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
		navigation.replace.mockClear();
		await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
		expect(navigation.replace).not.toHaveBeenCalled();
		replaceState.mockRestore();
	});

	it("pops back to the list and returns focus to the opened row", async () => {
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		const heading = await screen.findByRole("heading", { name: tableFixture.id });
		await waitFor(() => expect(document.activeElement).toBe(heading));
		fireEvent.click(screen.getByRole("button", { name: "Back to results" }));
		expect(navigation.back).toHaveBeenCalledTimes(1);
		await waitFor(() =>
			expect(document.activeElement).toBe(
				screen.getByRole("button", { name: tableFixture.id }),
			),
		);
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
		const first = view(<CatalogView />);
		expect(
			await screen.findByText("Namespace and kind options list the available results only."),
		).toBeTruthy();
		first.unmount();
		vi.mocked(catalogApi.inventory).mockRejectedValue(new Error("unreachable"));
		view(<CatalogView />);
		expect(await screen.findByText(/Namespace and kind options are unavailable/)).toBeTruthy();
	});
});

describe("focus after choosing a dataset", () => {
	it("moves focus to the loaded dataset heading after a selection", async () => {
		view(<CatalogView />);
		const choice = await screen.findByRole("button", { name: tableFixture.id });
		choice.focus();
		fireEvent.click(choice);
		const heading = await screen.findByRole("heading", { level: 2, name: tableFixture.id });
		await waitFor(() => expect(document.activeElement).toBe(heading));
		expect(screen.getByRole("region", { name: tableFixture.id })).toBeTruthy();
	});

	it("leaves focus alone when a deep link or reload opens the dataset", async () => {
		navigation.params = new URLSearchParams({ table: tableFixture.id });
		view(<CatalogView />);
		const heading = await screen.findByRole("heading", { level: 2, name: tableFixture.id });
		await screen.findByRole("tab", { name: "Overview" });
		expect(document.activeElement).not.toBe(heading);
		expect(document.activeElement).toBe(document.body);
	});

	it("moves focus to the error when the chosen dataset cannot load", async () => {
		vi.mocked(catalogApi.table).mockRejectedValue(new ApiError(503, "metadata offline"));
		view(<CatalogView />);
		fireEvent.click(await screen.findByRole("button", { name: tableFixture.id }));
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain(`Could not load ${tableFixture.id}`);
		await waitFor(() => expect(document.activeElement).toBe(alert));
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
		await screen.findByRole("heading", { level: 2, name: tableFixture.id });
		fireEvent.click(screen.getByRole("tab", { name: "Lineage" }));
		fireEvent.click(await screen.findByRole("button", { name: upstream.id }));
		const next = await screen.findByRole("heading", { level: 2, name: upstream.id });
		await waitFor(() => expect(document.activeElement).toBe(next));
	});
});

it("says 'no access' on a 403 and offers no retry", async () => {
	vi.mocked(catalogApi.inventory).mockRejectedValue(new ApiError(403, "forbidden"));
	view(<CatalogView />);
	expect(
		await screen.findByText(/Your current permissions do not allow access to the catalog/),
	).toBeTruthy();
	expect(screen.queryByText("Retry catalog")).toBeNull();
});
it("puts the complete-coverage notice in the list footer and a partial warning above it", async () => {
	view(<CatalogView />);
	const complete = await screen.findByText("Complete for this source snapshot.");
	expect(complete.closest("footer")?.textContent).toContain("1 table(s)");
	cleanup();

	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [tableFixture],
		coverage: "partial",
		source: "metadata_service",
	});
	view(<CatalogView />);
	const partial = await screen.findByText(/Partial catalog\./);
	expect(partial.closest("footer")).toBeNull();
	const table = screen.getByRole("table", { name: "Catalog tables" });
	expect(partial.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
