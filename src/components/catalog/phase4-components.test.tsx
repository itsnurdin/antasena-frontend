import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { catalogApi, metadataApi } from "@/lib/api";
import type { OntologyResponse } from "@/lib/metadata-types";
import fixture from "../../../e2e/fixtures/ontology.json";
import tables from "../../../e2e/fixtures/tables.json";
import { ProductsView } from "../metadata/products-view";
import { EntityGraph } from "../ontology/entity-graph";
import { CatalogView } from "./catalog-view";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: navigation.replace }),
	useSearchParams: () => navigation.params,
}));
vi.mock("./table-detail", () => ({
	TableDetail: ({ id, tab }: { id: string; tab: string }) => (
		<output>
			{id} tab={tab}
		</output>
	),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	metadataApi: { ontology: vi.fn() },
}));
const data = fixture as unknown as OntologyResponse;
function view(ui: ReactNode) {
	return render(
		<QueryClientProvider
			client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
		>
			{ui}
		</QueryClientProvider>,
	);
}
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	navigation.params = new URLSearchParams();
});

it("preserves table and tab URL state without inventing detail props", async () => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: tables as Awaited<ReturnType<typeof catalogApi.inventory>>["items"],
		coverage: "complete",
		source: "metadata_service",
	});
	navigation.params = new URLSearchParams({ table: tables[0].id, tab: "ontology" });
	view(<CatalogView />);
	expect(await screen.findByText(`${tables[0].id} tab=ontology`)).toBeTruthy();
	expect(await screen.findByRole("table", { name: "Catalog tables" })).toBeTruthy();
});
it("ontology graph allows keyboard-native entity selection from supplied facts", () => {
	const onSelect = vi.fn();
	view(
		<EntityGraph
			domain={data.entities[0].domain}
			entities={data.entities}
			relationships={data.relationships}
			onSelect={onSelect}
		/>,
	);
	const entity = data.entities[0];
	fireEvent.click(screen.getByRole("button", { name: `Select entity ${entity.name}` }));
	expect(onSelect).toHaveBeenCalledWith(entity.id);
});
it("empty graph does not infer entities", () => {
	view(<EntityGraph domain="facility" entities={[]} relationships={[]} onSelect={vi.fn()} />);
	expect(screen.getByText(/No entity mappings/)).toBeTruthy();
});
it("products label fixture metadata as a draft preview", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue(data);
	view(<ProductsView />);
	expect(await screen.findByText(/Draft, not approved yet/)).toBeTruthy();
	expect(screen.getByText(/Development preview/)).toBeTruthy();
	for (const product of data.products)
		expect(screen.getByRole("heading", { name: product.name }).closest("article")?.id).toBe(
			`product-${product.id}`,
		);
});
it("products fail visibly instead of substituting source metadata", async () => {
	vi.mocked(metadataApi.ontology).mockRejectedValue(new Error("unavailable"));
	view(<ProductsView />);
	expect(await screen.findByText("Domains and products unavailable")).toBeTruthy();
	expect(screen.queryByText(data.products[0]?.name ?? "no product")).toBeNull();
});
