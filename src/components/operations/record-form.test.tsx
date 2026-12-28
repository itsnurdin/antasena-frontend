import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi } from "@/lib/api";
import { operationsApi, type Session, type WorkflowRequest } from "@/lib/operations-api";
import { AccessRequestPage } from "./access-request";
import { MetadataChangePage } from "./metadata-change";
import { DraftEditor } from "./record-form";
import { item, session, view } from "./test-fixtures";

vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
		list: vi.fn(),
		save: vi.fn(),
	},
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { list: vi.fn() },
}));
beforeEach(() => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [], total: 0, execution: "disabled" });
	vi.mocked(catalogApi.list).mockResolvedValue([]);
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

it("has no validity input: a record has no expiry, the backend refuses the field", async () => {
	view(<DraftEditor kind="access" session={session} />);
	await screen.findByLabelText("Namespace");
	expect(screen.queryByLabelText(/validity/i)).toBeNull();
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

it("does not crash on a session with absent fields", async () => {
	view(<DraftEditor kind="access" session={{} as Session} />);
	expect(await screen.findByLabelText("Namespace")).toBeTruthy();
});

it("says so when a draft was edited while it was being saved", async () => {
	let finish: (value: WorkflowRequest) => void = () => {};
	vi.mocked(operationsApi.save).mockReturnValue(
		new Promise((resolve) => {
			finish = resolve;
		}),
	);
	view(<DraftEditor kind="access" session={session} />);
	fireEvent.change(screen.getByLabelText("Namespace"), { target: { value: "fixture" } });
	fireEvent.click(screen.getByRole("button", { name: "Save record" }));
	fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Later title" } });
	finish(item);
	expect(await screen.findByText(/saved without your latest edits/)).toBeTruthy();
	expect(
		(screen.getByRole("button", { name: "Save record" }) as HTMLButtonElement).disabled,
	).toBe(false);
});

it("offers an example form that sends nothing while records are switched off", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	view(<AccessRequestPage />);
	expect(await screen.findByText(/Access is decided in the RBAC repository/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Save record" })).toBeNull();
	expect(await screen.findAllByText("Sample")).toHaveLength(2);
	fireEvent.click(screen.getByRole("button", { name: "Send request" }));
	expect(operationsApi.save).not.toHaveBeenCalled();
	cleanup();
	view(<MetadataChangePage />);
	expect(await screen.findByText(/open a merge request in Morax/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Save record" })).toBeNull();
});

it("records only catalog datasets, and keeps the draft while another system is shown", async () => {
	view(<AccessRequestPage />);
	const title = await screen.findByLabelText("Title");
	fireEvent.change(title, { target: { value: "Read the fixture" } });
	fireEvent.change(screen.getByLabelText("System"), { target: { value: "Airflow" } });
	expect(screen.getByRole("button", { name: "Send request" })).toBeTruthy();
	expect(screen.getByText(/Nothing is sent from this form/)).toBeTruthy();
	const systems = screen.getAllByLabelText("System");
	expect(document.activeElement).toBe(systems[systems.length - 1]);
	fireEvent.change(systems[systems.length - 1], { target: { value: "ClickHouse" } });
	expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Read the fixture");
	expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
	expect(document.activeElement).toBe(screen.getByLabelText("System"));
});

it("says that recorded requests could not be read, which is not the same as none", async () => {
	vi.mocked(operationsApi.list).mockRejectedValue(new ApiError(503, "down"));
	view(<AccessRequestPage />);
	expect(await screen.findByText("Requests unavailable or unauthorized")).toBeTruthy();
	expect(screen.queryByText(/No access request/)).toBeNull();
	cleanup();
	vi.mocked(operationsApi.list).mockResolvedValue({ items: [], total: 0, execution: "disabled" });
	view(<AccessRequestPage />);
	expect(await screen.findByText("No access request visible to you.")).toBeTruthy();
});
