import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { assistantApi } from "@/lib/assistant-api";
import { AssistantPanel } from "./assistant-panel";
import type { PetMood } from "./pet-sprite";

// The retained question panel is no longer mounted by the pet. Exercise it directly so
// its earlier API/privacy/abort behavior stays covered without restoring chat to the UI.
vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { capabilities: vi.fn(), ask: vi.fn() },
}));
const configuration = {
	name: "Lil Nurdin",
	state: "ready" as const,
	provider: "openai",
	model: "fixture-model",
	execution: "disabled" as const,
	message: "Questions only",
};
const reply = {
	answer: "A workflow is recorded, not applied.",
	provider: "openai",
	model: "fixture-model",
	request_id: "fixture-request",
	truncated: false,
	execution: "disabled" as const,
};
function Harness({ allowed = true }: { allowed?: boolean }) {
	const [open, setOpen] = useState(true);
	const [mood, setMood] = useState<PetMood>("idle");
	return open ? (
		<AssistantPanel
			sessionAllowed={allowed}
			close={() => setOpen(false)}
			mood={mood}
			setMood={setMood}
			paused={true}
			togglePause={() => {}}
		/>
	) : (
		<p>Panel closed</p>
	);
}
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<Harness />, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		),
	});
}
async function ask(message = "Question") {
	await waitFor(() =>
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			false,
		),
	);
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: message } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
}
beforeEach(() => {
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
	vi.mocked(assistantApi.capabilities).mockResolvedValue(configuration);
	vi.mocked(assistantApi.ask).mockResolvedValue(reply);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	vi.unstubAllGlobals();
});

it("retains bounded explicit history and clears it on request", async () => {
	view();
	await ask("First question");
	await screen.findByText(reply.answer);
	await ask("Follow-up");
	await waitFor(() => expect(assistantApi.ask).toHaveBeenCalledTimes(2));
	expect(vi.mocked(assistantApi.ask).mock.calls[1][1]).toEqual([
		{ role: "user", content: "First question" },
		{ role: "assistant", content: reply.answer },
	]);
	await waitFor(() =>
		expect(
			(screen.getByRole("button", { name: "Clear chat" }) as HTMLButtonElement).disabled,
		).toBe(false),
	);
	fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
	expect(screen.queryByText(reply.answer)).toBeNull();
});
it("renders output as plain text and identifies truncated replies", async () => {
	vi.mocked(assistantApi.ask).mockResolvedValue({
		...reply,
		answer: '<img src=x onerror="alert(1)">',
		truncated: true,
	});
	view();
	await ask();
	await screen.findByText('<img src=x onerror="alert(1)">');
	expect(document.querySelector("img")).toBeNull();
	expect(screen.getByText(/reached its length limit/)).toBeTruthy();
});
it.each(["disabled", "unconfigured", "auth_required"] as const)(
	"keeps %s explicit",
	async (state) => {
		vi.mocked(assistantApi.capabilities).mockResolvedValue({
			...configuration,
			state,
			message: "AI is not configured.",
		});
		view();
		await screen.findByText("AI is not configured.");
		expect(
			(screen.getByRole("button", { name: "Send question" }) as HTMLButtonElement).disabled,
		).toBe(true);
		expect(assistantApi.ask).not.toHaveBeenCalled();
	},
);
it("retries configuration failures explicitly", async () => {
	vi.mocked(assistantApi.capabilities).mockRejectedValueOnce(new Error("offline"));
	view();
	fireEvent.click(await screen.findByRole("button", { name: "Retry connection" }));
	await ask();
	await screen.findByText(reply.answer);
});
it("retains a failed question for a deliberate retry", async () => {
	vi.mocked(assistantApi.ask).mockRejectedValueOnce(new ApiError(503, "private detail"));
	view();
	await ask("Keep this question");
	await screen.findByText(/could not reach the assistant/);
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe(
		"Keep this question",
	);
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await screen.findByText(reply.answer);
});
it.each([401, 403, 422, 429])("handles HTTP %s without raw error disclosure", async (status) => {
	vi.mocked(assistantApi.ask).mockRejectedValueOnce(new ApiError(status, "private detail"));
	view();
	await ask();
	await screen.findByRole("alert");
	expect(screen.queryByText("private detail")).toBeNull();
	if (status === 401 || status === 403)
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			true,
		);
});
it("prevents duplicate submissions, cancels waiting and ignores late answers", async () => {
	let resolve!: (value: typeof reply) => void;
	vi.mocked(assistantApi.ask).mockImplementation(
		() =>
			new Promise((done) => {
				resolve = done;
			}),
	);
	view();
	await ask();
	fireEvent.submit(
		screen.getByRole("button", { name: "Send question" }).closest("form") as HTMLFormElement,
	);
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Stop waiting" }));
	expect(vi.mocked(assistantApi.ask).mock.calls[0][2].aborted).toBe(true);
	await act(async () => resolve(reply));
	expect(screen.queryByText(reply.answer)).toBeNull();
});
it("aborts on close and on session loss", async () => {
	vi.mocked(assistantApi.ask).mockImplementation(() => new Promise(() => {}));
	const ui = view();
	await ask();
	const signal = vi.mocked(assistantApi.ask).mock.calls[0][2];
	ui.rerender(<Harness allowed={false} />);
	expect(signal.aborted).toBe(true);
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe("");
	ui.rerender(<Harness key="new-identity" />);
	await ask();
	const next = vi.mocked(assistantApi.ask).mock.calls[1][2];
	fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
	expect(next.aborted).toBe(true);
	expect(screen.getByText("Panel closed")).toBeTruthy();
});
