import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, metadataApi } from "@/lib/api";
import type { GlossaryResponse, OntologyResponse } from "@/lib/metadata-types";
import facilityMetadata from "@/test/facility-metadata.json";
import { ontologyFixture } from "@/test/metadata-fixtures";
import { EntityGraph } from "./entity-graph";
import { OntologyView } from "./ontology-view";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: navigation.replace }),
	useSearchParams: () => navigation.params,
}));
vi.mock("@/lib/api", () => ({
	metadataApi: { ontology: vi.fn(), glossary: vi.fn() },
	ApiError: class ApiError extends Error {
		constructor(
			readonly status: number,
			message: string,
		) {
			super(message);
		}
	},
}));
function view() {
	const c = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={c}>
			<OntologyView />
		</QueryClientProvider>,
	);
}
const glossary: GlossaryResponse = {
	status: "available",
	source: "Durin fixture",
	message: null,
	diagnostics: [],
	terms: [],
};

beforeEach(() => {
	vi.mocked(metadataApi.glossary).mockResolvedValue(glossary);
	navigation.params = new URLSearchParams();
	vi.mocked(metadataApi.ontology).mockResolvedValue(structuredClone(ontologyFixture));
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
it("loads real response fields and links canonical datasets, keys and representations", async () => {
	view();
	expect(await screen.findByText("Entity relationship graph · proactive")).toBeTruthy();
	expect(screen.getByText("one incident per code")).toBeTruthy();
	expect(screen.getByRole("link", { name: "Incident" }).getAttribute("href")).toContain(
		"entity=proactive.Incident",
	);
	expect(
		screen.getAllByRole("link", { name: "proactive_silver.incident" })[0].getAttribute("href"),
	).toBe("/catalog?table=proactive_silver.incident");
	expect(screen.getByText("Incident analytics")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Domain"), { target: { value: "facility" } });
	expect(navigation.replace).toHaveBeenCalledWith("/ontology?domain=facility", { scroll: false });
	fireEvent.click(screen.getByRole("button", { name: "Select entity Site" }));
	expect(navigation.replace).toHaveBeenLastCalledWith(
		"/ontology?domain=facility&entity=facility.Site",
		{ scroll: false },
	);
});
it("honors deep links for domain and entity selection", async () => {
	navigation.params = new URLSearchParams("domain=facility&entity=facility.Site");
	view();
	expect(await screen.findByText("Site · representations")).toBeTruthy();
	expect(screen.getByRole("link", { name: "facility_silver.reference_site" })).toBeTruthy();
});
it("shows a loading state", () => {
	vi.mocked(metadataApi.ontology).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading ontology…")).toBeTruthy();
});
it("shows API errors without hiding navigation", async () => {
	vi.mocked(metadataApi.ontology).mockRejectedValue(new Error("offline"));
	view();
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("offline"),
	);
});
it("explains missing configuration without mock entities", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		status: "not_configured",
		message: "No ontology declared.",
		domains: [],
		entities: [],
		relationships: [],
		products: [],
	});
	view();
	expect(await screen.findByText("No ontology declared.")).toBeTruthy();
	expect(screen.queryByText("Incident analytics")).toBeNull();
});
it("retains unresolved declarations but excludes their edges from the graph", async () => {
	const data = structuredClone(ontologyFixture);
	data.status = "invalid";
	data.relationships[0].state = "unresolved";
	data.relationships[0].message = "Missing join column";
	data.diagnostics = [
		{ path: "resources/_ontology/proactive.yaml", message: "Missing join column" },
	];
	vi.mocked(metadataApi.ontology).mockResolvedValue(data);
	view();
	expect(await screen.findByText("Unresolved")).toBeTruthy();
	expect(screen.getByText("Missing join column")).toBeTruthy();
	const svg = screen.getByTitle(
		"Declared ontology entities and validated relationships",
	).parentElement;
	expect(within(svg as HTMLElement).queryByText("at_site")).toBeNull();
});
it("does not draw undeclared relationships", () => {
	render(
		<EntityGraph entities={ontologyFixture.entities} relationships={[]} onSelect={vi.fn()} />,
	);
	expect(screen.queryByText("at_site")).toBeNull();
	expect(screen.getAllByRole("button")).toHaveLength(2);
});

it("renders the actual draft Facility response without invented relationships", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue(
		facilityMetadata.ontology as OntologyResponse,
	);
	view();
	expect(await screen.findByRole("button", { name: "Select entity PueWeekly" })).toBeTruthy();
	expect(screen.getByText("Draft metadata · awaiting domain-owner approval")).toBeTruthy();
	expect(screen.getAllByText(/building, level, week_start, week_end/).length).toBeGreaterThan(0);
	expect(
		screen
			.getByRole("link", { name: "facility_silver.federated_pue_weekly" })
			.getAttribute("href"),
	).toContain("/catalog?table=facility_silver.federated_pue_weekly");
	expect(screen.queryByRole("table", { name: "Declared ontology relationships" })).toBeNull();
});

