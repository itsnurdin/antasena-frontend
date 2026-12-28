import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { NAV_GROUPS } from "@/components/layout/nav-config";
import { specsApi } from "@/lib/api";
import type { PrivacyEntry } from "@/lib/spec-types";
import { PrivacyView } from "./privacy-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	specsApi: { privacy: vi.fn() },
}));

function show(node: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("lists the governance pages and says which are examples only", () => {
	const data = Object.fromEntries(
		NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.href, item.data]),
	);
	expect(data["/tables"]).toBe("mixed");
	expect(data["/contracts"]).toBe("mixed");
	expect(data["/contracts/new"]).toBe("sample");
	expect(data["/quality"]).toBe("mixed");
	expect(data["/privacy"]).toBe("mixed");
	// Morax declares no stream spec, so these can only be examples.
	expect(data["/streams"]).toBe("sample");
	expect(data["/streams/new"]).toBe("sample");
});

it("groups PII declarations by classification and hides examples by default", async () => {
	const entry: PrivacyEntry = {
		id: "odoo_bronze.crm_lead_fetch",
		kind: "table",
		namespace: "business",
		tier: "bronze",
		owner: "",
		classification: "bronze_cleartext",
		rationale: "Raw JSON may hold PII.",
		pii_columns: ["raw_payload"],
		reader_role: "odoo_pii_reader",
		ttl_rule: "fetched_at + INTERVAL 400 DAY",
		labeled_columns: [],
		example: false,
		source_path: "resources/x.yaml",
	};
	vi.mocked(specsApi.privacy).mockResolvedValue({
		entries: [
			entry,
			{ ...entry, id: "a.none", classification: "none", pii_columns: [], reader_role: null },
			{ ...entry, id: "example_silver.x", classification: "tokenized", example: true },
		],
		note: "Declared posture.",
	});
	show(<PrivacyView />);
	expect(await screen.findByText("odoo_bronze.crm_lead_fetch")).toBeTruthy();
	expect(screen.queryByText("example_silver.x")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Filter" }));
	const choice = screen.getByLabelText("Filter classification");
	expect([...choice.querySelectorAll("option")].map((option) => option.textContent)).toEqual([
		"All classifications (2)",
		"bronze_cleartext (1)",
		"none (1)",
	]);
	fireEvent.change(choice, { target: { value: "bronze_cleartext" } });
	expect(screen.queryByText("a.none")).toBeNull();
	expect(screen.getByText("odoo_pii_reader")).toBeTruthy();
	fireEvent.change(choice, { target: { value: "none" } });
	expect(screen.getByText("a.none")).toBeTruthy();
});
