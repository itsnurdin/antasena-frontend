import { SQL_TYPE, type TaskType } from "./job-types";

/** What the person typed. Undefined means untouched, so a suggestion still applies. */
export interface JobInput {
	name?: string;
	cron?: string;
	source?: string;
	target?: string;
	load?: string;
	owner?: string;
	dependency?: "internal" | "table" | "http";
	hooks: { sensor: boolean; expect: boolean; kafka: boolean };
	notify?: string;
	/** Per task type, so switching types keeps what was typed. */
	config: Record<string, Record<string, string>>;
	start?: string;
	version?: string;
	window?: string;
	folder?: string;
}

/** The table a job reads, as far as the catalog and the definition could be read. */
export interface SourceTable {
	id: string;
	/** Id of the job that writes it, when the catalog knows one. */
	producer: string | null;
	columns: { name: string; type: string }[] | null;
	/** Null while it is not known which columns are personal data. */
	pii: string[] | null;
}

/** The form with its suggestions filled in. */
export interface JobForm {
	namespace: string;
	/** True when the result can become a record: then only typed values are used. */
	live: boolean;
	type: TaskType;
	name: string;
	cron: string;
	source: string;
	target: string;
	load: string;
	owner: string;
	dependency: "internal" | "table" | "http";
	hooks: JobInput["hooks"];
	notify: string;
	config: Record<string, string>;
	start: string;
	version: string;
	window: string;
}

export const SCHEDULES = [
	["0 22 * * *", "Daily 05:00 WIB"],
	["0 22 * * 0", "Monday 05:00 WIB"],
	["0 */6 * * *", "Every 6 hours"],
] as const;

export const NAME_PREFIX = /^(detail_|dimension_|summary_|federated_)/;

export const isWeekly = (cron: string) => / \* [0-6]$/.test(cron);
export const isSixHourly = (cron: string) => cron.includes("*/6");

const TIER = /_?(bronze|silver|gold)$/;
export const tierOf = (database: string) => TIER.exec(database)?.[1] ?? "";
export const domainOf = (id: string) => id.split(".")[0].replace(TIER, "");

/** A name for the result of `source` on this schedule. */
function suggestedName(source: string, cron: string) {
	const short = (source.split(".")[1] ?? "").replace(
		/^(detail|dimension|summary|federated)_|_detail$/g,
		"",
	);
	const every = isWeekly(cron)
		? "weekly"
		: isSixHourly(cron)
			? "6h"
			: /^\S+ \d+ \* \* \*$/.test(cron)
				? "daily"
				: "";
	return ["summary", short, every].filter(Boolean).join("_");
}

/**
 * Fills the untouched fields. The local preview shows the design's example values; a draft that
 * can be recorded gets nothing the person did not choose, apart from a name made of the source.
 */
export function fillForm(
	input: JobInput,
	type: TaskType,
	namespace: string,
	live: boolean,
	exampleSource: string,
): JobForm {
	const source = input.source ?? (live ? "" : exampleSource);
	const cron = input.cron ?? (live ? "" : SCHEDULES[0][0]);
	const domain = domainOf(source);
	const suggested = source ? suggestedName(source, cron) : "";
	const target = suggested ? `${domain}_gold.${suggested}` : "";
	const typed = input.config[type.name] ?? {};
	return {
		namespace,
		live,
		type,
		source,
		cron,
		name: input.name ?? (!live ? suggested : type.name === SQL_TYPE ? target : ""),
		target: input.target ?? target,
		load: input.load ?? (live ? "" : "MERGE"),
		owner: input.owner ?? (live || !domain ? "" : `${domain}-team / data-eng / senior-de`),
		dependency: input.dependency ?? "internal",
		hooks: input.hooks,
		notify: input.notify ?? "",
		config: Object.fromEntries(
			type.fields.map((field) => [
				field.key,
				typed[field.key] ?? (live ? "" : field.example.replaceAll("$ns", domain)),
			]),
		),
		start: input.start ?? (live ? "" : "2026-10-01"),
		version: input.version ?? (live ? "" : "1"),
		window: input.window ?? "",
	};
}

