import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, metadataApi } from "@/lib/api";
import { ontologyFixture } from "@/test/metadata-fixtures";
import { GlossaryView } from "./glossary-view";
import { ProductsView } from "./products-view";

const navigation = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
	useSearchParams: () => navigation.params,
	usePathname: () => "/glossary",
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	metadataApi: { ontology: vi.fn(), glossary: vi.fn() },
	catalogApi: { inventory: vi.fn() },
}));
function view(ui: React.ReactNode, namespaces?: string[]) {
	const c = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	if (namespaces) c.setQueryData(["session"], { namespaces });
	return render(<QueryClientProvider client={c}>{ui}</QueryClientProvider>);
}
beforeEach(() => {
	navigation.params = new URLSearchParams();
	vi.mocked(metadataApi.ontology).mockResolvedValue(ontologyFixture);
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		status: "available",
		source: "Durin compiler",
		message: null,
		diagnostics: [],
		terms: [
			{
				id: "business.incident",
				name: "Incident",
				definition: "A declared operational event",
				domain: "proactive",
				owner: "operations-team",
				entity: "Incident",
				entity_id: "proactive.Incident",
				unit: null,
				formula: null,
				synonyms: ["Outage"],
				related: ["business.outage_minutes"],
				tables: ["proactive_silver.incident"],
			},
		],
	});
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
it("shows real term definitions and links their referenced datasets", async () => {
	view(<GlossaryView />);
	expect(await screen.findByText("A declared operational event")).toBeTruthy();
	const record = within(screen.getByRole("region", { name: "Incident" }));
	expect(record.getByRole("link", { name: /^Incident$/ }).getAttribute("href")).toBe(
		"/ontology?domain=proactive&entity=proactive.Incident",
	);
	expect(
		screen.getByRole("link", { name: "proactive_silver.incident" }).getAttribute("href"),
	).toContain("/catalog?table=");
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	fireEvent.change(screen.getByLabelText("Search glossary"), { target: { value: "Outage" } });
	expect(screen.getByText("Incident", { selector: "b" })).toBeTruthy();
	expect(screen.getByText("1 of 1")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Search glossary"), { target: { value: "unknown" } });
	expect(screen.getByText(/No business terms match/)).toBeTruthy();
});
it("shows domain ownership and product assets without manufactured metrics", async () => {
	view(<ProductsView />);
	expect(await screen.findByText("Incident analytics")).toBeTruthy();
	expect(screen.getByRole("link", { name: "proactive_gold.detail_incident" })).toBeTruthy();
	expect(screen.getByText("External consumers: none declared")).toBeTruthy();
	expect(screen.getByText(/^External consumers \(Metabase, Alertmanager\)/)).toBeTruthy();
});
it("handles unconfigured reference metadata", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		status: "not_configured",
		message: "Not configured",
		domains: [],
		entities: [],
		relationships: [],
		products: [],
	});
	view(<ProductsView />);
	expect(await screen.findByText("No domains in this response")).toBeTruthy();
	expect(screen.queryByText("No domains declared")).toBeNull();
	// The note is about the cards, so it goes with them.
	expect(screen.queryByText(/^External consumers \(Metabase, Alertmanager\)/)).toBeNull();
});
it("handles a glossary API failure", async () => {
	vi.mocked(metadataApi.glossary).mockRejectedValue(new Error("offline"));
	view(<GlossaryView />);
	expect(await screen.findByText("Glossary unavailable")).toBeTruthy();
});

it("does not present a denied glossary request as an empty search result", async () => {
	vi.mocked(metadataApi.glossary).mockRejectedValue(new ApiError(403, "forbidden"));
	view(<GlossaryView />);
	await screen.findByText("Glossary unavailable");
	expect(screen.queryByText(/No business terms match/)).toBeNull();
	expect(screen.queryByText("A declared operational event")).toBeNull();
});

it("recovers domains and products through a retry after a service outage", async () => {
	vi.mocked(metadataApi.ontology).mockRejectedValueOnce(new ApiError(503, "offline"));
	view(<ProductsView />);
	await screen.findByRole("alert");
	expect(screen.queryByText("Incident analytics")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByText("Incident analytics")).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
});

it("distinguishes a denied glossary from a transient outage", async () => {
	vi.mocked(metadataApi.glossary).mockRejectedValueOnce(new ApiError(403, "forbidden"));
	view(<GlossaryView />);
	expect(await screen.findByText(/current permissions do not allow/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});

it.each([
	["available", /No business terms are declared in the data specs yet/],
	["invalid", /No business terms are available in this response/],
] as const)("does not report a failed search for an empty %s glossary", async (status, text) => {
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		status,
		source: "Durin compiler",
		message: null,
		diagnostics: [],
		terms: [],
	});
	view(<GlossaryView />);
	expect(await screen.findByText(text)).toBeTruthy();
	expect(screen.queryByText(/No business terms match/)).toBeNull();
});

