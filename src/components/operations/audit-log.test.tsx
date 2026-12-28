import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { operationsApi } from "@/lib/operations-api";
import { AuditPage } from "./audit-log";
import { session, view } from "./test-fixtures";

vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
		audit: vi.fn(),
	},
}));

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

function event(seq: number) {
	return {
		seq,
		at: 4102444800 + seq,
		actor: "fixture-actor",
		action: `op.${seq}`,
		namespace: "fixture",
		resource: "r",
	};
}

it("shows audit events newest first and loads older ones with the server's cursor", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.audit).mockImplementation(async (before?: number) =>
		before === undefined
			? { items: [event(9), event(8)], order: "desc" as const, before: 8 }
			: before === 8
				? { items: [event(5)], order: "desc" as const, before: null }
				: Promise.reject(new Error("unexpected cursor")),
	);
	view(<AuditPage />);
	const list = await screen.findByRole("table", { name: "Audit events, newest first" });
	await waitFor(() => expect(list.textContent).toContain("op.9"));
	fireEvent.click(screen.getByRole("button", { name: "Load older events" }));
	await waitFor(() => expect(list.textContent).toContain("op.5"));
	expect(operationsApi.audit).toHaveBeenLastCalledWith(8);
	const actions = [...list.querySelectorAll("tbody tr")].map(
		(row) => row.textContent?.match(/op\.\d/)?.[0],
	);
	expect(actions).toEqual(["op.9", "op.8", "op.5"]);
	expect(screen.queryByRole("button", { name: "Load older events" })).toBeNull();
});

it("keeps loaded audit events when an older page fails, and hides them when a refresh fails", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.audit).mockImplementation(async (before?: number) =>
		before === undefined
			? { items: [event(9)], order: "desc" as const, before: 9 }
			: Promise.reject(new ApiError(503, "down")),
	);
	const { client } = view(<AuditPage />);
	fireEvent.click(await screen.findByRole("button", { name: "Load older events" }));
	expect(await screen.findByText("Older events could not be loaded.")).toBeTruthy();
	expect(screen.getByText(/op\.9/)).toBeTruthy();
	vi.mocked(operationsApi.audit).mockRejectedValue(new ApiError(403, "forbidden"));
	await client.invalidateQueries({ queryKey: ["audit"] });
	expect(await screen.findByText("Audit records unavailable or unauthorized")).toBeTruthy();
	expect(screen.queryByText(/op\.9/)).toBeNull();
});

it("shows marked example events only while records are off", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	vi.mocked(operationsApi.audit).mockRejectedValue(new ApiError(404, "Not Found"));
	view(<AuditPage />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	expect(screen.queryByText(/unavailable or unauthorized/)).toBeNull();
	expect(screen.getByText("Sample")).toBeTruthy();
	expect(screen.getByRole("table", { name: "Example audit events" })).toBeTruthy();
});

it("never fills an empty log with examples", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.audit).mockResolvedValue({ items: [], order: "desc", before: null });
	view(<AuditPage />);
	expect(await screen.findByText("No visible namespace events.")).toBeTruthy();
	expect(screen.queryByText("Sample")).toBeNull();
	expect(screen.queryByText(/!214/)).toBeNull();
});
