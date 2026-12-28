import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type AskDetail, onAsk } from "@/components/companion/ask-request";
import { catalogApi, jobsApi, runsApi } from "@/lib/api";
import type { JobSummary } from "@/lib/types";
import { HomeView } from "./home-view";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn() },
	jobsApi: { list: vi.fn() },
	runsApi: { list: vi.fn() },
}));

let stop = () => {};
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<HomeView />
		</QueryClientProvider>,
	);
}
beforeEach(() => {
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [],
		coverage: "partial",
		source: "metadata_service",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([{ id: "a.job" } as JobSummary]);
	vi.mocked(runsApi.list).mockRejectedValue(new Error("down"));
});
afterEach(() => {
	stop();
	stop = () => {};
	cleanup();
});

it("hands the question to the chat, and a starter only fills the box", () => {
	const asked: AskDetail[] = [];
	stop = onAsk((detail) => {
		detail.handled = true;
		asked.push(detail);
	});
	view();
	const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Ask Lil Nurdin" });
	fireEvent.click(screen.getByRole("button", { name: "What is Antasena?" }));
	expect(box.value).toBe("What is Antasena?");
	expect(asked).toHaveLength(0);
	fireEvent.keyDown(box, { key: "Enter" });
	expect(asked[0]).toMatchObject({ datasetId: "", question: "What is Antasena?" });
	expect(box.value).toBe("");
});

it("keeps the words and offers the catalog when the chat cannot open", () => {
	view();
	const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Ask Lil Nurdin" });
	fireEvent.change(box, { target: { value: "pue data" } });
	fireEvent.keyDown(box, { key: "Enter" });
	expect(box.value).toBe("pue data");
	expect(screen.getByRole("link", { name: /Search the catalog/ }).getAttribute("href")).toBe(
		"/catalog?q=pue%20data",
	);
});

it("states failures and counts only when they are known", async () => {
	const { unmount } = view();
	expect(await screen.findByText("See how the latest jobs ran")).toBeTruthy();
	expect(screen.getByRole("link", { name: "Browse the data catalog" })).toBeTruthy();
	unmount();
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [
			{
				job_id: "a.job",
				run_id: "r",
				state: "failed",
				run_type: null,
				logical_date: null,
				started_at: null,
				ended_at: null,
			},
		],
		next_offset: null,
		truncated: false,
	});
	view();
	expect(await screen.findByText("1 job failed in the latest run")).toBeTruthy();
});
