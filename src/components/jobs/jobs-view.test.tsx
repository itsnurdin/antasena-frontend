import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { jobsApi } from "@/lib/api";
import { JobsView } from "./jobs-view";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/api", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/api")>()),
	jobsApi: { list: vi.fn() },
}));

afterEach(cleanup);

it("shows the job's owner under its name and its tier in its own column", async () => {
	vi.mocked(jobsApi.list).mockResolvedValue([
		{
			id: "facility/weekly",
			namespace: "facility",
			tier: "silver",
			owner: "facility-team",
			task: "sql",
			interval: null,
			output: null,
			dependencies: [],
			source_path: "jobs/weekly.yaml",
		},
	]);
	render(
		<QueryClientProvider client={new QueryClient()}>
			<JobsView />
		</QueryClientProvider>,
	);
	const row = (await screen.findByRole("link", { name: "facility/weekly" })).closest("tr");
	expect(row?.cells[0].textContent).toBe("facility/weeklyfacility-team");
	expect(row?.cells[1].textContent).toBe("silver");
	expect(row?.querySelector('[data-tier-dot="silver"]')).toBeTruthy();
});
