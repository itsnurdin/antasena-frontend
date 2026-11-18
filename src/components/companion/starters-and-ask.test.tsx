import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { assistantApi } from "@/lib/assistant-api";
import type { Session } from "@/lib/operations-api";
import { requestAsk } from "./ask-request";
import { LilNurdinCompanion } from "./lil-nurdin";

vi.mock("next/navigation", () => ({
	usePathname: () => "/catalog",
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { capabilities: vi.fn(), ask: vi.fn(), datasets: vi.fn() },
}));

const dataset = "facility_silver.federated_pue_weekly";
const session: Session = {
	person_id: "fixture-person",
	display_name: "Fixture",
	email: "fixture@example.test",
	permissions: [],
	namespaces: ["fixture"],
	auth_mode: "oidc",
	access_expires_at: null,
	workflows_enabled: false,
};
const configuration = {
	name: "Lil Nurdin",
	state: "ready" as const,
	provider: "openai",
	model: "fixture-model",
	execution: "disabled" as const,
	message: "Questions only",
	clickhouse_context: true,
};

function view(auth: Session["auth_mode"] = "oidc") {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } },
	});
	client.setQueryData(["session"], { ...session, auth_mode: auth });
	return render(
		<QueryClientProvider client={client}>
			<LilNurdinCompanion />
		</QueryClientProvider>,
	);
}
beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
	vi.mocked(assistantApi.capabilities).mockResolvedValue(configuration);
	vi.mocked(assistantApi.datasets).mockResolvedValue({
		datasets: [{ id: dataset, namespace: "operations" }],
		truncated: false,
	} as never);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

async function openChat() {
	fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
	fireEvent.click(await screen.findByRole("button", { name: "AI chat" }));
	await waitFor(() =>
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			false,
		),
	);
}

it("offers starter questions that only fill the box and never send", async () => {
	view();
	await openChat();
	const group = screen.getByRole("group", { name: "Try asking" });
	expect(group).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "How is lineage built?" }));
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe(
		"How is lineage built?",
	);
	expect(assistantApi.ask).not.toHaveBeenCalled();
	expect(screen.queryByRole("group", { name: "Try asking" })).toBeNull(); // gone once typing
});

it("requestAsk opens the chat with the table chosen, sends nothing, and reports it was handled", async () => {
	view();
	let handled = false;
	act(() => {
		handled = requestAsk(dataset);
	});
	expect(handled).toBe(true);
	await screen.findByRole("option", { name: dataset });
	expect((screen.getByLabelText("ClickHouse dataset") as HTMLSelectElement).value).toBe(dataset);
	expect(screen.getByText(/This question will include metadata of/)).toBeTruthy();
	expect(assistantApi.ask).not.toHaveBeenCalled();
	// table-specific starters appear
	expect(screen.getByRole("button", { name: "What columns does this table have?" })).toBeTruthy();
});

it("requestAsk reports not handled when there is no usable session or the pet is hidden", async () => {
	view("disabled");
	await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
	let handled = true;
	act(() => {
		handled = requestAsk(dataset);
	});
	expect(handled).toBe(false);
	expect(screen.queryByRole("dialog", { name: "Lil Nurdin" })).toBeNull();
});

it("says why when the table asked about cannot be shared, instead of leaving Send disabled", async () => {
	view();
	act(() => {
		requestAsk("facility_silver.not_in_the_list");
	});
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(screen.getByRole("alert").textContent).toMatch(/not available for sharing/);
	expect(assistantApi.ask).not.toHaveBeenCalled();
});
