import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi } from "@/lib/api";
import { operationsApi, type Session, type WorkflowRequest } from "@/lib/operations-api";
import { SessionBoundary } from "./session-boundary";
import { DraftEditor, PolicyPage, ReviewsPage } from "./workflows";

vi.mock("@/lib/operations-api", () => ({
	operationsApi: {
		session: vi.fn(),
		logout: vi.fn(),
		schemas: vi.fn(),
		list: vi.fn(),
		detail: vi.fn(),
		transition: vi.fn(),
		save: vi.fn(),
		validateJob: vi.fn(),
	},
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { list: vi.fn() },
}));
const session: Session = {
	subject: "fixture-subject",
	csrf: "fixture-csrf",
	mode: "oidc",
	policy_version: "fixture-v1",
	workflows_enabled: true,
	namespaces: ["fixture"],
	permissions: ["access:submit", "access:review"],
	grants: [{ permissions: ["access:submit", "access:review"], namespaces: ["fixture"] }],
};
const item: WorkflowRequest = {
	id: "fixture-request",
	kind: "access",
	namespace: "fixture",
	actor: "fixture-requester",
	status: "pending",
	revision: 1,
	expires: 4102444800,
	body: {
		kind: "access",
		namespace: "fixture",
		title: "Fixture access review",
		justification: "Review-only fixture request",
		spec: {},
		assets: {},
		dataset: "fixture.table",
		scope: "read",
		proposed_change: "",
		intent: "create",
		valid_for_days: 7,
		binding_hash: "fixture-source",
		validation: null,
	},
	history: [],
};
function view(children: ReactNode) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
beforeEach(() => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(catalogApi.list).mockResolvedValue([]);
	vi.mocked(operationsApi.schemas).mockResolvedValue({
		namespaces: ["fixture"],
		databases: { fixture: ["fixture_silver"] },
		tasks: { "fixture-task": { required: ["SOURCE_REF"] } },
		source: "test fixture only",
	});
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("requires sign-in for an expired session without rendering protected children", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(401, "expired"));
	view(
		<SessionBoundary>
			<p>protected payload</p>
		</SessionBoundary>,
	);
	expect(await screen.findByText(/Your session is missing or expired/)).toBeTruthy();
	expect(screen.queryByText("protected payload")).toBeNull();
	expect(screen.getByRole("link", { name: /organizational SSO/ })).toBeTruthy();
});
it("does not substitute an identity on a service failure", async () => {
	vi.mocked(operationsApi.session).mockRejectedValue(new ApiError(503, "store unavailable"));
	view(
		<SessionBoundary>
			<p>protected payload</p>
		</SessionBoundary>,
	);
	expect(await screen.findByText(/No local identity is substituted/)).toBeTruthy();
	expect(screen.queryByText("protected payload")).toBeNull();
});
it("disables draft saving when workflow records are not explicitly enabled", async () => {
	view(<DraftEditor kind="access" session={{ ...session, workflows_enabled: false }} />);
	expect(await screen.findByText(/submission is disabled/)).toBeTruthy();
	expect((screen.getByRole("button", { name: "Save draft" }) as HTMLButtonElement).disabled).toBe(
		true,
	);
});
it("shows a catalog failure without fixture dataset choices", async () => {
	vi.mocked(catalogApi.list).mockRejectedValue(new ApiError(503, "unavailable"));
	view(<DraftEditor kind="access" session={session} />);
	expect(await screen.findByText(/No datasets are substituted/)).toBeTruthy();
	expect(screen.queryByRole("option", { name: "fixture.table" })).toBeNull();
});
it("preserves self-review separation in the UI", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [item], total: 1 });
	vi.mocked(operationsApi.detail).mockResolvedValue({ ...item, actor: session.subject });
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request review" });
	fireEvent.change(screen.getByLabelText("Decision or submission reason"), {
		target: { value: "Reviewed fixture evidence" },
	});
	expect(
		(screen.getByRole("button", { name: "Approve record only" }) as HTMLButtonElement).disabled,
	).toBe(true);
});
it("records an approval without offering execution", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [item], total: 1 });
	vi.mocked(operationsApi.detail).mockResolvedValue(item);
	vi.mocked(operationsApi.transition).mockResolvedValue({ ...item, status: "approved" });
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request review" });
	fireEvent.change(screen.getByLabelText("Decision or submission reason"), {
		target: { value: "Reviewed fixture evidence" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Approve record only" }));
	await waitFor(() =>
		expect(operationsApi.transition).toHaveBeenCalledWith(
			item,
			"approve",
			"Reviewed fixture evidence",
		),
	);
	expect(screen.queryByRole("button", { name: /execute|provision|apply/i })).toBeNull();
});
it("displays a failed state transition instead of optimistic approval", async () => {
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [item], total: 1 });
	vi.mocked(operationsApi.detail).mockResolvedValue(item);
	vi.mocked(operationsApi.transition).mockRejectedValue(
		new ApiError(409, "Source binding changed"),
	);
	view(<ReviewsPage />);
	fireEvent.click(await screen.findByRole("button", { name: /Fixture access review/ }));
	await screen.findByRole("region", { name: "Request review" });
	fireEvent.change(screen.getByLabelText("Decision or submission reason"), {
		target: { value: "Reviewed fixture evidence" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Approve record only" }));
	expect(await screen.findByRole("alert")).toHaveProperty(
		"textContent",
		"Source binding changed",
	);
});
it("distinguishes application policy from real system grants", async () => {
	view(<PolicyPage />);
	expect(await screen.findByText(/fixture-v1/)).toBeTruthy();
	expect(screen.getByText(/not actual database/)).toBeTruthy();
});

it("builds a guided job draft and shows server-validated YAML", async () => {
	const jobSession = {
		...session,
		permissions: ["job:submit"],
		grants: [{ permissions: ["job:submit"], namespaces: ["fixture"] }],
	};
	vi.mocked(operationsApi.validateJob).mockResolvedValue({
		valid: true,
		errors: [],
		yaml: "name: fixture.review_job\n",
		warnings: ["No execution"],
	});
	view(<DraftEditor kind="job" session={jobSession} />);
	await screen.findByRole("option", { name: "fixture" });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	fireEvent.change(screen.getByLabelText("Database folder"), {
		target: { value: "fixture_silver" },
	});
	fireEvent.change(screen.getByLabelText("Job name"), {
		target: { value: "fixture.review_job" },
	});
	fireEvent.change(screen.getByLabelText("Owner"), { target: { value: "fixture-owner" } });
	fireEvent.change(screen.getByLabelText("Task type"), { target: { value: "fixture-task" } });
	fireEvent.change(screen.getByLabelText("Task version"), { target: { value: "1" } });
	fireEvent.change(screen.getByLabelText("Window size"), { target: { value: "1d" } });
	fireEvent.click(screen.getByRole("button", { name: "Validate and preview YAML" }));
	expect(
		await screen.findByText("Schema checks passed; execution is not authorized."),
	).toBeTruthy();
	expect(operationsApi.validateJob).toHaveBeenCalledWith(
		expect.objectContaining({
			kind: "job",
			namespace: "fixture",
			placement_database: "fixture_silver",
			spec: expect.objectContaining({ name: "fixture.review_job" }),
		}),
	);
});

it("saves a selected catalog dataset as a request without claiming a grant", async () => {
	vi.mocked(catalogApi.list).mockResolvedValue([
		{
			id: "fixture.table",
			database: "fixture",
			name: "table",
			namespace: "fixture",
			kind: "table",
			tier: "",
			owner: "",
			description: "Test-only fixture",
			federated: null,
			has_pii: null,
			example: false,
			column_count: 0,
			rows: null,
			producer: null,
		},
	]);
	vi.mocked(operationsApi.save).mockResolvedValue({
		...item,
		actor: session.subject,
		status: "draft",
	});
	view(<DraftEditor kind="access" session={session} />);
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	await screen.findByRole("option", { name: "fixture.table" });
	fireEvent.change(screen.getByLabelText("Dataset"), { target: { value: "fixture.table" } });
	fireEvent.change(screen.getByLabelText("Title"), {
		target: { value: "Fixture dataset request" },
	});
	fireEvent.change(screen.getByLabelText("Justification"), {
		target: { value: "Read-only fixture access justification" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
	expect(await screen.findByText(/Draft saved. Submit it from Change requests/)).toBeTruthy();
	expect(operationsApi.save).toHaveBeenCalledWith(
		expect.objectContaining({ kind: "access", dataset: "fixture.table", scope: "read" }),
		undefined,
	);
});
