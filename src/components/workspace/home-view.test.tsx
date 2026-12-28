import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HomeHistory } from "@/components/portal/home-history";
import { catalogApi, jobsApi, metadataApi, runsApi } from "@/lib/api";
import { type AssistantCapabilities, type AssistantReply, assistantApi } from "@/lib/assistant-api";
import { admit, openConversation } from "@/lib/home-chat";
import type { CatalogSummary, JobSummary } from "@/lib/types";
import { HomeView } from "./home-view";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
	metadataApi: { glossary: vi.fn() },
	runsApi: { list: vi.fn() },
}));
vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: {
		capabilities: vi.fn(),
		datasets: vi.fn(),
		ask: vi.fn(),
		askStream: vi.fn(),
		feedback: vi.fn(),
	},
}));

const capabilities: AssistantCapabilities = {
	name: "Lil Nurdin",
	state: "ready",
	provider: "bifrost",
	model: "fixture",
	message: "",
	execution: "disabled",
	clickhouse_context: true,
	lookup: true,
	stream: true,
};
const reply: AssistantReply = {
	answer: "It is ops_silver.incident, or ops_gold.invented.",
	provider: "bifrost",
	model: "fixture",
	request_id: "11111111-2222-4333-8444-555555555555",
	truncated: false,
	execution: "disabled",
	lookups: ["search_catalog"],
	unverified_names: ["ops_gold.invented"],
};
const session = {
	person_id: "p",
	email: "",
	display_name: "Ani Wijaya",
	permissions: [],
	namespaces: ["operations"],
	access_expires_at: null,
	auth_mode: "oidc" as "oidc" | "disabled",
	workflows_enabled: false,
};

function view(auth: "oidc" | "disabled" = "oidc") {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(["session"], { ...session, auth_mode: auth });
	return render(
		<QueryClientProvider client={client}>
			<HomeHistory />
			<HomeView />
		</QueryClientProvider>,
	);
}
const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Message to the/ });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "Send" }));
const ready = () => screen.findByText(/\(Bifrost\) · fixture ready/);

beforeEach(() => {
	admit("nobody");
	admit(null);
	openConversation(null);
	vi.mocked(assistantApi.capabilities).mockResolvedValue(capabilities);
	vi.mocked(assistantApi.datasets).mockResolvedValue({
		state: "ready",
		source: "clickhouse",
		datasets: [{ id: "ops_silver.incident", namespace: "operations" }],
		truncated: false,
	});
	vi.mocked(assistantApi.askStream).mockResolvedValue(reply);
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: ["ops_silver.incident", "ops_silver.other"].map((id) => ({ id }) as CatalogSummary),
		coverage: "complete",
		source: "metadata_service",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([
		{ id: "ops_bronze.fetch", namespace: "operations", output: null } as JobSummary,
	]);
	vi.mocked(runsApi.list).mockRejectedValue(new Error("down"));
	vi.mocked(metadataApi.glossary).mockRejectedValue(new Error("down"));
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("greets by first name, and a suggestion only fills the box", async () => {
	view();
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
		"Hello Ani, what data are we working on today?",
	);
	await ready();
	fireEvent.click(screen.getByRole("button", { name: "Which table holds PUE data?" }));
	expect(box().value).toBe("Which table holds PUE data?");
	expect(assistantApi.askStream).not.toHaveBeenCalled();
	// Nothing is claimed about a failed job while the runs cannot be read.
	// The one that is there belongs to an example conversation.
	expect(screen.getAllByText(/Why did/)).toHaveLength(1);
});

it("says why it is off, keeps the words and offers the catalog", () => {
	view("disabled");
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
		"Hello, what data are we working on today?",
	);
	expect(screen.getByText(/needs a sign-in/)).toBeTruthy();
	type("pue data");
	fireEvent.keyDown(box(), { key: "Enter" });
	expect(box().value).toBe("pue data");
	expect(screen.getByRole("link", { name: /Search the catalog/ }).getAttribute("href")).toBe(
		"/catalog?q=pue+data",
	);
	expect(assistantApi.capabilities).not.toHaveBeenCalled();
	expect(assistantApi.askStream).not.toHaveBeenCalled();
});

it("shows the server's own words when the assistant is not set up", async () => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({
		...capabilities,
		state: "unconfigured",
		message: "No model is configured.",
	});
	view();
	expect(await screen.findByText(/No model is configured/)).toBeTruthy();
});

