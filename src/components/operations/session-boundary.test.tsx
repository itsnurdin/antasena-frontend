import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MenuFooter } from "@/components/portal/menu-footer";
import { ApiError, catalogApi, setUnauthorizedHandler } from "@/lib/api";
import { operationsApi, type Session } from "@/lib/operations-api";
import { SessionBoundary } from "./session-boundary";

vi.mock("next/navigation", () => ({
	usePathname: () => "/jobs",
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }) }));
vi.mock("@/lib/operations-api", () => ({
	operationsApi: { session: vi.fn(), logout: vi.fn() },
}));
const host = vi.hoisted(() => ({ name: "localhost" }));
vi.mock("@/lib/local-host", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/local-host")>()),
	currentHostname: () => host.name,
}));

const session: Session = {
	person_id: "fixture-person",
	email: "fixture@example.test",
	display_name: "Fixture Person",
	permissions: [],
	namespaces: ["fixture"],
	access_expires_at: null,
	auth_mode: "oidc",
	workflows_enabled: true,
};
function Draft() {
	const [text, setText] = useState("");
	return (
		<label>
			Draft text
			<input value={text} onChange={(e) => setText(e.target.value)} />
		</label>
	);
}
function view(children: ReactNode) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const ui = render(
		<QueryClientProvider client={client}>
			<SessionBoundary>
				<MenuFooter narrow={false} />
				{children}
			</SessionBoundary>
		</QueryClientProvider>,
	);
	return { client, ...ui };
}
/** Sign out is in the pop-out of the account button. */
async function openAccount() {
	fireEvent.click(await screen.findByRole("button", { name: /^Account/ }));
	return screen.getByRole("group", { name: "Account" });
}
async function refetchSession(client: QueryClient) {
	await act(async () => {
		await client.refetchQueries({ queryKey: ["session"] });
	});
}
beforeEach(() => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
	host.name = "localhost";
});

