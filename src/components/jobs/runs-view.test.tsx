import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, runsApi } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { RunsView } from "./runs-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	runsApi: { list: vi.fn() },
}));
const row = {
	job_id: "ops.job",
	run_id: "manual_test",
	state: "success",
	run_type: "manual",
	logical_date: null,
	started_at: null,
	ended_at: null,
};
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(
		<QueryClientProvider client={client}>
			<RunsView />
		</QueryClientProvider>,
	);
}
beforeEach(() =>
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [row], next_offset: 20, truncated: false }),
);
afterEach(() => {
	cleanup();
	window.history.replaceState(null, "", "/");
	vi.resetAllMocks();
});

it("waits for real history and disables navigation during loading", () => {
	vi.mocked(runsApi.list).mockReturnValue(new Promise(() => {}));
	view();
	expect(screen.getByText("Loading run history…")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
});

it("renders job links and follows server pagination including filtered empty pages", async () => {
	vi.mocked(runsApi.list).mockResolvedValueOnce({ runs: [], next_offset: 20, truncated: false });
	view();
	await screen.findByText(/No visible runs/);
	fireEvent.click(screen.getByRole("button", { name: "Next" }));
	await screen.findByText("manual_test");
	expect(runsApi.list).toHaveBeenCalledWith(20);
	expect(screen.getByRole("link", { name: "ops.job" }).getAttribute("href")).toBe(
		"/jobs/ops.job",
	);
	expect(screen.getByText("Not started")).toBeTruthy();
	expect(window.location.search).toBe("?offset=20");
	fireEvent.click(screen.getByRole("button", { name: "Previous" }));
	await waitFor(() => expect(screen.getByText("History window 1")).toBeTruthy());
});

it.each([
	[404, /disabled by the operator/],
	[403, /do not allow access to run history/],
	[503, /unavailable/],
] as const)("shows %s and recovers with refresh", async (status, message) => {
	vi.mocked(runsApi.list).mockRejectedValueOnce(new ApiError(status, "private sentinel"));
	view();
	expect((await screen.findByRole("alert")).textContent).toMatch(message);
	expect(screen.queryByText("private sentinel")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Refresh history" }));
	expect(await screen.findByText("manual_test")).toBeTruthy();
});

it("stops pagination at the server limit without implying all history was read", async () => {
	vi.mocked(runsApi.list).mockResolvedValue({ runs: [], next_offset: null, truncated: true });
	view();
	await screen.findByText(/History browsing limit reached/);
	expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
});

it("shows a readable start time and keeps the raw value", async () => {
	const raw = "2026-11-16T03:22:50.826545Z";
	vi.mocked(runsApi.list).mockResolvedValue({
		runs: [{ ...row, started_at: raw }],
		next_offset: null,
		truncated: false,
	});
	view();
	const time = await screen.findByTitle(raw);
	expect(time.getAttribute("dateTime")).toBe(raw);
	expect(time.textContent).toBe(formatTimestamp(raw));
	expect(screen.queryByText(raw)).toBeNull();
});