it("shows a configured-service failure without preview entities", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		source: "configured metadata service",
		status: "unauthorized",
		message: "Metadata service access was refused.",
		domains: [],
		entities: [],
		relationships: [],
		products: [],
	});
	view();
	expect(await screen.findByText("Metadata service access was refused.")).toBeTruthy();
	expect(screen.queryByRole("link", { name: "Incident" })).toBeNull();
});

it("labels explicit local compilation as development preview", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		source: "morax → Durin compiler (development preview)",
	});
	view();
	expect(await screen.findByText("Development preview · local Morax compilation")).toBeTruthy();
});

it("retains supplied entities with partial service metadata and an unverified approval notice", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		source: "configured metadata service",
		status: "partial",
		review_status: "unverified",
		message: "Some metadata is incomplete; unresolved semantics were withheld.",
	});
	view();
	expect(await screen.findByText("Approval status unverified")).toBeTruthy();
	expect(screen.getByRole("link", { name: "Incident" })).toBeTruthy();
});

it("does not claim no declarations when a partial service inventory is empty", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		source: "configured metadata service",
		status: "partial",
		message: "Incomplete inventory.",
		domains: [],
		entities: [],
		relationships: [],
		products: [],
	});
	view();
	expect(await screen.findByText("Incomplete inventory.")).toBeTruthy();
	expect(screen.queryByText(/No ontology domains are declared/)).toBeNull();
});

it("links only glossary terms verified against the selected ontology entity", async () => {
	const term = {
		id: "business.incident",
		name: "Operational incident",
		definition: "A declared operational event",
		entity: "Incident",
		entity_id: "proactive.Incident",
		domain: "proactive",
		owner: null,
		unit: null,
		formula: null,
		synonyms: [],
		related: [],
		tables: [],
	};
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		...glossary,
		terms: [
			term,
			{ ...term, id: "business.unresolved", name: "Unresolved label", entity_id: null },
		],
	});
	view();
	const panel = await screen.findByRole("region", { name: "Linked glossary terms" });
	const link = await within(panel).findByRole("link", { name: "Operational incident" });
	expect(link.getAttribute("href")).toBe("/glossary?term=business.incident");
	expect(within(panel).queryByText("Unresolved label")).toBeNull();
});

it("distinguishes unavailable glossary evidence from an empty verified result", async () => {
	vi.mocked(metadataApi.glossary).mockRejectedValueOnce(new Error("offline"));
	view();
	const panel = await screen.findByRole("region", { name: "Linked glossary terms" });
	expect(await within(panel).findByRole("alert")).toBeTruthy();
	fireEvent.click(within(panel).getByRole("button", { name: "Retry glossary" }));
	expect(
		await within(panel).findByText("No verified glossary terms link to this entity."),
	).toBeTruthy();
});

it.each([
	[403, "Your current permissions do not allow access to the ontology."],
	[401, "Your session has expired. Sign in again to continue."],
])("shows an access message without a retry on HTTP %i", async (status, text) => {
	vi.mocked(metadataApi.ontology).mockRejectedValue(new ApiError(status, "raw detail"));
	view();
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toContain(text);
	expect(alert.textContent).not.toContain("raw detail");
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});

it("shows a shared draft notice once", async () => {
	vi.mocked(metadataApi.ontology).mockResolvedValue({
		...ontologyFixture,
		review_status: "draft",
	});
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		...glossary,
		status: ontologyFixture.status,
		message: ontologyFixture.message,
		diagnostics: ontologyFixture.diagnostics,
		review_status: "draft",
	});
	view();
	await screen.findByText("No verified glossary terms link to this entity.");
	expect(screen.getAllByText("Draft metadata · awaiting domain-owner approval")).toHaveLength(1);
});

it("keeps a glossary notice that says something the page notice does not", async () => {
	vi.mocked(metadataApi.glossary).mockResolvedValue({
		...glossary,
		status: "partial",
		message: "Some glossary terms were withheld.",
	});
	view();
	const panel = await screen.findByRole("region", { name: "Linked glossary terms" });
	expect(await within(panel).findByText("Some glossary terms were withheld.")).toBeTruthy();
});

it("centres a lone entity in the graph", () => {
	const { container } = render(
		<EntityGraph
			entities={ontologyFixture.entities.slice(0, 1)}
			relationships={[]}
			onSelect={vi.fn()}
		/>,
	);
	expect(container.querySelector("foreignObject")?.getAttribute("x")).toBe("245");
});
