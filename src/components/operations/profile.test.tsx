import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { operationsApi, type Session } from "@/lib/operations-api";
import { ProfilePage } from "./profile";
import { PolicyPage } from "./roles";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/assistant-api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/assistant-api")>()),
	assistantApi: {
		feedbackSummary: vi.fn().mockResolvedValue({
			total: 0,
			up: 0,
			down: 0,
			by_reason: {},
			by_provider: {},
			window: "w",
		}),
	},
}));

vi.mock("@/lib/operations-api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/operations-api")>()),
	operationsApi: { session: vi.fn() },
}));

const session: Session = {
	person_id: "alice",
	email: "alice@example.test",
	display_name: "Alice Example",
	permissions: ["metadata:read", "jobs:read", "job:submit", "billing:admin"],
	namespaces: ["operations", "business"],
	access_expires_at: Date.UTC(2026, 10, 18, 9, 30) / 1000,
	auth_mode: "oidc",
	workflows_enabled: true,
};

function show(ui: React.ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
beforeEach(() => {
	window.history.replaceState(null, "", "/settings");
	vi.mocked(operationsApi.session).mockResolvedValue(session);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("shows who you are, how you signed in and when the access token ends", async () => {
	show(<ProfilePage />);
	expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
	expect(await screen.findByText("Alice Example")).toBeTruthy();
	expect(screen.getByText("alice@example.test")).toBeTruthy();
	expect(screen.getByText("Organizational sign-in (OIDC)")).toBeTruthy();
	expect(screen.getByText("enabled")).toBeTruthy(); // record-only workflows
	const expires = screen.getByText(/refreshed automatically/);
	expect(expires.querySelector("time")?.dateTime).toMatch(/^2026-11-18T/);
	expect(expires.textContent).toContain("18 Nov 2026");
});

it("explains each permission in words and flags one it cannot explain", async () => {
	show(<ProfilePage />);
	const table = await screen.findByRole("table", { name: "Your permissions" });
	const rows = within(table).getAllByRole("row").slice(1);
	expect(rows).toHaveLength(4);
	expect(within(table).getByText("metadata:read")).toBeTruthy();
	expect(within(table).getByText(/Read the catalog/)).toBeTruthy();
	expect(within(table).getByText("Not documented in this version of Antasena.")).toBeTruthy();
	expect(screen.getByRole("list", { name: "Your namespaces" }).textContent).toContain(
		"operations",
	);
	expect(screen.getByRole("note").textContent).toMatch(/application policy only/i);
});

it("says plainly that preferences and notifications do not exist", async () => {
	show(<ProfilePage />);
	expect(
		await screen.findByText(/stores no personal settings or notification preferences/),
	).toBeTruthy();
});

it("labels the isolated preview identity and shows no expiry for it", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({
		...session,
		auth_mode: "disabled",
		access_expires_at: null,
		permissions: [],
		namespaces: [],
	});
	show(<ProfilePage />);
	expect(await screen.findByText("Preview · no sign-in")).toBeTruthy();
	expect(screen.getByText("No expiry (preview identity)")).toBeTruthy();
	expect(screen.getByText("No permissions are granted to this identity.")).toBeTruthy();
	expect(screen.getByText("No namespaces are granted to this identity.")).toBeTruthy();
});

it("reports an unavailable policy as an error, never as an empty grant", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(503, "down"));
	show(<ProfilePage />);
	expect((await screen.findByRole("alert")).textContent).toContain("Session unavailable");
	expect(screen.queryByText("No permissions are granted to this identity.")).toBeNull();
});

it("uses the same readable view on Roles & permissions instead of a JSON dump", async () => {
	show(<PolicyPage />);
	expect(await screen.findByRole("table", { name: "Your permissions" })).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Roles & permissions" })).toBeTruthy();
	// The only code block is the example group file.
	expect(document.body.textContent).not.toMatch(/person_id|access_expires_at/);
});

it("shows the answer-rating summary only to people who hold audit:read", async () => {
	show(<ProfilePage />);
	await screen.findByText("Alice Example");
	expect(screen.queryByRole("heading", { name: "Lil Nurdin answer ratings" })).toBeNull();
	cleanup();
	vi.mocked(operationsApi.session).mockResolvedValue({
		...session,
		permissions: [...session.permissions, "audit:read"],
	});
	show(<ProfilePage />);
	expect(await screen.findByRole("heading", { name: "Lil Nurdin answer ratings" })).toBeTruthy();
});

it("claims no role or Google check that the session does not report", async () => {
	show(<ProfilePage />);
	await screen.findByText("Alice Example");
	const fact = (name: string) => screen.getByText(name).nextElementSibling?.textContent;
	expect(fact("Google domain")).toBe("Not reported by the session");
	expect(fact("Role")).toContain("Not connected");
	expect(fact("Namespace")).toBe("operations, business");
});

it("moves an example switch on screen only, and says that nothing was saved", async () => {
	const said = vi.fn();
	const listen = (event: Event) => said((event as CustomEvent<string>).detail);
	window.addEventListener("antasena:toast", listen);
	show(<ProfilePage />);
	await screen.findByText("Alice Example");
	const stored = JSON.stringify(localStorage);
	const control = screen.getByRole("button", { name: "Failed jobs" });
	expect(control.getAttribute("aria-pressed")).toBe("true");
	fireEvent.click(control);
	expect(control.getAttribute("aria-pressed")).toBe("false");
	expect(said).toHaveBeenLastCalledWith("Failed jobs: sample only, nothing was saved");
	fireEvent.click(screen.getByRole("button", { name: "Revoke Claude.ai · browser" }));
	expect(said).toHaveBeenLastCalledWith("Revoke: sample only, nothing was changed");
	expect(JSON.stringify(localStorage)).toBe(stored);
	window.removeEventListener("antasena:toast", listen);
});

it("opens the MCP tab from the address, as samples without a field for a token", async () => {
	window.history.replaceState(null, "", "/settings?tab=mcp");
	show(<ProfilePage />);
	expect(screen.getByRole("tab", { name: "Antasena MCP" }).getAttribute("aria-selected")).toBe(
		"true",
	);
	const tools = screen.getByRole("table", { name: "Planned MCP tools" });
	expect(within(tools).getAllByRole("row")).toHaveLength(12);
	expect(screen.getAllByText("Sample")).toHaveLength(3);
	expect(screen.queryByRole("textbox")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: "Profile & notifications" }));
	expect(window.location.search).toBe("");
	expect(await screen.findByText("Alice Example")).toBeTruthy();
});
