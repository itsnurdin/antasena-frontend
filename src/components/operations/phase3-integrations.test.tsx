import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, metadataApi } from "@/lib/api";
import { type GitPlan, operationsApi } from "@/lib/operations-api";
import { ObservationTab } from "../catalog/observation-tab";
import { GitReviewPanel, NotificationsPage } from "./integrations";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { observations: vi.fn() },
	metadataApi: { dataset: vi.fn() },
}));
vi.mock("@/lib/operations-api", () => ({
	operationsApi: {
		gitReview: vi.fn(),
		prepareGit: vi.fn(),
		notifications: vi.fn(),
		readNotification: vi.fn(),
	},
}));
function view(children: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
beforeEach(() => {
	vi.mocked(metadataApi.dataset).mockRejectedValue(new ApiError(503, "No semantic source"));
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});
it("renders supplied usage counts including zero without adding missing periods", async () => {
	vi.mocked(catalogApi.observations).mockResolvedValue({
		status: "available",
		source: "OpenMetadata fixture",
		message: "Service observation",
		observed_at: 1700000000000,
		limitations: [],
		rows: [{ period: "dailyStats", count: 0 }],
	});
	view(<ObservationTab id="db.table" kind="usage" />);
	expect(await screen.findByRole("cell", { name: /^0$/ })).toBeTruthy();
	expect(screen.queryByText("weeklyStats")).toBeNull();
});
it("keeps unavailable measurements distinct from measured success", async () => {
	vi.mocked(catalogApi.observations).mockRejectedValue(new ApiError(503, "unavailable"));
	view(<ObservationTab id="db.table" kind="quality" />);
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("No preview measurements"),
	);
	expect(screen.queryByRole("table")).toBeNull();
});
it("does not expose grant rows to unauthorized users", async () => {
	vi.mocked(catalogApi.observations).mockRejectedValue(new ApiError(403, "denied"));
	view(<ObservationTab id="db.table" kind="access" />);
	expect(await screen.findByText("Not authorized to read this observation.")).toBeTruthy();
});
it("labels partial grant evidence without claiming approval is access", async () => {
	vi.mocked(catalogApi.observations).mockResolvedValue({
		status: "partial",
		source: "ClickHouse fixture",
		message: "Observed grants, not a complete decision",
		observed_at: 1700000000000,
		limitations: ["Approved requests are not grants"],
		rows: [{ access_type: "SELECT", role_name: "fixture-role" }],
	});
	view(<ObservationTab id="db.table" kind="access" />);
	expect(await screen.findByText("Approved requests are not grants")).toBeTruthy();
	expect(screen.getByRole("cell", { name: "fixture-role" })).toBeTruthy();
});
it("prepares a review bundle but offers no live submission control", async () => {
	const plan: GitPlan = {
		request_id: "fixture",
		head_branch: "antasena/review-fixture",
		base_branch: null,
		repository: null,
		diff: "+ reviewed fixture",
		body_hash: "fixture-hash",
		files: [],
		proposed_file_deletions: [],
		requirements: [],
		live_creation_enabled: false,
	};
	vi.mocked(operationsApi.gitReview).mockResolvedValue({
		status: "not_prepared",
		live_creation_enabled: false,
	});
	vi.mocked(operationsApi.prepareGit).mockResolvedValue(plan);
	view(<GitReviewPanel id="fixture" enabled={true} />);
	fireEvent.click(screen.getByRole("button", { name: "Prepare Git review bundle" }));
	expect(await screen.findByText(/Repository not configured/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: /create PR|merge|execute/i })).toBeNull();
	expect(operationsApi.prepareGit).toHaveBeenCalledWith("fixture");
});
it("shows notification links and acknowledges only the chosen record", async () => {
	vi.mocked(operationsApi.notifications).mockResolvedValue({
		items: [
			{
				id: 7,
				request_id: "fixture-request",
				title: "Fixture job review",
				action: "submit",
				status: "pending",
				read: false,
				at: 1700000000,
			},
		],
		has_more: false,
		next: 7,
	});
	vi.mocked(operationsApi.readNotification).mockResolvedValue();
	view(<NotificationsPage />);
	expect(await screen.findByRole("link", { name: "Fixture job review" })).toHaveProperty(
		"href",
		expect.stringContaining("/changes/fixture-request"),
	);
	fireEvent.click(screen.getByRole("button", { name: "Mark read" }));
	await waitFor(() => expect(operationsApi.readNotification).toHaveBeenCalledWith(7));
});
it("does not fabricate inbox activity on provider failure", async () => {
	vi.mocked(operationsApi.notifications).mockRejectedValue(new ApiError(503, "unavailable"));
	view(<NotificationsPage />);
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		expect.stringContaining("No placeholder activity"),
	);
});
