import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AssistantStreamError, assistantApi } from "@/lib/assistant-api";
import type { Session } from "@/lib/operations-api";
import { LilNurdinCompanion } from "./lil-nurdin";

vi.mock("next/navigation", () => ({
	usePathname: () => "/home",
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { capabilities: vi.fn(), ask: vi.fn(), askStream: vi.fn(), datasets: vi.fn() },
}));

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
	provider: "fake",
	model: "canned-v1",
	execution: "disabled" as const,
	message: "Questions only",
	stream: true,
};
const reply = {
	answer: "Bronze is landing.",
	provider: "fake",
	model: "canned-v1",
	request_id: "11111111-2222-4333-8444-555555555555",
	truncated: false,
	execution: "disabled" as const,
};

function view() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } },
	});
	client.setQueryData(["session"], session);
	return render(
		<QueryClientProvider client={client}>
			<LilNurdinCompanion />
		</QueryClientProvider>,
	);
}
async function openAndAsk(text = "What is Bronze?") {
	fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
	fireEvent.click(await screen.findByRole("button", { name: "AI chat" }));
	await waitFor(() =>
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			false,
		),
	);
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: text } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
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
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("shows streamed text as provisional, then replaces it with the final answer", async () => {
	let emit: (text: string) => void = () => {};
	let finish: (value: typeof reply) => void = () => {};
	vi.mocked(assistantApi.askStream).mockImplementation(
		(_m, _h, _s, _d, onDelta) =>
			new Promise((resolve) => {
				emit = onDelta;
				finish = resolve as never;
			}),
	);
	view();
	await openAndAsk();
	await waitFor(() => expect(assistantApi.askStream).toHaveBeenCalled());
	expect(assistantApi.ask).not.toHaveBeenCalled();
	act(() => emit("Bronze "));
	act(() => emit("is landing"));
	const provisional = await screen.findByText("Bronze is landing");
	expect(provisional).toBeTruthy();
	expect(screen.getByText(/receiving, not final/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Helpful" })).toBeNull(); // not rateable yet
	act(() => finish(reply));
	expect(await screen.findByText("Bronze is landing.")).toBeTruthy();
	expect(screen.queryByText(/receiving, not final/)).toBeNull();
	expect(screen.getByRole("button", { name: "Helpful" })).toBeTruthy();
});

it("discards partial text when the stream fails and offers a retry of the same question", async () => {
	vi.mocked(assistantApi.askStream).mockImplementation(async (_m, _h, _s, _d, onDelta) => {
		onDelta("half an answer");
		throw new AssistantStreamError("provider_unavailable");
	});
	view();
	await openAndAsk("Explain tiers");
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toMatch(/interrupted/);
	expect(screen.queryByText("half an answer")).toBeNull();
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe(
		"Explain tiers",
	);
	expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});

it("uses the normal request when the server does not offer streaming", async () => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({ ...configuration, stream: false });
	vi.mocked(assistantApi.ask).mockResolvedValue(reply);
	view();
	await openAndAsk();
	expect(await screen.findByText("Bronze is landing.")).toBeTruthy();
	expect(assistantApi.askStream).not.toHaveBeenCalled();
});

it("stopping the wait aborts the stream and shows no partial text", async () => {
	let signal: AbortSignal | undefined;
	vi.mocked(assistantApi.askStream).mockImplementation(
		(_m, _h, s, _d, onDelta) =>
			new Promise((_resolve, reject) => {
				signal = s;
				onDelta("partial words");
				s.addEventListener("abort", () =>
					reject(new DOMException("aborted", "AbortError")),
				);
			}),
	);
	view();
	await openAndAsk();
	await screen.findByText("partial words");
	fireEvent.click(screen.getByRole("button", { name: "Stop waiting" }));
	expect(signal?.aborted).toBe(true);
	await waitFor(() => expect(screen.queryByText("partial words")).toBeNull());
});

it("shows a work bubble over the pet: thinking, answering, then done, and never the answer text", async () => {
	let emit: (text: string) => void = () => {};
	let finish: (value: typeof reply) => void = () => {};
	vi.mocked(assistantApi.askStream).mockImplementation(
		(_m, _h, _s, _d, onDelta) =>
			new Promise((resolve) => {
				emit = onDelta;
				finish = resolve as never;
			}),
	);
	view();
	expect(screen.queryByTestId("pet-bubble")).toBeNull();
	await openAndAsk();
	const bubble = await screen.findByTestId("pet-bubble");
	expect(bubble.textContent).toContain("Thinking");
	act(() => emit("secret provisional words"));
	await waitFor(() =>
		expect(screen.getByTestId("pet-bubble").textContent).toContain("Answering"),
	);
	expect(screen.getByTestId("pet-bubble").textContent).not.toContain("secret provisional");
	act(() => finish(reply));
	await waitFor(() => expect(screen.getByTestId("pet-bubble").textContent).toContain("Done"));
});

it("has a Stop button in the bubble that stops the request and removes the bubble", async () => {
	let signal: AbortSignal | undefined;
	vi.mocked(assistantApi.askStream).mockImplementation(
		(_m, _h, s) =>
			new Promise((_resolve, reject) => {
				signal = s;
				s.addEventListener("abort", () =>
					reject(new DOMException("aborted", "AbortError")),
				);
			}),
	);
	view();
	await openAndAsk();
	const bubble = await screen.findByTestId("pet-bubble");
	fireEvent.click(within(bubble).getByRole("button", { name: "Stop" }));
	expect(signal?.aborted).toBe(true);
	await waitFor(() => expect(screen.queryByTestId("pet-bubble")).toBeNull());
});

it("shows 'Couldn't answer' in the bubble when the answer fails", async () => {
	vi.mocked(assistantApi.askStream).mockRejectedValue(
		new AssistantStreamError("provider_unavailable"),
	);
	view();
	await openAndAsk();
	await waitFor(() =>
		expect(screen.getByTestId("pet-bubble").textContent).toContain("Couldn't answer"),
	);
});

it("removes the bubble when the chat is closed", async () => {
	vi.mocked(assistantApi.askStream).mockImplementation(() => new Promise(() => {}));
	view();
	await openAndAsk();
	await screen.findByTestId("pet-bubble");
	fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
	await waitFor(() => expect(screen.queryByTestId("pet-bubble")).toBeNull());
});
