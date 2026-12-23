import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi } from "@/lib/api";
import { operationsApi, type Session, type WorkflowRequest } from "@/lib/operations-api";
import { PolicyPage } from "./profile";
import { AuditPage, DraftEditor, ReviewsPage, WorkflowPage } from "./workflows";

vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
		logout: vi.fn(),
		schemas: vi.fn(),
		list: vi.fn(),
		detail: vi.fn(),
		save: vi.fn(),
		audit: vi.fn(),
		validateJob: vi.fn(),
	},
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { list: vi.fn() },
}));
const session: Session = {
	person_id: "fixture-person",
	email: "fixture@example.test",
	display_name: "Fixture Person",
	permissions: ["access:submit", "job:submit", "metadata:submit"],
	namespaces: ["fixture"],
	access_expires_at: null,
	auth_mode: "oidc",
	workflows_enabled: true,
};
const item: WorkflowRequest = {
	id: "fixture-request",
	kind: "access",
	namespace: "fixture",
	actor: "fixture-requester",
	status: "recorded",
	revision: 1,
	created_at: 4102444800,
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
		placement_database: null,
		validation: null,
	},
	applied: false,
	execution: "disabled",
	note: "Record only, not applied. Fixture note from the server.",
};
function view(children: ReactNode) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return {
		...render(children, {
			wrapper: ({ children }) => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		}),
		client,
	};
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