it("requires sign-in for an initial 401 without rendering protected children", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(401, "expired"));
	view(<p>protected payload</p>);
	expect(await screen.findByText(/Your session is missing or expired/)).toBeTruthy();
	expect(screen.queryByText("protected payload")).toBeNull();
	const link = screen.getByRole("link", { name: /organizational SSO/ });
	expect(link.getAttribute("href")).toMatch(/^\/api\/auth\/google\/login\?next=%2F/);
});
it("does not substitute an identity on an initial service failure", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(503, "store unavailable"));
	view(<p>protected payload</p>);
	expect(await screen.findByText(/No local identity is substituted/)).toBeTruthy();
	expect(screen.queryByText("protected payload")).toBeNull();
});
it("keeps the app and the unsaved draft when a background refetch fails with 503", async () => {
	const { client } = view(<Draft />);
	const input = (await screen.findByLabelText("Draft text")) as HTMLInputElement;
	fireEvent.change(input, { target: { value: "half-written justification" } });
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(503, "rollout"));
	await refetchSession(client);
	expect(await screen.findByText(/temporarily unreachable/)).toBeTruthy();
	expect((screen.getByLabelText("Draft text") as HTMLInputElement).value).toBe(
		"half-written justification",
	);
	expect(screen.queryByText(/Sign in to Antasena/)).toBeNull();
});
it("keeps the app and the unsaved draft on a network error during a refetch", async () => {
	const { client } = view(<Draft />);
	fireEvent.change(await screen.findByLabelText("Draft text"), { target: { value: "keep me" } });
	vi.mocked(operationsApi.session).mockRejectedValue(new TypeError("Failed to fetch"));
	await refetchSession(client);
	expect(await screen.findByText(/temporarily unreachable/)).toBeTruthy();
	expect((screen.getByLabelText("Draft text") as HTMLInputElement).value).toBe("keep me");
});
it("shows an expired-session banner on a real 401 refetch but keeps the draft on screen", async () => {
	const { client } = view(<Draft />);
	fireEvent.change(await screen.findByLabelText("Draft text"), { target: { value: "keep me" } });
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(401, "expired"));
	await refetchSession(client);
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toMatch(/session has expired/i);
	const link = screen.getByRole("link", { name: /Sign in again/ });
	expect(link.getAttribute("href")).toMatch(/^\/api\/auth\/google\/login\?next=%2F/);
	expect(link.getAttribute("target")).toBe("_blank");
	expect(link.getAttribute("rel")).toContain("noopener");
	// The app is as high as the window; beside a banner it takes the height that is left.
	expect(alert.parentElement?.className).toContain("h-dvh flex-col");
	expect((screen.getByLabelText("Draft text") as HTMLInputElement).value).toBe("keep me");
});
it("clears the banner when the next refetch succeeds again", async () => {
	const { client } = view(<Draft />);
	await screen.findByLabelText("Draft text");
	vi.mocked(operationsApi.session).mockRejectedValueOnce(new ApiError(503, "blip"));
	await refetchSession(client);
	await screen.findByText(/temporarily unreachable/);
	await refetchSession(client);
	await waitFor(() => expect(screen.queryByText(/temporarily unreachable/)).toBeNull());
});
it("revalidates the session when any API call answers 401", async () => {
	view(<Draft />);
	await screen.findByLabelText("Draft text");
	expect(operationsApi.session).toHaveBeenCalledTimes(1);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(JSON.stringify({ detail: "expired" }), { status: 401 })),
	);
	await expect(catalogApi.table("a.b")).rejects.toMatchObject({ status: 401 });
	await waitFor(() => expect(operationsApi.session).toHaveBeenCalledTimes(2));
});
it("signs out through the logout route and returns to the catalog", async () => {
	vi.mocked(operationsApi.logout).mockResolvedValue(undefined);
	const assign = vi.fn();
	vi.stubGlobal("location", { ...window.location, assign, pathname: "/jobs", search: "" });
	view(<Draft />);
	await openAccount();
	fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
	await waitFor(() => expect(assign).toHaveBeenCalledWith("/catalog"));
});
it("does not claim a revoked session when logout fails", async () => {
	vi.mocked(operationsApi.logout).mockRejectedValue(new ApiError(503, "down"));
	view(<Draft />);
	await openAccount();
	fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
	expect(await screen.findByText(/do not assume the session was revoked/)).toBeTruthy();
});
it("shows who is signed in from the /me shape, and offers sign-out for an oidc session", async () => {
	view(<Draft />);
	const account = await openAccount();
	expect(account.textContent).toContain("Fixture Person");
	expect(account.textContent).toContain("fixture@example.test");
	expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
});
it("shows the person id when there is no display name, and no sign-out in disabled auth mode", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({
		...session,
		display_name: "",
		auth_mode: "disabled",
	});
	view(<Draft />);
	const account = await openAccount();
	expect(account.textContent).toContain("fixture-person");
	expect(account.textContent).toContain("Preview, no sign-in");
	expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
});
it("does not crash on a session with absent fields", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({} as Session);
	view(<Draft />);
	expect(await screen.findByLabelText("Draft text")).toBeTruthy();
	await openAccount();
	expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
});
it("signs out even when the refresh and the access token are both gone (direct logout call)", async () => {
	vi.mocked(operationsApi.logout).mockResolvedValue(undefined);
	const assign = vi.fn();
	vi.stubGlobal("location", { ...window.location, assign, pathname: "/jobs", search: "" });
	view(<Draft />);
	await openAccount();
	fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
	await waitFor(() => expect(operationsApi.logout).toHaveBeenCalledTimes(1));
	await waitFor(() => expect(assign).toHaveBeenCalledWith("/catalog"));
});

it("distinguishes forbidden identity from provider outage", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(403, "forbidden"));
	view(<p>protected payload</p>);
	expect(await screen.findByText(/Your account does not have access/)).toBeTruthy();
	expect(screen.queryByText("protected payload")).toBeNull();
	expect(screen.queryByText(/Identity service unavailable/)).toBeNull();
});

it("retains draft state when membership changes produce 403", async () => {
	const { client } = view(<Draft />);
	fireEvent.change(await screen.findByLabelText("Draft text"), {
		target: { value: "keep denied draft" },
	});
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(403, "revoked"));
	await refetchSession(client);
	expect(await screen.findByText(/Your account does not have access/)).toBeTruthy();
	expect((screen.getByLabelText("Draft text") as HTMLInputElement).value).toBe(
		"keep denied draft",
	);
});

it("refuses to render anything when auth is disabled on a non-local host", async () => {
	host.name = "antasena.cluster.local";
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, auth_mode: "disabled" });
	view(<Draft />);
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("Sign-in is switched off on this server"),
	);
	expect(screen.queryByLabelText("Draft text")).toBeNull();
	expect(screen.queryByText("Preview, no sign-in")).toBeNull();
});
it("renders an oidc session on a non-local host as usual", async () => {
	host.name = "antasena.cluster.local";
	view(<Draft />);
	expect(await screen.findByLabelText("Draft text")).toBeTruthy();
	expect(screen.getByText("Signed in")).toBeTruthy();
});
