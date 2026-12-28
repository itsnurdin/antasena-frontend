import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { assistantApi } from "@/lib/assistant-api";
import { FeedbackSummary } from "./feedback-summary";

vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { feedbackSummary: vi.fn() },
}));
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
function show() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={client}>
			<FeedbackSummary />
		</QueryClientProvider>,
	);
}
const summary = {
	questions: { answered: 5, with_sources: 3, without_sources: 2, failed: 1 },
	total: 3,
	up: 1,
	down: 2,
	by_reason: { wrong: 1, unclear: 1 },
	by_provider: { openai: { up: 1, down: 2 } },
	window: "last 5000 assistant audit events",
};

it("shows counts by reason and provider, and says what the window is", async () => {
	vi.mocked(assistantApi.feedbackSummary).mockResolvedValue(summary);
	show();
	expect(await screen.findByText("1 helpful, 2 not helpful (3 ratings)")).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Lil Nurdin answer ratings" })).toBeTruthy();
	expect(screen.getByRole("table", { name: "Ratings by provider" })).toBeTruthy();
	expect(
		screen.getByText(
			/5 questions answered: 3 with reference sources, 2 answered by the model alone/,
		),
	).toBeTruthy();
	expect(screen.getByText("It was wrong: 1")).toBeTruthy();
	expect(screen.getByText(/last 5000 assistant audit events/)).toBeTruthy();
	expect(screen.getByText(/No questions, answers or names are stored/)).toBeTruthy();
});

it("says plainly when there are no ratings yet, not zero percent", async () => {
	vi.mocked(assistantApi.feedbackSummary).mockResolvedValue({
		...summary,
		total: 0,
		up: 0,
		down: 0,
		by_reason: {},
		by_provider: {},
	});
	show();
	expect(await screen.findByText("No answers have been rated yet.")).toBeTruthy();
	expect(screen.queryByRole("table")).toBeNull();
});

it("shows a retryable error rather than an empty state when it cannot load", async () => {
	vi.mocked(assistantApi.feedbackSummary).mockRejectedValueOnce(new ApiError(503, "down"));
	show();
	expect(await screen.findByRole("alert")).toBeTruthy();
	vi.mocked(assistantApi.feedbackSummary).mockResolvedValue(summary);
	fireEvent.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findByText("1 helpful, 2 not helpful (3 ratings)")).toBeTruthy();
});
