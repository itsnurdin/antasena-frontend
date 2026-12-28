import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { operationsApi, type WorkflowRequest } from "@/lib/operations-api";
import { ReviewsPage } from "./change-requests";
import { item, session, view } from "./test-fixtures";

vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
		list: vi.fn(),
		detail: vi.fn(),
	},
}));

beforeEach(() => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.detail).mockResolvedValue(item);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("shows a record as recorded, applied false, execution disabled, without approve, reject or submit", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [item],
		total: 1,
		execution: "disabled",
	});
	vi.mocked(operationsApi.detail).mockResolvedValue(item);
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request record" });
	for (const name of [/approve/i, /reject/i, /submit for review/i, /execute|provision|apply/i])
		expect(screen.queryByRole("button", { name })).toBeNull();
	expect(screen.queryByLabelText("Decision or submission reason")).toBeNull();
	expect(screen.getAllByText(/recorded/).length).toBeGreaterThan(0);
	expect(screen.getByText(/Applied: no/)).toBeTruthy();
	expect(screen.getByText(/Execution: disabled/)).toBeTruthy();
	expect(screen.getByText(/Fixture note from the server/)).toBeTruthy();
});

it("shows no expiry, no audit history and no source binding, and offers no editing of a record", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [{ ...item, actor: session.person_id }],
		total: 1,
		execution: "disabled",
	});
	vi.mocked(operationsApi.detail).mockResolvedValue({ ...item, actor: session.person_id });
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request record" });
	expect(screen.queryByText(/Expires/)).toBeNull();
	expect(screen.queryByText(/Invalid Date/)).toBeNull();
	expect(screen.queryByText(/binding/i)).toBeNull();
	expect(screen.queryByText(/Audit history/)).toBeNull();
	expect(screen.queryByRole("button", { name: "Save record" })).toBeNull();
});

it("says where the real decision is made, per kind", async () => {
	const job = {
		...item,
		id: "job-request",
		kind: "job" as const,
		body: { ...item.body, title: "Fixture job" },
	};
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [item, job],
		total: 2,
		execution: "disabled",
	});
	vi.mocked(operationsApi.detail).mockImplementation(async (id) => (id === job.id ? job : item));
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	expect(await screen.findByText(/decided in the rbac repository/i)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: /Fixture job/ }));
	expect(await screen.findByText(/merge request in morax/i)).toBeTruthy();
});

it("still reports a real failure when workflow records are enabled", async () => {
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view(<ReviewsPage />);
	expect(await screen.findByText(/Requests unavailable or unauthorized/)).toBeTruthy();
});

it("withholds a cached request when its detail refresh is denied", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [item],
		total: 1,
		execution: "disabled",
	});
	vi.mocked(operationsApi.detail).mockResolvedValue(item);
	const { client } = view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request record" });
	vi.mocked(operationsApi.detail).mockRejectedValue(new ApiError(403, "forbidden"));
	await client.invalidateQueries({ queryKey: ["request", item.id] });
	await screen.findByText("Request detail unavailable or unauthorized");
	await waitFor(() =>
		expect(screen.queryByRole("region", { name: "Request record" })).toBeNull(),
	);
});

it("distinguishes an empty request list from a failed authorization check", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [], total: 0, execution: "disabled" });
	const { client } = view(<ReviewsPage />);
	await screen.findByText("No requests visible to your current policy.");
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(403, "forbidden"));
	await client.invalidateQueries({ queryKey: ["requests"] });
	await screen.findByText("Requests unavailable or unauthorized");
	expect(screen.queryByText("No requests visible to your current policy.")).toBeNull();
});

function request(id: string, title: string): WorkflowRequest {
	return { ...item, id, body: { ...item.body, title } };
}

it("loads older requests by offset, shows each record once and keeps them if a later page fails", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.list).mockImplementation(async (offset = 0) =>
		offset === 0
			? {
					items: [request("r3", "Third"), request("r2", "Second")],
					total: 4,
					execution: "disabled",
				}
			: offset === 2
				? // A record created meanwhile shifted the offset: "Second" comes back once more.
					{
						items: [request("r2", "Second"), request("r1", "First")],
						total: 5,
						execution: "disabled",
					}
				: Promise.reject(new ApiError(503, "down")),
	);
	view(<ReviewsPage />);
	expect(await screen.findByText("Showing 2 of 4 requests, newest first.")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Load older requests" }));
	expect(await screen.findByRole("button", { name: /First/ })).toBeTruthy();
	expect(screen.getAllByRole("button", { name: /Second/ })).toHaveLength(1);
	expect(operationsApi.list).toHaveBeenLastCalledWith(2);
	expect(screen.getByText("Showing 3 of 5 requests, newest first.")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Load older requests" }));
	expect(await screen.findByText("Older requests could not be loaded.")).toBeTruthy();
	expect(screen.getByRole("button", { name: /Third/ })).toBeTruthy();
	expect(screen.queryByText("Requests unavailable or unauthorized")).toBeNull();
});

it("offers no older requests once every visible record is loaded", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [request("r1", "Only")],
		total: 1,
		execution: "disabled",
	});
	view(<ReviewsPage />);
	await screen.findByText("Showing 1 of 1 requests, newest first.");
	expect(screen.queryByRole("button", { name: "Load older requests" })).toBeNull();
});

it("lists a record without a readable time instead of failing", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [{ ...request("r1", "Undated"), created_at: undefined as unknown as number }],
		total: 1,
		execution: "disabled",
	});
	view(<ReviewsPage />);
	expect(await screen.findByRole("button", { name: /Undated/ })).toBeTruthy();
	expect(screen.getByRole("button", { name: /Undated/ }).textContent).toContain("—");
	expect(screen.queryByText(/Invalid Date/)).toBeNull();
});

it("opens the newest record first and marks the example merge requests", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [item],
		total: 1,
		execution: "disabled",
	});
	view(<ReviewsPage />);
	const detail = await screen.findByRole("region", { name: "Request record" });
	expect(within(detail).getByText("Review-only fixture request")).toBeTruthy();
	expect(screen.getAllByText("Sample")).toHaveLength(1);
	fireEvent.click(screen.getByRole("button", { name: /!211/ }));
	expect(await screen.findByText(/does not use an allowed prefix/)).toBeTruthy();
	expect(screen.queryByRole("region", { name: "Request record" })).toBeNull();
	// The example opened beside real records says so itself.
	expect(screen.getAllByText("Sample")).toHaveLength(2);
	expect(screen.getByRole("link", { name: "Propose metadata change" }).getAttribute("href")).toBe(
		"/metadata/change",
	);
});

it("shows only marked examples while records are off, and reads nothing", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(404, "Not Found"));
	view(<ReviewsPage />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	expect(screen.queryByText(/unavailable or unauthorized/)).toBeNull();
	expect(screen.getByText("Sample")).toBeTruthy();
	expect(screen.getByRole("button", { name: /!214/ })).toBeTruthy();
	expect(operationsApi.detail).not.toHaveBeenCalled();
});