it("keeps the page title while loading and after a failure", async () => {
	vi.mocked(metadataApi.glossary).mockRejectedValue(new Error("fixture"));
	render(
		<QueryClientProvider
			client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
		>
			<GlossaryView />
		</QueryClientProvider>,
	);
	expect(screen.getByRole("heading", { level: 1, name: "Glossary" })).toBeTruthy();
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.getByRole("heading", { level: 1, name: "Glossary" })).toBeTruthy();
});

it("names a related term that is not declared, without a link", async () => {
	view(<GlossaryView />);
	const id = await screen.findByText("business.outage_minutes");
	expect(id.closest("a")).toBeNull();
	// Two values nobody declared: unit and formula.
	expect(screen.getAllByText("Not declared")).toHaveLength(2);
});

it("does not call a draft glossary approved", async () => {
	const available = await metadataApi.glossary();
	vi.mocked(metadataApi.glossary).mockResolvedValue({ ...available, review_status: "draft" });
	view(<GlossaryView />);
	expect(await screen.findByRole("tab", { name: /^Declared \(git\)/ })).toBeTruthy();
	expect(screen.getByText("Draft, not approved yet")).toBeTruthy();
	expect(screen.queryByText(/approved terms/i)).toBeNull();
});

it("marks the proposed terms as examples and sends nothing", async () => {
	const fetch = vi.spyOn(globalThis, "fetch");
	const said: string[] = [];
	const listen = (event: Event) => said.push(String((event as CustomEvent).detail));
	window.addEventListener("antasena:toast", listen);
	navigation.params = new URLSearchParams("tab=proposed&term=data_hall");
	view(<GlossaryView />);
	expect(await screen.findByRole("region", { name: "Data hall" })).toBeTruthy();
	// One for the list, one for the term and one for the form.
	expect(screen.getAllByText("Sample")).toHaveLength(3);
	// The real glossary of this test has no such terms, so the example does not link to them.
	expect(screen.queryByRole("link", { name: "site" })).toBeNull();
	fireEvent.change(screen.getByLabelText("Term"), { target: { value: "Rack" } });
	fireEvent.click(screen.getByRole("button", { name: "Send proposal" }));
	window.removeEventListener("antasena:toast", listen);
	expect(said).toEqual(["Send proposal: sample only, nothing was changed"]);
	expect(fetch).not.toHaveBeenCalled();
	fetch.mockRestore();
});

it("names the owner of a product only where it differs from its domain", async () => {
	view(<ProductsView />);
	const product = (await screen.findByRole("heading", { name: "Incident analytics" })).closest(
		"article",
	);
	// The domain names a steward and the product does not.
	expect(product?.textContent).toContain("owner operations-team · steward not declared");
	expect(product?.id).toBe("product-incident_analytics");
});

const inventory = (places: Record<string, string>) =>
	({
		items: Object.entries(places).map(([id, namespace]) => ({ id, namespace })),
	}) as unknown as Awaited<ReturnType<typeof catalogApi.inventory>>;

it("opens a linked product of another namespace, and only its domain", async () => {
	const places = inventory({
		"proactive_silver.incident": "business",
		"facility_silver.reference_site": "business",
	});
	vi.mocked(catalogApi.inventory).mockResolvedValue(places);
	window.location.hash = "#product-incident_analytics";
	try {
		view(<ProductsView />, ["operations", "business"]);
		await screen.findByRole("heading", { name: "Incident analytics" });
		// Gone once the catalog has said where its tables are.
		await waitFor(() =>
			expect(screen.queryByRole("region", { name: "Domain facility" })).toBeNull(),
		);
		expect(screen.getByRole("heading", { name: "Incident analytics" })).toBeTruthy();
	} finally {
		window.location.hash = "";
	}
});

it("does not say nothing is declared when the terms belong to another namespace", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue(
		inventory({ "proactive_silver.incident": "business" }),
	);
	view(<GlossaryView />, ["operations", "business"]);
	expect(await screen.findByText(/^No terms of this namespace/)).toBeTruthy();
	expect(screen.queryByText(/No business terms are declared/)).toBeNull();
});

it("does not call a namespace empty when the response is incomplete", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({ ...ontologyFixture, status: "partial" });
	vi.mocked(catalogApi.inventory).mockResolvedValue(
		inventory({
			"proactive_silver.incident": "business",
			"facility_silver.reference_site": "business",
		}),
	);
	view(<ProductsView />, ["operations", "business"]);
	expect(await screen.findByText(/is in this response, which is incomplete/)).toBeTruthy();
	expect(screen.queryByText(/is declared for the operations namespace/)).toBeNull();
});

it("does not say that nothing is declared when declarations could not be resolved", async () => {
	const empty = { domains: [], entities: [], relationships: [], products: [] };
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		...empty,
		status: "invalid",
		message: "Some declarations are unresolved.",
	});
	view(<ProductsView />);
	expect(await screen.findByText("No domains in this response")).toBeTruthy();
	expect(screen.queryByText("No domains declared")).toBeNull();
	cleanup();
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		products: [],
		status: "partial",
		message: "Some metadata is incomplete.",
	});
	view(<ProductsView />);
	expect((await screen.findAllByText(/No data products in this response/)).length).toBeTruthy();
	expect(screen.queryByText(/No data products declared/)).toBeNull();
});
