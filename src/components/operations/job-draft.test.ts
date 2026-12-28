import { expect, it } from "vitest";
import { checkJob, type Known } from "./job-checks";
import { fillForm, type JobInput, jobFiles, jobSpec, type SourceTable, toYaml } from "./job-draft";
import { TASK_TYPES, typesFromSchemas } from "./job-types";

const type = (name: string) => {
	const found = TASK_TYPES.find((item) => item.name === name);
	if (!found) throw new Error(name);
	return found;
};
const input = (part: Partial<JobInput> = {}): JobInput => ({
	hooks: { sensor: true, expect: true, kafka: false },
	config: {},
	...part,
});
const source: SourceTable = {
	id: "netops_silver.ticket_detail",
	producer: "netops_silver.ticket_detail",
	columns: [
		{ name: "created_date", type: "Date" },
		{ name: "ticket_type", type: "String" },
		{ name: "requester_name", type: "String" },
	],
	pii: ["requester_name"],
};
const known = (part: Partial<Known> = {}): Known => ({
	tables: new Map([[source.id, true]]),
	outputs: new Set(),
	pii: new Map([[source.id, ["requester_name"]]]),
	...part,
});
const state = (checks: ReturnType<typeof checkJob>, name: string) =>
	checks.find((check) => check.name === name)?.state;

it("makes the example job of the design for the preview, without personal data", () => {
	const form = fillForm(input(), type("ch-sql"), "operations", false, source.id);
	const files = jobFiles(form, source);
	expect(Object.keys(files)).toEqual([
		"job.yaml",
		"assets/query.sql",
		"assets/expectations.yaml",
	]);
	expect(files["job.yaml"]).toContain("name: netops_gold.summary_ticket_daily");
	expect(files["job.yaml"]).toContain('interval: "0 22 * * *"');
	expect(files["assets/query.sql"]).toContain("GROUP BY created_date, ticket_type");
	expect(files["assets/query.sql"]).not.toContain("requester_name");
	const checks = checkJob({ files, live: false, type: form.type, known: known() });
	expect(checks.filter((check) => check.state === "bad")).toEqual([]);
	expect(state(checks, "No PII reaches the target")).toBe("ok");
});

it("puts nothing in a draft for a record that the person did not choose", () => {
	const form = fillForm(
		{ hooks: { sensor: false, expect: false, kafka: false }, config: {} },
		type("ch-fetch-rest"),
		"operations",
		true,
		"other.example",
	);
	const text = JSON.stringify(jobSpec(form, null));
	for (const example of ["netops", "example", "https", "daily", "2026", "retry", "MERGE"])
		expect(text).not.toContain(example);
});

it("claims nothing about personal data while the columns are not known", () => {
	const form = fillForm(input(), type("ch-sql"), "operations", false, source.id);
	const files = jobFiles(form, { ...source, pii: null });
	expect(files["assets/query.sql"]).not.toContain("requester_name");
	expect(files["assets/query.sql"]).not.toMatch(/without PII|no PII/);
	const sql = { ...files, "assets/query.sql": `SELECT site FROM ${source.id} FINAL` };
	const check = (part: Partial<Known>) =>
		state(
			checkJob({ files: sql, live: false, type: form.type, known: known(part) }),
			"No PII reaches the target",
		);
	expect(check({ pii: new Map() })).toBe("warn");
	expect(check({ tables: null })).toBe("warn");
	expect(check({})).toBe("ok");
});

it("finds a personal column, SELECT * and a job that is already there", () => {
	const form = fillForm(input(), type("ch-sql"), "operations", false, source.id);
	const files = jobFiles(form, source);
	const run = (sql: string, part: Partial<Known> = {}) =>
		checkJob({
			files: { ...files, "assets/query.sql": sql },
			live: false,
			type: form.type,
			known: known(part),
		});
	const label = "No PII reaches the target";
	expect(state(run(`SELECT requester_name FROM ${source.id}`), label)).toBe("bad");
	expect(state(run(`SELECT * FROM ${source.id}`), label)).toBe("bad");
	const taken = new Set(["netops_gold.summary_ticket_daily"]);
	expect(state(run("SELECT 1", { outputs: taken }), "Job already exists")).toBe("bad");
});

it("reads the JSON of a record draft with the same checks and names a broken file", () => {
	const form = fillForm(
		input({
			cron: "0 22 * * *",
			source: source.id,
			load: "MERGE",
			owner: "team",
			window: "1d",
		}),
		type("ch-sql"),
		"operations",
		true,
		"",
	);
	const files = jobFiles(form, source);
	const good = checkJob({ files, live: true, type: form.type, known: known() });
	expect(good.filter((check) => check.state === "bad")).toEqual([]);
	const broken = checkJob({
		files: { ...files, "job.json": "{oops" },
		live: true,
		type: form.type,
		known: known(),
	});
	expect(broken[0]).toMatchObject({ state: "bad", name: "job.json" });
});

it("takes the task types from the schemas, with a form for one the design does not know", () => {
	const types = typesFromSchemas({
		"new-task": { required: ["SOURCE_REF"] },
		"ch-sql": { required: ["QUERY_ASSET", "NEW_KEY"] },
	});
	expect(types.map((item) => item.name)).toEqual(["ch-sql", "new-task"]);
	expect(types[0].fields.map((field) => field.key)).toEqual(["NEW_KEY"]);
	expect(types[1].fields.map((field) => field.key)).toEqual(["SOURCE_REF"]);
});

it("quotes YAML text that would read as something else", () => {
	expect(toYaml({ a: "yes", b: "1", c: "x: y", on: ["n", "plain"], d: 3, e: false })).toEqual([
		'a: "yes"',
		'b: "1"',
		'c: "x: y"',
		'"on":',
		'  - "n"',
		"  - plain",
		"d: 3",
		"e: false",
	]);
});
