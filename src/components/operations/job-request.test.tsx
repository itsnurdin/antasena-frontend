import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi, jobsApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import { DRAFT_KEYS, operationsApi, type Session } from "@/lib/operations-api";
import { JobRequestPage } from "./job-request";
import { item, session, view } from "./test-fixtures";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
		schemas: vi.fn(),
		jobSource: vi.fn(),
		validateJob: vi.fn(),
		save: vi.fn(),
	},
}));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	catalogApi: { inventory: vi.fn(), table: vi.fn() },
	jobsApi: { list: vi.fn() },
	specsApi: { definition: vi.fn() },
}));
const valid = { valid: true, errors: [], yaml: "name: fixture.review_job\n", warnings: ["No run"] };
beforeEach(() => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	vi.mocked(operationsApi.schemas).mockResolvedValue({
		namespaces: ["fixture"],
		databases: { fixture: ["fixture_silver"] },
		tasks: { "fixture-task": { required: ["SOURCE_REF"] } },
		source: "test fixture only",
	});
	vi.mocked(operationsApi.validateJob).mockResolvedValue(valid);
	vi.mocked(operationsApi.save).mockResolvedValue({
		...item,
		kind: "job",
		body: { ...item.body, validation: valid },
	});
	vi.mocked(catalogApi.inventory).mockResolvedValue({
		items: [],
		coverage: "complete",
		source: "metadata_service",
	});
	vi.mocked(jobsApi.list).mockResolvedValue([]);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const type = (label: string, value: string) =>
	fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function toInput() {
	fireEvent.click(await screen.findByRole("button", { name: /^fixture-task/ }));
	fireEvent.click(button("Next"));
}
function toRecord() {
	fireEvent.click(button("Generate spec"));
	fireEvent.click(button("Verify"));
	fireEvent.click(button("Go to the record"));
}

it("walks through the steps, validates on the server and saves one record", async () => {
	view(<JobRequestPage />);
	await toInput();
	type("Job name", "fixture.review_job");
	type("Owner", "fixture-owner");
	type("Database folder", "fixture_silver");
	type("Cron interval", "0 5 * * *");
	type("Task version", "1");
	type("Window size", "1d");
	type("SOURCE_REF", "a-reference");
	toRecord();
	type("Justification", "Needed for the review");
	fireEvent.click(button("Validate and preview YAML"));
	expect(
		await screen.findByText("Schema checks passed; execution is not authorized."),
	).toBeTruthy();
	fireEvent.click(button("Save record"));
	expect(await screen.findByText(/Record saved. No upstream change was made/)).toBeTruthy();
	const sent = vi.mocked(operationsApi.save).mock.calls[0][0];
	expect(Object.keys(sent).sort()).toEqual([...DRAFT_KEYS].sort());
	expect(sent).toMatchObject({
		kind: "job",
		namespace: "fixture",
		intent: "create",
		placement_database: "fixture_silver",
		spec: {
			name: "fixture.review_job",
			owner: "fixture-owner",
			task: {
				name: "fixture-task",
				config: { SOURCE_REF: "a-reference" },
				window: { size: "1d" },
			},
		},
	});
	// The same draft cannot be recorded twice by a second click.
	expect(button("Save record").disabled).toBe(true);
	type("Title", "Corrected");
	expect(button("Save record").disabled).toBe(false);
	expect(screen.queryByText(/Record saved/)).toBeNull();
	expect(screen.queryByText(/Schema checks passed/)).toBeNull();
	expect(screen.queryByRole("button", { name: /MR/ })).toBeNull();
});

it("sends an empty database folder as null", async () => {
	view(<JobRequestPage />);
	await toInput();
	toRecord();
	fireEvent.click(button("Validate and preview YAML"));
	await screen.findByText(/Schema checks passed/);
	expect(vi.mocked(operationsApi.validateJob).mock.calls[0][0].placement_database).toBeNull();
});

it("names the file that has to be corrected and sends nothing", async () => {
	view(<JobRequestPage />);
	await toInput();
	fireEvent.click(button("Generate spec"));
	type("Editor file job.json", "{oops");
	fireEvent.click(button("Verify"));
	fireEvent.click(button("Go to the record"));
	fireEvent.click(button("Save record"));
	expect(await screen.findByText(/^job.json is not valid JSON/)).toBeTruthy();
	expect(operationsApi.save).not.toHaveBeenCalled();
});

it("drops the generated files and the check as soon as the input changes", async () => {
	view(<JobRequestPage />);
	await toInput();
	fireEvent.click(button("Generate spec"));
	fireEvent.click(button("Verify"));
	expect(button("Go to the record").disabled).toBe(false);
	fireEvent.change(screen.getByLabelText("Editor file job.json"), { target: { value: "{}" } });
	expect(button("Go to the record").disabled).toBe(true);
	fireEvent.click(button("Back"));
	type("Owner", "someone");
	expect(button("Generate spec")).toBeTruthy();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: /Editor & checks/ }).disabled,
	).toBe(true);
});

it("disables validation and save when the namespace is revoked, and keeps the draft", async () => {
	const { client } = view(<JobRequestPage />);
	await toInput();
	type("Owner", "someone");
	toRecord();
	expect(button("Save record").disabled).toBe(false);
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, namespaces: ["other"] });
	await client.invalidateQueries({ queryKey: ["session"] });
	await waitFor(() => expect(button("Save record").disabled).toBe(true));
	expect(button("Validate and preview YAML").disabled).toBe(true);
	expect(screen.getByText(/This draft stays in the namespace fixture/)).toBeTruthy();
	fireEvent.click(button("Save record"));
	expect(operationsApi.save).not.toHaveBeenCalled();
	fireEvent.click(button("Start again in other"));
	expect(screen.getByText(/You cannot submit jobs in other/)).toBeTruthy();
});

