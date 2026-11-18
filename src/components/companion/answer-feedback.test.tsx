import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { assistantApi } from "@/lib/assistant-api";
import { AnswerFeedback } from "./answer-feedback";

vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { feedback: vi.fn() },
}));
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
const id = "11111111-2222-4333-8444-555555555555";

it("records a helpful rating once and says so", async () => {
	vi.mocked(assistantApi.feedback).mockResolvedValue(undefined);
	render(<AnswerFeedback requestId={id} />);
	fireEvent.click(screen.getByRole("button", { name: "Helpful" }));
	expect(await screen.findByText("Thanks, your rating was recorded.")).toBeTruthy();
	expect(assistantApi.feedback).toHaveBeenCalledWith(id, "up", undefined);
	expect(screen.queryByRole("button", { name: "Helpful" })).toBeNull();
});

it("asks for a fixed reason after 'Not helpful' and sends only the code", async () => {
	vi.mocked(assistantApi.feedback).mockResolvedValue(undefined);
	render(<AnswerFeedback requestId={id} />);
	fireEvent.click(screen.getByRole("button", { name: "Not helpful" }));
	expect(assistantApi.feedback).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "It was wrong" }));
	await screen.findByText("Thanks, your rating was recorded.");
	expect(assistantApi.feedback).toHaveBeenCalledWith(id, "down", "wrong");
	expect(screen.queryByRole("textbox")).toBeNull(); // no free text, by design
});

it("can send 'Not helpful' without a reason", async () => {
	vi.mocked(assistantApi.feedback).mockResolvedValue(undefined);
	render(<AnswerFeedback requestId={id} />);
	fireEvent.click(screen.getByRole("button", { name: "Not helpful" }));
	fireEvent.click(screen.getByRole("button", { name: "Send without a reason" }));
	await waitFor(() => expect(assistantApi.feedback).toHaveBeenCalledWith(id, "down", undefined));
});

it("shows a retryable error, and treats 'already rated' as done", async () => {
	vi.mocked(assistantApi.feedback).mockRejectedValueOnce(new ApiError(503, "down"));
	render(<AnswerFeedback requestId={id} />);
	fireEvent.click(screen.getByRole("button", { name: "Helpful" }));
	expect(await screen.findByRole("alert")).toBeTruthy();
	vi.mocked(assistantApi.feedback).mockRejectedValueOnce(new ApiError(409, "dup"));
	fireEvent.click(screen.getByRole("button", { name: "Helpful" }));
	expect(await screen.findByText("This answer was already rated.")).toBeTruthy();
});