it("answers with its steps, warns about unseen names, and lists the conversation", async () => {
	view();
	await ready();
	type("Which table holds incidents?");
	send();
	// The second half of a double click lands on Stop and must not stop anything.
	fireEvent.click(screen.getByRole("button", { name: "Stop the answer" }), { detail: 2 });
	expect(await screen.findByText(/Not found in anything the assistant read/)).toBeTruthy();
	expect(assistantApi.askStream).toHaveBeenCalledTimes(1);
	// Look-ups were not allowed, so the request does not offer them.
	expect(vi.mocked(assistantApi.askStream).mock.calls[0][5]).toBeUndefined();
	expect(screen.getByText("Steps: 1")).toBeTruthy();
	expect(screen.getByText("Answered by DCI AI gateway (Bifrost) · fixture")).toBeTruthy();
	expect(document.body.classList.contains("talk")).toBe(true);
	const entry = screen.getByRole("button", { name: "Which table holds incidents?" });
	expect(entry.getAttribute("aria-current")).toBe("true");
	fireEvent.click(screen.getByRole("button", { name: "New chat" }));
	expect(document.body.classList.contains("talk")).toBe(false);
});

it("shows text as not final while it comes in, and what a look-up does once allowed", async () => {
	let handlers: Parameters<typeof assistantApi.askStream> | undefined;
	vi.mocked(assistantApi.askStream).mockImplementation((...args) => {
		handlers = args;
		return new Promise(() => {});
	});
	view();
	await ready();
	expect(screen.queryByText(/sends what it finds to/)).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: /^Look-ups off: allow look-ups/ }));
	expect(screen.getByText(/sends what it finds to DCI's AI gateway/)).toBeTruthy();
	type("How many?");
	send();
	act(() => handlers?.[5]?.onLookup("search_jobs"));
	expect(screen.getByText("Searching jobs")).toBeTruthy();
	act(() => handlers?.[4]("So far"));
	expect(screen.getByText("receiving, not final")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Stop the answer" }));
	expect(screen.queryByText("So far")).toBeNull();
	expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});

it("leaves the list of names backwards without picking one, and calls it a list only with matches", async () => {
	view();
	await ready();
	type("see @inc");
	await screen.findByRole("listbox", { name: "Tables, jobs and terms" });
	fireEvent.keyDown(box(), { key: "Tab", shiftKey: true });
	expect(box().value).toBe("see @inc");
	expect(screen.queryByRole("listbox")).toBeNull();
	type("see @zzz");
	expect(screen.queryByRole("listbox")).toBeNull();
	expect(screen.getByRole("group", { name: "Tables, jobs and terms" })).toBeTruthy();
});

it("attaches a table it can share and only names the others", async () => {
	view();
	await ready();
	await waitFor(() => expect(assistantApi.datasets).toHaveBeenCalled());
	type("see @inc");
	expect(await screen.findByText("Table, with its metadata")).toBeTruthy();
	fireEvent.keyDown(box(), { key: "Enter" });
	expect(box().value).toBe("see ");
	expect(screen.getByRole("button", { name: "Remove ops_silver.incident" })).toBeTruthy();
	expect(screen.getByText(/Never row values/)).toBeTruthy();
	type("see @other");
	fireEvent.click(await screen.findByRole("option", { name: /ops_silver.other/ }));
	expect(box().value).toBe("see ops_silver.other ");
	send();
	await waitFor(() => expect(assistantApi.askStream).toHaveBeenCalled());
	expect(vi.mocked(assistantApi.askStream).mock.calls[0][3]).toBe("ops_silver.incident");
});

it("marks the examples, finds them by their text, and asks nothing for them", () => {
	view("disabled");
	expect(screen.getAllByText("Sample")).toHaveLength(3);
	fireEvent.change(screen.getByRole("textbox", { name: "Search conversations" }), {
		target: { value: "offset 1500" },
	});
	expect(screen.queryByRole("button", { name: "Weekly ticket summary" })).toBeNull();
	fireEvent.click(screen.getAllByRole("button", { name: "Why did incident_fetch fail?" })[0]);
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
		"Why did incident_fetch fail?",
	);
	expect(screen.getAllByText("Sample")).toHaveLength(2);
	expect(assistantApi.askStream).not.toHaveBeenCalled();
});

it("keeps the keyboard in the box after Retry and Edit question", async () => {
	view();
	await ready();
	type("first");
	send();
	vi.mocked(assistantApi.askStream).mockRejectedValue(new TypeError("offline"));
	const retry = await screen.findByRole("button", { name: "Retry" });
	retry.focus();
	fireEvent.click(retry);
	expect(document.activeElement).toBe(box());
	const edit = await screen.findByRole("button", { name: "Edit question" });
	edit.focus();
	fireEvent.click(edit);
	expect(box().value).toBe("first");
	expect(document.activeElement).toBe(box());
});