it("clears the old database folder when the draft namespace changes", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({
		...session,
		namespaces: ["fixture", "second"],
	});
	vi.mocked(operationsApi.schemas).mockResolvedValue({
		namespaces: ["fixture", "second"],
		databases: { fixture: ["fixture_silver"], second: ["second_silver"] },
		tasks: { "fixture-task": { required: ["SOURCE_REF"] } },
		source: "test fixture only",
	});
	function Menu() {
		const { choose } = useNamespace();
		return ["fixture", "second"].map((name) => (
			<button key={name} type="button" onClick={() => choose(name)}>
				Menu {name}
			</button>
		));
	}
	view(
		<>
			<Menu />
			<JobRequestPage />
		</>,
	);
	await toInput();
	type("Database folder", "fixture_silver");
	fireEvent.click(button("Menu second"));
	fireEvent.click(button("Start again in second"));
	await toInput();
	const folder = screen.getByLabelText<HTMLSelectElement>("Database folder");
	expect(folder.value).toBe("");
	expect([...folder.options].map((option) => option.value)).toEqual(["", "second_silver"]);
	toRecord();
	fireEvent.click(button("Save record"));
	await screen.findByText(/Record saved/);
	expect(vi.mocked(operationsApi.save).mock.calls[0][0]).toMatchObject({
		namespace: "second",
		placement_database: null,
	});
	fireEvent.click(button("Menu fixture"));
});

it("loads an existing job into the editor and records only a real change to it", async () => {
	vi.mocked(operationsApi.jobSource).mockResolvedValue({
		namespace: "fixture",
		spec: { version: 3, name: "fixture.old_job", task: { name: "fixture-task", config: {} } },
		assets: { "main.py": "print(1)" },
		placement_database: "fixture_silver",
		intent: "modify",
	});
	view(<JobRequestPage />);
	await screen.findByRole("button", { name: /^fixture-task/ });
	type("Existing job ID (for modification)", "fixture.old_job");
	fireEvent.click(button("Load authorized Morax job"));
	const editor = await screen.findByLabelText("Editor file job.json");
	expect(screen.getByRole("heading", { name: "Change job" })).toBeTruthy();
	fireEvent.click(button("Verify"));
	fireEvent.click(button("Go to the record"));
	expect(screen.getByText(/No changes yet/)).toBeTruthy();
	expect(button("Save record").disabled).toBe(true);
	fireEvent.click(button("Back"));
	expect(editor).toBeTruthy();
	fireEvent.click(screen.getByRole("tab", { name: "assets/main.py" }));
	type("Editor file assets/main.py", "print(2)");
	fireEvent.click(button("Verify"));
	fireEvent.click(button("Go to the record"));
	fireEvent.click(button("Save record"));
	await screen.findByText(/Record saved/);
	expect(vi.mocked(operationsApi.save).mock.calls[0][0]).toMatchObject({
		intent: "modify",
		placement_database: "fixture_silver",
		assets: { "main.py": "print(2)" },
	});
});

it("reports missing schemas without offering the types of the design", async () => {
	vi.mocked(operationsApi.schemas).mockRejectedValue(new ApiError(503, "down"));
	view(<JobRequestPage />);
	expect(await screen.findByText(/schemas unavailable or unauthorized/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: /^ch-sql/ })).toBeNull();
	expect(button("Next").disabled).toBe(true);
});

it("previews the wizard while records are off, says so, and calls no workflow route", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({ ...session, workflows_enabled: false });
	view(<JobRequestPage />);
	expect(await screen.findByText(/Workflow records are disabled by the operator/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: /^python/ }));
	fireEvent.click(button("Next"));
	expect(screen.getByText("Sample")).toBeTruthy();
	type("Job name", "review_job");
	fireEvent.click(button("Generate spec"));
	expect(screen.getByText("Sample")).toBeTruthy();
	expect(screen.getByLabelText("Editor file job.yaml")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Save record" })).toBeNull();
	expect(operationsApi.schemas).not.toHaveBeenCalled();
	expect(operationsApi.validateJob).not.toHaveBeenCalled();
	expect(operationsApi.save).not.toHaveBeenCalled();
});

it("does not crash on a session with absent fields", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({} as Session);
	view(<JobRequestPage />);
	expect(await screen.findByRole("heading", { name: "Choose a job type" })).toBeTruthy();
});

it("asks before the page is closed only while something is unsaved", async () => {
	view(<JobRequestPage />);
	const leaving = () => {
		const event = new Event("beforeunload", { cancelable: true });
		window.dispatchEvent(event);
		return event.defaultPrevented;
	};
	await toInput();
	expect(leaving()).toBe(false);
	type("Owner", "someone");
	expect(leaving()).toBe(true);
	toRecord();
	fireEvent.click(button("Save record"));
	await screen.findByText(/Record saved/);
	expect(leaving()).toBe(false);
});

it("gives the keyboard back to the button of a request that failed", async () => {
	vi.mocked(operationsApi.validateJob).mockRejectedValue(new ApiError(503, "Morax is down"));
	view(<JobRequestPage />);
	await toInput();
	type("Owner", "someone");
	toRecord();
	const validate = button("Validate and preview YAML");
	validate.focus();
	fireEvent.click(validate);
	// A browser drops the focus of a button that is switched off; happy-dom does not.
	validate.blur();
	await screen.findByText("Morax is down");
	await waitFor(() => expect(document.activeElement).toBe(validate));
});
