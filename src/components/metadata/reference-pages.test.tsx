import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, metadataApi } from "@/lib/api";
import { ontologyFixture } from "@/test/metadata-fixtures";
import { GlossaryView } from "./glossary-view";
import { ProductsView } from "./products-view";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	metadataApi: { ontology: vi.fn(), glossary: vi.fn() },
}));
function view(ui: React.ReactNode) {
	const c = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={c}>{ui}</QueryClientProvider>);
}
beforeEach(() => {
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
				related: [],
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
	expect(screen.getByRole("link", { name: /^Incident$/ }).getAttribute("href")).toBe(
		"/ontology?domain=proactive&entity=proactive.Incident",
	);
	expect(
		screen.getByRole("link", { name: "proactive_silver.incident" }).getAttribute("href"),
	).toContain("/catalog?table=");
	fireEvent.change(screen.getByLabelText("Search glossary"), { target: { value: "Outage" } });
	expect(screen.getByText("Incident", { selector: "b" })).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Search glossary"), { target: { value: "unknown" } });
	expect(screen.getByText(/No business terms match/)).toBeTruthy();
});
it("shows domain ownership and product assets without manufactured metrics", async () => {
	view(<ProductsView />);
	expect(await screen.findByText("Incident analytics")).toBeTruthy();
	expect(screen.getByRole("link", { name: "proactive_gold.detail_incident" })).toBeTruthy();
	expect(screen.getByText("External consumers: none declared")).toBeTruthy();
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
	expect(await screen.findByText("No domains declared")).toBeTruthy();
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
