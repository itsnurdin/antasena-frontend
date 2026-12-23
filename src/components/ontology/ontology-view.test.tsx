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
	expect(await screen.findByRole("heading", { name: "Incident" })).toBeTruthy();
	expect(screen.getByRole("heading", { name: "How they connect" })).toBeTruthy();
	expect(screen.getByText("one incident per code")).toBeTruthy();
	expect(
		within(screen.getByRole("list", { name: "Key columns" })).getByText("incident_code"),
	).toBeTruthy();
	expect(screen.getByText("fact · one current incident")).toBeTruthy();
	// The other end of a relationship, with how many and on what, from the declaration.
	expect(screen.getByRole("link", { name: "Site" }).getAttribute("href")).toContain(
		"entity=facility.Site",
	);
	expect(
		screen.getByText("many Incident to one Site · matched on site_code = site_code"),
	).toBeTruthy();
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
	expect(await screen.findByRole("heading", { name: "Site" })).toBeTruthy();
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
	expect((await screen.findAllByText("Unresolved")).length).toBeGreaterThan(0);
	expect(screen.getByText("Missing join column")).toBeTruthy();
	// Listed with its problem, but neither drawn nor stated as a connection.
	expect(screen.queryByLabelText("Entity relationship graph")).toBeNull();
	const card = screen.getByRole("region", { name: "Incident" });
	expect(within(card).getByText("(at site)")).toBeTruthy();
	expect(within(card).getByText("Unresolved")).toBeTruthy();
	expect(within(card).queryByText(/no .*connections/)).toBeNull();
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
	expect(await screen.findByRole("heading", { name: "PueWeekly" })).toBeTruthy();
	// One entity: no diagram of a single box, no choice of one domain, no empty panels.
	expect(screen.queryByLabelText("Entity relationship graph")).toBeNull();
	expect(screen.queryByLabelText("Domain")).toBeNull();
	expect(screen.queryByText(/Data products|Also found in|Connects to/)).toBeNull();
	expect(
		await screen.findByText(
			/^Nobody has declared a description, a kind, connections to other entities or glossary terms for this entity yet\./,
		),
	).toBeTruthy();
	expect(screen.getByText("Draft metadata · awaiting domain-owner approval")).toBeTruthy();
	expect(
		within(screen.getByRole("list", { name: "Key columns" }))
			.getAllByRole("listitem")
			.map((item) => item.textContent),
	).toEqual(["building", "level", "week_start", "week_end"]);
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
	expect(screen.getByRole("heading", { name: "Incident" })).toBeTruthy();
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
	expect(screen.queryByText(/glossary terms for this entity/)).toBeNull();
	fireEvent.click(within(panel).getByRole("button", { name: "Retry glossary" }));
	expect(await screen.findByText(/^Nobody has declared .*glossary terms for/)).toBeTruthy();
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
	await screen.findByText(/^Nobody has declared .*glossary terms for/);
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

it("lists the entities of a domain that has several and marks the open one", async () => {
	const data = structuredClone(ontologyFixture);
	data.entities.push({
		...data.entities[0],
		id: "proactive.Report",
		name: "Report",
		state: "unresolved",
		// What the server sends for an entity it could not validate.
		canonical_table: null,
		key: [],
		grain: null,
		representations: [],
	});
	vi.mocked(metadataApi.ontology).mockResolvedValue(data);
	navigation.params = new URLSearchParams("domain=proactive&entity=proactive.Report");
	view();
	const list = await screen.findByRole("navigation", { name: "Entities" });
	expect(within(list).getAllByRole("link")).toHaveLength(2);
	expect(
		within(list).getByRole("link", { name: "Report, unresolved" }).getAttribute("aria-current"),
	).toBe("true");
	// Withheld is not the same as undeclared.
	expect(screen.getAllByText("Could not be resolved")).toHaveLength(3);
	expect(screen.queryByText(/Not declared|Nobody has declared/)).toBeNull();
	const card = screen.getByRole("region", { name: "Report" });
	expect(within(card).queryByRole("link", { name: "proactive_silver.incident" })).toBeNull();
});
