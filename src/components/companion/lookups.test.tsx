import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type AssistantReply, assistantApi } from "@/lib/assistant-api";
import { AssistantPanel } from "./assistant-panel";

vi.mock("next/navigation", () => ({ usePathname: () => "/home" }));
vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { capabilities: vi.fn(), ask: vi.fn(), askStream: vi.fn(), datasets: vi.fn() },
}));

const configuration = {
	name: "Lil Nurdin",
	state: "ready" as const,
	provider: "ollama",
	model: "fixture",
	execution: "disabled" as const,
	message: "Questions only",
	stream: true,
	lookup: true,
};
const reply: AssistantReply = {
	answer: "It is area_silver.reading [1], or area_gold.invented.",
	provider: "ollama",
	model: "fixture",
	request_id: "11111111-2222-4333-8444-555555555555",
	truncated: false,
	execution: "disabled",
	sources: [
		{ n: 1, kind: "dataset", key: "lookup#1", title: "Catalog search", link: "/catalog" },
	],
	lookups: ["search_catalog"],
	unverified_names: ["area_gold.invented"],
};
const OPT_IN = "Let Lil Nurdin look things up for this chat";

function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<AssistantPanel
				close={() => {}}
				localHelp={() => {}}
				sessionAllowed
				setMood={() => {}}
				mood="idle"
				paused
				togglePause={() => {}}
			/>
		</QueryClientProvider>,
	);
}
async function send() {
	const box = screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement;
	await waitFor(() => expect(box.disabled).toBe(false));
	fireEvent.change(box, { target: { value: "Which tables hold readings?" } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
}

beforeEach(() => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue(configuration);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("is off until chosen, and says what is read and where it goes", async () => {
	vi.mocked(assistantApi.askStream).mockResolvedValue(reply);
	view();
	const box = (await screen.findByLabelText(OPT_IN)) as HTMLInputElement;
	expect(box.checked).toBe(false);
	expect(screen.queryByText(/sends what it finds to/)).toBeNull();
	await send();
	await waitFor(() => expect(assistantApi.askStream).toHaveBeenCalled());
	expect(vi.mocked(assistantApi.askStream).mock.calls[0][5]).toBeUndefined();
	await screen.findByText(/Answered by/);
	fireEvent.click(box);
	expect(screen.getByText(/sends what it finds to/).textContent).toMatch(
		/Ollama model server.*never reads row values/,
	);
});

it("is not offered when the server does not support it", async () => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({ ...configuration, lookup: false });
	view();
	await screen.findByText(/Answers come from/);
	expect(screen.queryByLabelText(OPT_IN)).toBeNull();
});

it("names the running lookup, then flags a table name nothing it read contains", async () => {
	let lookup: ((tool: string) => void) | undefined;
	let finish: (value: AssistantReply) => void = () => {};
	vi.mocked(assistantApi.askStream).mockImplementation((_m, _h, _s, _d, _delta, options) => {
		lookup = options?.onLookup;
		return new Promise((resolve) => {
			finish = resolve;
		});
	});
	view();
	fireEvent.click(await screen.findByLabelText(OPT_IN));
	await send();
	await waitFor(() => expect(lookup).toBeDefined());
	act(() => lookup?.("search_catalog"));
	expect(screen.getByText(/Lil Nurdin is searching the catalog/)).toBeTruthy();
	act(() => lookup?.("some_new_tool"));
	expect(screen.getByText(/Lil Nurdin is looking something up/)).toBeTruthy();
	act(() => finish(reply));
	const note = await screen.findByRole("note");
	expect(note.textContent).toContain("area_gold.invented");
	expect(note.textContent).not.toContain("area_silver.reading");
});

it("asks for lookups on the plain request when streaming is off", async () => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({ ...configuration, stream: false });
	vi.mocked(assistantApi.ask).mockResolvedValue(reply);
	view();
	fireEvent.click(await screen.findByLabelText(OPT_IN));
	await send();
	await waitFor(() => expect(assistantApi.ask).toHaveBeenCalled());
	expect(vi.mocked(assistantApi.ask).mock.calls[0].slice(3)).toEqual([undefined, true]);
});