it("disables record saving when workflow records are not explicitly enabled", async () => {
	view(<DraftEditor kind="access" session={{ ...session, workflows_enabled: false }} />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	expect(
		(screen.getByRole("button", { name: "Save record" }) as HTMLButtonElement).disabled,
	).toBe(true);
});
it("shows a catalog failure without fixture dataset choices", async () => {
	vi.mocked(catalogApi.list).mockRejectedValue(new ApiError(503, "unavailable"));
	view(<DraftEditor kind="access" session={session} />);
	expect(await screen.findByText(/No datasets are substituted/)).toBeTruthy();
	expect(screen.queryByRole("option", { name: "fixture.table" })).toBeNull();
});
it("offers only namespaces where the person holds the submit permission", async () => {
	view(
		<DraftEditor
			kind="access"
			session={{ ...session, namespaces: ["fixture", "other"], permissions: ["job:submit"] }}
		/>,
	);
	await screen.findByLabelText("Namespace");
	expect(screen.queryByRole("option", { name: "fixture" })).toBeNull();
	cleanup();
	view(<DraftEditor kind="access" session={{ ...session, namespaces: ["fixture", "other"] }} />);
	expect(await screen.findByRole("option", { name: "other" })).toBeTruthy();
});
it("does not crash on a session with absent fields", async () => {
	view(<DraftEditor kind="access" session={{} as Session} />);
	expect(await screen.findByLabelText("Namespace")).toBeTruthy();
	cleanup();
	vi.mocked(operationsApi.session).mockResolvedValue({} as Session);
	view(<PolicyPage />);
	expect(await screen.findByText(/not actual database/)).toBeTruthy();
});
it("has no validity input: a record has no expiry, the backend refuses the field", async () => {
	view(<DraftEditor kind="access" session={session} />);
	await screen.findByLabelText("Namespace");
	expect(screen.queryByLabelText(/validity/i)).toBeNull();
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
it("distinguishes application policy from real system grants", async () => {
	view(<PolicyPage />);
	expect(await screen.findByText(/not actual database/)).toBeTruthy();
	expect(await screen.findByText(/job:submit/)).toBeTruthy();
	expect(screen.getByText(/fixture/)).toBeTruthy();
});

it("builds a guided job draft and shows server-validated YAML, without validity or revision", async () => {
	vi.mocked(operationsApi.validateJob).mockResolvedValue({
		valid: true,
		errors: [],
		yaml: "name: fixture.review_job\n",
		warnings: ["No execution"],
	});
	view(<DraftEditor kind="job" session={session} />);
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
	const sent = vi.mocked(operationsApi.validateJob).mock.calls[0][0] as unknown as Record<
		string,
		unknown
	>;
	expect(sent).not.toHaveProperty("valid_for_days");
	expect(sent).not.toHaveProperty("revision");
});

it("saves a selected catalog dataset as a record without claiming a grant", async () => {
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
	vi.mocked(operationsApi.save).mockResolvedValue(item);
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
	fireEvent.click(screen.getByRole("button", { name: "Save record" }));
	expect(await screen.findByText(/Record saved. No upstream change was made/)).toBeTruthy();
	expect(operationsApi.save).toHaveBeenCalledTimes(1);
	const args = vi.mocked(operationsApi.save).mock.calls[0];
	expect(args).toHaveLength(1);
	expect(args[0]).toEqual(
		expect.objectContaining({ kind: "access", dataset: "fixture.table", scope: "read" }),
	);
	expect(args[0]).not.toHaveProperty("valid_for_days");
	expect(args[0]).not.toHaveProperty("revision");
	expect(screen.getByText(/Applied: no/)).toBeTruthy();
});

it("says the workflow records are disabled by the operator, not 'unavailable or unauthorized'", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(404, "Not Found"));
	vi.mocked(operationsApi.audit).mockRejectedValue(new ApiError(404, "Not Found"));
	view(<ReviewsPage />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	expect(screen.queryByText(/unavailable or unauthorized/)).toBeNull();
	cleanup();
	view(<AuditPage />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	expect(screen.queryByText(/unavailable or unauthorized/)).toBeNull();
	cleanup();
	view(<DraftEditor kind="job" session={{ ...session, workflows_enabled: false }} />);
	await screen.findByText(/Workflow records are disabled by the operator/);
	expect(screen.queryByText(/schemas unavailable or unauthorized/)).toBeNull();
	expect(operationsApi.schemas).not.toHaveBeenCalled();
});
it("still reports a real failure when workflow records are enabled", async () => {
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view(<ReviewsPage />);
	expect(await screen.findByText(/Requests unavailable or unauthorized/)).toBeTruthy();
});
it("sends an empty database folder as null", async () => {
	vi.mocked(operationsApi.validateJob).mockResolvedValue({
		valid: true,
		errors: [],
		yaml: "x",
		warnings: [],
	});
	view(<DraftEditor kind="job" session={session} />);
	await screen.findByRole("option", { name: "fixture" });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	fireEvent.click(screen.getByRole("button", { name: "Validate and preview YAML" }));
	await screen.findByText(/Schema checks passed/);
	expect(vi.mocked(operationsApi.validateJob).mock.calls[0][0].placement_database).toBeNull();
});

it("clears the old database folder when the draft namespace changes", async () => {
	vi.mocked(operationsApi.schemas).mockResolvedValue({
		namespaces: ["fixture", "other"],
		databases: { fixture: ["fixture_silver"], other: ["other_gold"] },
		tasks: {},
		source: "fixture",
	});
	view(<DraftEditor kind="job" session={{ ...session, namespaces: ["fixture", "other"] }} />);
	await screen.findByRole("option", { name: "other" });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	const folder = screen.getByLabelText("Database folder") as HTMLSelectElement;
	fireEvent.change(folder, { target: { value: "fixture_silver" } });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "other" } });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	expect(folder.value).toBe("");
});