/** `[database, name]` of the job. A name with a dot is taken as it is. */
export function jobName(form: JobForm): [string, string] {
	const full =
		form.name.includes(".") && form.live
			? form.name
			: form.type.name === SQL_TYPE
				? form.target
				: form.type.output && !(form.live && form.name)
					? `${form.config.OUTPUT_DATABASE ?? ""}.${form.config.OUTPUT_TABLE ?? ""}`
					: form.live
						? form.name
						: `${domainOf(form.source)}_gold.${form.name || "job"}`;
	const dot = full.indexOf(".");
	return dot < 0 ? ["", full] : [full.slice(0, dot), full.slice(dot + 1)];
}

/** A JSON value typed into a text field stays an object, as the schema wants it. */
function configValue(text: string): unknown {
	if (!/^\s*[[{]/.test(text)) return text;
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

function windowOf(form: JobForm): Record<string, string> {
	// The presets are per namespace and differ, so a draft for a record names its own window.
	if (form.live) return { size: form.window };
	const location = "Asia/Jakarta";
	if (isWeekly(form.cron)) return { preset: "weekly_last_full_week", location };
	if (isSixHourly(form.cron)) return { size: "6h", shift_by: "-6h", truncate_to: "h", location };
	return { preset: "daily_yesterday", location };
}

function hooksOf(form: JobForm, database: string, table: string) {
	const [sourceDatabase, sourceTable] = form.source.split(".");
	const hook = (name: string, config: Record<string, string>) => ({ name, version: "1", config });
	return [
		form.hooks.sensor && form.type.source && form.source
			? hook("ch-sensor", {
					MODE: "has_data",
					TARGET_DATABASE: sourceDatabase,
					TARGET_TABLE: sourceTable ?? "",
					FAIL_ON: "empty",
				})
			: null,
		form.hooks.expect && form.type.output
			? hook("ch-expectations", {
					EXPECTATIONS_ASSET: "expectations.yaml",
					TARGET_DATABASE: database,
					TARGET_TABLE: table,
				})
			: null,
		form.hooks.kafka
			? hook("ch-publish-kafka", {
					KAFKA_TOPIC: "(enter topic)",
					PROTO_NAME: "(enter proto name)",
				})
			: null,
	].filter((item) => item !== null);
}

function dependenciesOf(form: JobForm, producer: string | null) {
	if (!form.type.source) return [];
	if (form.dependency === "http")
		return [
			{
				http: {
					name: "http_source",
					url: "http://(enter endpoint)",
					params: { window_start: "{{.DSTART}}" },
				},
			},
		];
	const job = producer ?? (form.live ? null : form.source);
	return job ? [{ job, type: "on_success" }] : [];
}

/** The job in the shape of `job.yaml`, version 3. */
export function jobSpec(form: JobForm, source: SourceTable | null): Record<string, unknown> {
	const [database, table] = jobName(form);
	const isSql = form.type.name === SQL_TYPE;
	const [outDatabase, outTable = ""] = form.target.split(".");
	const hooks = hooksOf(form, isSql ? outDatabase : database, isSql ? outTable : table);
	const dependencies = dependenciesOf(form, source?.producer ?? null);
	const labels = Object.fromEntries(
		Object.entries({ domain: domainOf(database), tier: tierOf(database) }).filter(
			([, value]) => value,
		),
	);
	return {
		version: 3,
		name: database ? `${database}.${table}` : table,
		owner: form.owner.split("/")[0].trim(),
		...(isSql && form.source && !form.live
			? { description: `${form.name}: data from ${form.source}.` }
			: {}),
		schedule: { start_date: form.start, interval: form.cron },
		behavior: {
			depends_on_past: false,
			...(form.live
				? {}
				: {
						catch_up: false,
						retry: { count: 2, delay: "15m", exponential_backoff: false },
					}),
			...(form.notify
				? { notify: [{ on: "failure", channels: [form.notify], severity: "CRITICAL" }] }
				: {}),
		},
		...(Object.keys(labels).length ? { labels } : {}),
		task: {
			name: form.type.name,
			version: form.version,
			config: {
				...(isSql
					? {
							OUTPUT_DATABASE: outDatabase,
							OUTPUT_TABLE: outTable,
							LOAD_METHOD: form.load,
							QUERY_ASSET: "query.sql",
							INSERT_DEDUPLICATION_TOKEN_TEMPLATE: `${outTable}-{{.DSTART}}`,
						}
					: {}),
				...Object.fromEntries(
					Object.entries(form.config).map(([key, value]) => [key, configValue(value)]),
				),
			},
			window: windowOf(form),
		},
		...(hooks.length ? { hooks } : {}),
		...(dependencies.length ? { dependencies } : {}),
	};
}

/** Columns to select and to group by, without personal data. */
function queryOf(form: JobForm, source: SourceTable | null, copy: boolean) {
	const pii = source?.pii ?? null;
	const columns =
		source?.columns && pii
			? source.columns.filter((c) => !pii.includes(c.name) && /^\w+$/.test(c.name))
			: null;
	const date = columns?.find((c) => /^Date/.test(c.type));
	const day = date && (date.type === "Date" ? date.name : `toDate(${date.name})`);
	const where = !columns
		? ""
		: day
			? `\nWHERE ${day} >= toDate('{{.DSTART}}') AND ${day} ${isSixHourly(form.cron) ? "<=" : "<"} toDate('{{.DEND}}')`
			: "\n-- source has no date column: read in full every run";
	if (!columns)
		return {
			where,
			group: [],
			select: ["(write the columns)"],
			note: "\n-- the columns or their privacy class could not be read, so none are listed",
		};
	if (copy || /\.(detail|dimension)_/.test(form.target))
		return { where, group: [], select: columns.map((c) => c.name), note: "" };
	const alias =
		date &&
		(date.type === "Date"
			? date.name
			: `${date.name.replace(/_at$|_ts$/, "").replace(/^_/, "")}_date`);
	const groups = columns
		.filter(
			(c) =>
				c !== date &&
				c.type.includes("String") &&
				!/(^|_)id$|^(code|subject|title|status)$/.test(c.name),
		)
		.slice(0, 2)
		.map((c) => c.name);
	const as = (name: string) => {
		const lower = name.toLowerCase();
		return name === lower ? name : `${name} AS ${lower}`;
	};
	return {
		where,
		group: [...(alias ? [alias] : []), ...groups.map((name) => name.toLowerCase())],
		select: [
			...(alias ? [alias === day ? alias : `${day} AS ${alias}`] : []),
			...groups.map(as),
			`count() AS total_${form.source.includes("ticket") ? "ticket" : "row"}`,
		],
		note: "",
	};
}

function sqlTransform(form: JobForm, source: SourceTable | null) {
	const { select, where, group, note } = queryOf(form, source, false);
	const what = note ? "query" : group.length ? "summary" : "copy without PII columns";
	const columns =
		form.load === "MERGE"
			? [...select, "toDateTime('{{.EXECUTION_TIME}}') AS _ingest_ts"]
			: select;
	return `-- ${form.name}: ${what} from ${form.source}${note}
-- one INSERT ... SELECT statement into ${form.target}, window macros rendered at compile time
INSERT INTO ${form.target}
SELECT
  ${columns.join(",\n  ")}
FROM ${form.source} FINAL${where}${group.length ? `\nGROUP BY ${group.join(", ")}` : ""}`;
}

function sqlExport(form: JobForm, source: SourceTable | null) {
	const { select, where, note } = queryOf(form, source, true);
	return `-- source: ${form.source}${note || ", no PII columns"}
SELECT
  ${select.join(",\n  ")}
FROM ${form.source} FINAL${where}`;
}

function expectations(form: JobForm, source: SourceTable | null) {
	const { group, select, note } = queryOf(form, source, false);
	const grain = group.length ? group.join(", ") : (select[0].split(" AS ").pop() ?? "");
	return `# sample: assets/expectations.yaml (hook ch-expectations); official shape: schemas/dvalin/expectations.json
checks:
  - name: not_empty
    sql: "SELECT count() > 0 FROM {target}"${
		form.type.name === SQL_TYPE && !note
			? `
  - name: no_duplicate_grain
    sql: "SELECT count() = uniqExact(${grain}) FROM {target} FINAL"`
			: ""
	}`;
}

/** The asset files next to the job, by flat file name. */
function jobAssets(form: JobForm, source: SourceTable | null): Record<string, string> {
	const checks: Record<string, string> =
		form.type.output && (!form.live || form.hooks.expect)
			? { "expectations.yaml": expectations(form, source) }
			: {};
	switch (form.type.name) {
		case SQL_TYPE:
			return { "query.sql": form.source ? sqlTransform(form, source) : "", ...checks };
		case "ch-export-email":
			return {
				"attachment.sql": form.source ? sqlExport(form, source) : "",
				"body.html": "<p>The report is attached.</p>",
			};
		case "python":
			return {
				"main.py": "# custom logic in a controlled image\n",
				"requirements.txt": "",
			};
	}
	if (form.type.kind === "export")
		return { "query.sql": form.source ? sqlExport(form, source) : "" };
	return checks;
}

const PLAIN = /^[A-Za-z_][\w.-]*$/;
const WORD = /^(true|false|null|yes|no|on|off|y|n)$/i;
const text = (value: string) =>
	PLAIN.test(value) && !WORD.test(value) ? value : JSON.stringify(value);

/** Block YAML of a spec, for reading. The record is made from the spec itself, never from this. */
export function toYaml(value: unknown, indent = ""): string[] {
	if (Array.isArray(value))
		return value.flatMap((item) => {
			if (typeof item !== "object" || item === null) return `${indent}- ${scalar(item)}`;
			const [first, ...rest] = toYaml(item, `${indent}  `);
			return [`${indent}- ${first.trimStart()}`, ...rest];
		});
	return Object.entries(value as Record<string, unknown>).flatMap(([name, item]) => {
		const key = `${indent}${WORD.test(name) ? JSON.stringify(name) : name}:`;
		if (name === "description") return [`${key} >`, `${indent}  ${item}`];
		if (typeof item !== "object" || item === null) return `${key} ${scalar(item)}`;
		if (!Object.keys(item).length) return `${key} ${JSON.stringify(item)}`;
		return [key, ...toYaml(item, `${indent}  `)];
	});
}
const scalar = (value: unknown) => (typeof value === "string" ? text(value) : String(value));

/** Comments the design writes beside a line of the example `job.yaml`. */
const NOTES: [RegExp, string][] = [
	[/^ {2}start_date: .*/, "   # must be in the past (K-AF-28)"],
	[/^ {2}interval: .*/, "   # UTC"],
	[/^ {2}- name: ch-sensor$/, "           # before the task: wait for upstream data"],
	[/^ {2}- name: ch-expectations$/, "     # after the task: check the result table's quality"],
	[/^ {2}- name: ch-publish-kafka$/, "    # after the task: announce the result"],
];

/** The spec file the editor shows: the exact JSON that is sent, or the YAML of the preview. */
export const specFile = (live: boolean) => (live ? "job.json" : "job.yaml");

export function jobFiles(form: JobForm, source: SourceTable | null): Record<string, string> {
	const spec = jobSpec(form, source);
	const [database, table] = jobName(form);
	const yaml = () =>
		[
			`# jobs/${form.namespace}/${database}/${table}/job.yaml`,
			`# shape follows jobs/_example in morax; official schema: schemas/dvalin/task-config/${form.type.name}.json`,
			...toYaml(spec).map(
				(line) => line + (NOTES.find(([pattern]) => pattern.test(line))?.[1] ?? ""),
			),
		].join("\n");
	return {
		[specFile(form.live)]: form.live ? JSON.stringify(spec, null, 2) : yaml(),
		...assetFiles(jobAssets(form, source)),
	};
}

export const ASSET_DIR = "assets/";

export const assetFiles = (assets: Record<string, string>) =>
	Object.fromEntries(Object.entries(assets).map(([name, body]) => [ASSET_DIR + name, body]));

/** The assets of a set of editor files, by the flat names the backend wants. */
export const assetsOf = (files: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(files)
			.filter(([name]) => name.startsWith(ASSET_DIR))
			.map(([name, body]) => [name.slice(ASSET_DIR.length), body]),
	);

/** The spec typed into the editor. Throws with a message for the reader. */
export function readSpec(body: string): Record<string, unknown> {
	let parsed: unknown;
	try {
		parsed = JSON.parse(body);
	} catch (error) {
		throw new Error(`job.json is not valid JSON: ${(error as Error).message}`);
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
		throw new Error('job.json must be a JSON object, such as {"key": "value"}');
	return parsed as Record<string, unknown>;
}
