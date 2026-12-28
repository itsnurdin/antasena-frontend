import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, specsApi } from "@/lib/api";
import type { PrivacyEntry } from "@/lib/spec-types";
import { ttlText } from "./pii-policy";
import { PrivacyView } from "./privacy-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	specsApi: { privacy: vi.fn() },
}));

const entry: PrivacyEntry = {
	id: "sdp_silver.contact",
	kind: "table",
	namespace: "operations",
	tier: "silver",
	owner: "",
	classification: "tokenized",
	rationale: "Names of requesters.",
	pii_columns: ["contact_text"],
	reader_role: null,
	ttl_rule: "event_ts + INTERVAL 400 DAY",
	labeled_columns: [{ name: "contact_text", labels: ["pii:tokenized"] }],
	example: false,
	source_path: "resources/x.yaml",
};
const cleartext: PrivacyEntry = {
	...entry,
	id: "sdp_bronze.request",
	classification: "bronze_cleartext",
	pii_columns: ["email_cc"],
	reader_role: "sdp_pii_reader",
};

function show(entries: PrivacyEntry[], address = "/privacy") {
	window.history.replaceState(null, "", address);
	vi.mocked(specsApi.privacy).mockResolvedValue({ entries, note: "Declared, not a scan." });
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(["session"], { namespaces: ["operations", "business"] });
	return render(
		<QueryClientProvider client={client}>
			<PrivacyView />
		</QueryClientProvider>,
	);
}
/** The row that names this table. */
const row = async (id: string) =>
	(await screen.findByRole("link", { name: id })).closest("tr") as HTMLElement;
const cells = (node: HTMLElement) =>
	[...node.querySelectorAll("td")].slice(1).map((cell) => cell.textContent);

beforeEach(() => localStorage.clear());
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("never shows a cleartext column as tokenized or offers to reveal it", async () => {
	show([cleartext]);
	expect(cells(await row(cleartext.id))).toEqual([
		"CLEARTEXT",
		"Not masked",
		"400 days",
		"through role sdp_pii_reader",
	]);
	fireEvent.click(screen.getByRole("tab", { name: /Reveal values/ }));
	expect(screen.queryByText(/email_cc/)).toBeNull();
});

it("shows no token for a real column and states what is not declared", async () => {
	show([{ ...entry, ttl_rule: null }]);
	expect(cells(await row(entry.id))).toEqual([
		"TOKENIZE",
		"Not connected",
		"Not declared",
		"Request reveal",
	]);
	expect(document.body.textContent).not.toContain("⟦");
	expect(screen.getByRole("note").textContent).toBe("Declared, not a scan.");
});

it("lists a resource that declares PII but names no column", async () => {
	show([{ ...cleartext, pii_columns: [] }]);
	expect((await row(cleartext.id)).textContent).toContain("no PII column named");
	expect(document.querySelector(".cn")?.textContent).toBe("0 sensitive columns");
});

it("ignores a classification in the address that nothing declares", async () => {
	show([entry], "/privacy?classification=bronze_cleartext");
	expect(await row(entry.id)).toBeTruthy();
	expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
});

it("counts the resources it leaves out and finds them by search", async () => {
	const quiet = { ...entry, pii_columns: [], labeled_columns: [] };
	show([
		entry,
		{ ...quiet, id: "a.none", classification: "none" },
		{ ...quiet, id: "a.silent", classification: null },
	]);
	expect(
		await screen.findByText(/1 resources declared as "none" and 1 without a declaration/),
	).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	fireEvent.change(screen.getByLabelText("Search resources"), { target: { value: "a.s" } });
	expect(cells(await row("a.silent"))[0]).toBe("Not declared");
	expect(screen.queryByRole("link", { name: entry.id })).toBeNull();
});

it("offers a reveal only in the namespace in use, and only as a disabled example", async () => {
	show([entry, { ...entry, id: "crm_silver.lead", namespace: "business" }]);
	expect(within(await row("crm_silver.lead")).getByText("other namespace")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: /^Request reveal/ }));
	expect(window.location.search).toBe("?tab=reveal");
	expect(document.activeElement).toBe(screen.getByRole("tab", { name: /Reveal values/ }));
	const column = screen.getByLabelText("Table and column") as HTMLSelectElement;
	expect([...column.options].map((option) => option.text)).toEqual([
		"sdp_silver.contact.contact_text",
	]);
	expect(screen.getByText("Sample")).toBeTruthy();
	const send = screen.getByRole("button", { name: "Submit reveal request" });
	expect((send as HTMLButtonElement).disabled).toBe(true);
});

it("reports a failed read as an error, never as a platform without PII", async () => {
	show([]);
	cleanup();
	vi.mocked(specsApi.privacy).mockRejectedValue(new ApiError(503, "down"));
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	render(
		<QueryClientProvider client={client}>
			<PrivacyView />
		</QueryClientProvider>,
	);
	expect((await screen.findByRole("alert")).textContent).toContain(
		"Unable to load PII declarations",
	);
	expect(document.querySelector(".cn")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: /Reveal values/ }));
	expect(screen.getByText("(the declared columns are not loaded)")).toBeTruthy();
});

it("shortens a retention rule without hiding that it says more", () => {
	expect(ttlText("ts + INTERVAL 1825 DAY")).toBe("1,825 days");
	expect(ttlText("ts + INTERVAL 1 YEAR")).toBe("1 year");
	expect(ttlText("ts + INTERVAL 5 YEAR (a periodic job)")).toBe("5 years, see the full rule");
	expect(ttlText("kept for ever")).toBe("kept for ever");
	expect(ttlText(null)).toBe("Not declared");
});

it("hides the declarations when a refresh fails, instead of showing old ones as current", async () => {
	window.history.replaceState(null, "", "/privacy");
	vi.mocked(specsApi.privacy).mockResolvedValue({ entries: [entry], note: "" });
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(["session"], { namespaces: ["operations"] });
	render(
		<QueryClientProvider client={client}>
			<PrivacyView />
		</QueryClientProvider>,
	);
	await row(entry.id);
	vi.mocked(specsApi.privacy).mockRejectedValue(new ApiError(403, "withdrawn"));
	await client.invalidateQueries({ queryKey: ["privacy"] });
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.queryByRole("link", { name: entry.id })).toBeNull();
	expect(screen.queryByText("sensitive column")).toBeNull();
});
