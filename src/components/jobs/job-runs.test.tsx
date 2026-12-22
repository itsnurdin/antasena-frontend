import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ApiError, jobsApi } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { JobRuns } from "./job-runs";

vi.mock("@/lib/api", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/api")>();
	return {
		...actual,
		jobsApi: {
			...actual.jobsApi,
			runs: vi.fn(),
		},
	};
});

function renderRuns() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	return render(
		<QueryClientProvider client={client}>
			<JobRuns jobId="facility.test_job" />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("displays successful Airflow runs", async () => {
	vi.mocked(jobsApi.runs).mockResolvedValue({
		job_id: "facility.test_job",
		count: 1,
		runs: [
			{
				run_id: "manual__001",
				state: "success",
				run_type: "manual",
				logical_date: null,
				started_at: "2026-11-02T10:00:00Z",
				ended_at: "2026-11-02T10:00:10Z",
			},
		],
	});

	renderRuns();

	expect(await screen.findByText("manual__001")).toBeTruthy();
	expect(screen.getByText("success")).toBeTruthy();
	const started = screen.getByTitle("2026-11-02T10:00:00Z");
	expect(started.getAttribute("dateTime")).toBe("2026-11-02T10:00:00Z");
	expect(started.textContent).toBe(formatTimestamp("2026-11-02T10:00:00Z"));
});

it("shows a message for empty execution history", async () => {
	vi.mocked(jobsApi.runs).mockResolvedValue({
		job_id: "facility.test_job",
		count: 0,
		runs: [],
	});

	renderRuns();

	expect(await screen.findByText("No execution history is available for this DAG.")).toBeTruthy();
});

it("explains when the Airflow DAG is missing", async () => {
	vi.mocked(jobsApi.runs).mockRejectedValue(new ApiError(404, "DAG not found"));

	renderRuns();

	expect(
		await screen.findByText("No matching Airflow DAG was found for this Morax job."),
	).toBeTruthy();
});

it("handles Airflow outages", async () => {
	vi.mocked(jobsApi.runs).mockRejectedValue(new ApiError(503, "Airflow unavailable"));

	renderRuns();

	expect(
		await screen.findByText("Airflow execution history is currently unavailable."),
	).toBeTruthy();
});