it("disables validation and save when the selected namespace is revoked", async () => {
	const { rerender } = view(<DraftEditor kind="job" session={session} />);
	await screen.findByRole("option", { name: "fixture" });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	const validate = screen.getByRole<HTMLButtonElement>("button", {
		name: "Validate and preview YAML",
	});
	const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save record" });
	expect(validate.disabled).toBe(false);
	expect(screen.getByRole("option", { name: "fixture_silver" })).toBeTruthy();
	rerender(<DraftEditor kind="job" session={{ ...session, namespaces: [] }} />);
	expect(validate.disabled).toBe(true);
	expect(save.disabled).toBe(true);
	expect(screen.queryByRole("option", { name: "fixture_silver" })).toBeNull();
	fireEvent.click(validate);
	fireEvent.click(save);
	expect(operationsApi.validateJob).not.toHaveBeenCalled();
	expect(operationsApi.save).not.toHaveBeenCalled();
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

it("replaces the form with a next step when records are switched off", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	view(<WorkflowPage kind="access" />);
	expect(await screen.findByText(/Access is decided in the RBAC repository/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Save record" })).toBeNull();
});

it("lists a record without a readable time instead of failing", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.list).mockResolvedValue({
		items: [{ ...request("r1", "Undated"), created_at: undefined as unknown as number }],
		total: 1,
		execution: "disabled",
	});
	view(<ReviewsPage />);
	expect(await screen.findByRole("button", { name: "Undated" })).toBeTruthy();
	expect(screen.getByRole("table", { name: "Recorded requests" }).textContent).toContain("—");
	expect(screen.queryByText(/Invalid Date/)).toBeNull();
});

it("withdraws a validation result and a saved record as soon as the draft is edited", async () => {
	vi.mocked(operationsApi.validateJob).mockResolvedValue({
		valid: true,
		errors: [],
		yaml: "x",
		warnings: [],
	});
	vi.mocked(operationsApi.save).mockResolvedValue(item);
	view(<DraftEditor kind="job" session={session} />);
	await screen.findByRole("option", { name: "fixture" });
	expect(screen.getByText("Choose a namespace to continue.")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	fireEvent.click(screen.getByRole("button", { name: "Validate and preview YAML" }));
	await screen.findByText(/Schema checks passed/);
	fireEvent.change(screen.getByLabelText("Owner"), { target: { value: "someone" } });
	expect(screen.queryByText(/Schema checks passed/)).toBeNull();

	const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save record" });
	fireEvent.click(save);
	await screen.findByText(/Record saved/);
	// The same draft cannot be recorded twice by a second click.
	expect(save.disabled).toBe(true);
	fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Corrected" } });
	expect(save.disabled).toBe(false);
	expect(screen.queryByText(/Record saved/)).toBeNull();
});

it("does not keep a dataset of the namespace chosen before", async () => {
	const dataset = (id: string, namespace: string) =>
		({ id, namespace }) as Awaited<ReturnType<typeof catalogApi.list>>[number];
	vi.mocked(catalogApi.list).mockResolvedValue([
		dataset("a.one", "fixture"),
		dataset("b.two", "other"),
	]);
	vi.mocked(operationsApi.save).mockResolvedValue(item);
	view(<DraftEditor kind="access" session={{ ...session, namespaces: ["fixture", "other"] }} />);
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	await screen.findByRole("option", { name: "a.one" });
	fireEvent.change(screen.getByLabelText("Dataset"), { target: { value: "a.one" } });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "other" } });
	fireEvent.click(screen.getByRole("button", { name: "Save record" }));
	await screen.findByText(/Record saved/);
	expect(vi.mocked(operationsApi.save).mock.calls[0][0].dataset).toBeNull();
});

it("names the JSON box that has to be corrected and sends nothing", async () => {
	view(<DraftEditor kind="job" session={session} />);
	await screen.findByRole("option", { name: "fixture" });
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	fireEvent.change(screen.getByLabelText(/^Assets/), { target: { value: "{oops" } });
	fireEvent.click(screen.getByRole("button", { name: "Save record" }));
	expect(await screen.findByText(/^Assets is not valid JSON/)).toBeTruthy();
	expect(operationsApi.save).not.toHaveBeenCalled();
});

it("asks before the page is closed only while something is unsaved", async () => {
	vi.mocked(operationsApi.save).mockResolvedValue(item);
	view(<DraftEditor kind="access" session={session} />);
	const leaving = () => {
		const event = new Event("beforeunload", { cancelable: true });
		window.dispatchEvent(event);
		return event.defaultPrevented;
	};
	expect(leaving()).toBe(false);
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	expect(leaving()).toBe(true);
	fireEvent.click(screen.getByRole("button", { name: "Save record" }));
	await screen.findByText(/Record saved/);
	expect(leaving()).toBe(false);
});
