import { isWeekly, readSpec, specFile } from "./job-draft";
import { SQL_TYPE, type TaskType } from "./job-types";

export interface Check {
	state: "ok" | "warn" | "bad";
	name: string;
	detail: string;
}

/** What the platform is known to hold. Null: it could not be read, so nothing is claimed. */
export interface Known {
	/** Table id to "does it hold personal data", null when the catalog does not say. */
	tables: ReadonlyMap<string, boolean | null> | null;
	/** Tables some job already writes. */
	outputs: ReadonlySet<string> | null;
	/** Personal data columns of the tables whose definition was read. */
	pii: ReadonlyMap<string, readonly string[]>;
}

const literal = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * First checks in the browser, on the text of the editor, so YAML and JSON read the same. They
 * advise; what decides is the backend, and then the checks of Morax.
 */
export function checkJob({
	files,
	live,
	type,
	changing = false,
	known,
}: {
	files: Record<string, string>;
	live: boolean;
	type: TaskType;
	/** A change to an existing job keeps its name and may overwrite its spec. */
	changing?: boolean;
	known: Known;
}): Check[] {
	const spec = files[specFile(live)] ?? "";
	const checks: Check[] = [];
	const add = (state: Check["state"], name: string, detail: string) =>
		checks.push({ state, name, detail });
	const line = (key: string, rest: string) => new RegExp(`^\\s*"?${key}"?:${rest}`, "m");
	const has = (key: string) => line(key, "").test(spec);
	const value = (key: string) => line(key, '\\s*"?([^"\\s,]+)').exec(spec)?.[1] ?? "";
	if (live) {
		try {
			readSpec(spec);
			add("ok", "job.json", "valid JSON");
		} catch (error) {
			add("bad", "job.json", (error as Error).message);
		}
	}
	for (const key of ["name", "owner", "schedule"]) {
		const filled = key === "schedule" ? has(key) : Boolean(value(key));
		add(filled ? "ok" : "bad", `Schema: ${key}`, filled ? "present" : "required");
	}
	const name = value("name");
	const cron = /"?interval"?:\s*"([^"]+)"/.exec(spec)?.[1] ?? "";
	const plain = live ? spec : spec.replace(/#.*$/gm, "");
	const table = value("OUTPUT_TABLE");
	const target = `${value("OUTPUT_DATABASE")}.${table}`;
	if (type.output) {
		const sheet = type.name === "ch-gsheet";
		const good = sheet
			? table.startsWith("federated_")
			: /^(detail_|dimension_|summary_|federated_)/.test(table);
		add(
			good ? "ok" : changing ? "warn" : "bad",
			"Target naming",
			good
				? target
				: changing
					? "old name without prefix, kept. Renaming means a new table"
					: sheet
						? "Google Sheet data needs the prefix federated_"
						: "prefix must be detail_, dimension_, summary_, federated_",
		);
		add(
			name === target ? "ok" : changing ? "warn" : "bad",
			"name = <database>.<table>",
			name === target ? "matches OUTPUT_DATABASE.OUTPUT_TABLE" : "name must equal the target",
		);
		const exists = known.tables?.has(target) || known.outputs?.has(target);
		add(
			exists ? "ok" : "warn",
			"Target table",
			exists
				? "already exists"
				: known.tables
					? "not in the catalog you can read. Create it first in Table definitions, or the first run fails"
					: "could not check: the catalog did not load",
		);
		if (!changing && known.outputs?.has(name))
			add(
				"bad",
				"Job already exists",
				"load that job and change it, so the old spec is not overwritten",
			);
	} else {
		const good = /^[a-z_0-9]+\.[a-z_0-9]+$/.test(name);
		add(good ? "ok" : "bad", "name = <database>.<name>", name || "not filled in");
	}
	const missing = type.required.filter((key) => !line(key, "\\s*[\"']?[^\"'\\s(,]").test(spec));
	add(
		missing.length ? "bad" : "ok",
		"Required task.config keys",
		missing.length ? `not filled in: ${missing.join(", ")}` : "all required keys are filled in",
	);
	const placeholder = /\([a-z][a-z _-]*\)/.exec(plain)?.[0];
	if (placeholder && !missing.length)
		add("bad", "Sample value", `replace ${placeholder} with the real value`);
	if (has("LOAD_METHOD")) {
		const load = value("LOAD_METHOD");
		const pilot = /^(APPEND|MERGE)$/.test(load);
		const valid = pilot || /^(REPLACE|REPLACE_PARTITION|EXCHANGE)$/.test(load);
		const sql = type.name === SQL_TYPE;
		add(
			pilot ? "ok" : valid && !sql ? "warn" : "bad",
			"LOAD_METHOD",
			pilot
				? `${load}, supported by the pilot runner`
				: !valid
					? "unknown value"
					: sql
						? `${load} is refused by the pilot runner at run time. Use MERGE or APPEND`
						: `${load}: support in runner ${type.name} is not proven yet`,
		);
	}
	const daily = /"?preset"?:\s*"?daily_/.test(spec);
	const weekly = /"?preset"?:\s*"?weekly_/.test(spec);
	const window = weekly
		? "last full week"
		: daily
			? "yesterday"
			: value("size") || value("preset");
	const clash = isWeekly(cron) ? daily : weekly;
	add(
		!cron || clash || !window ? "bad" : "ok",
		"Schedule and data window",
		!cron
			? "schedule.interval is required"
			: !window
				? "task.window is required"
				: clash
					? weekly
						? "weekly window is read again on every daily run"
						: "weekly schedule with a daily window: 6 of 7 days are never read"
					: `${cron}, window ${window}`,
	);
	const sqlFile = Object.keys(files).find((file) => file.endsWith(".sql"));
	if (sqlFile) checkSql(files[sqlFile]);
	if (type.output) {
		const hook = spec.includes("ch-expectations");
		add(
			hook ? "ok" : "warn",
			"Hook ch-expectations",
			hook ? "installed" : "advised for a new table",
		);
	}
	if (/^ch-export-(api|email)$/.test(type.name))
		add(
			"warn",
			"External target",
			"the host or recipient must be on the allowed list, checked at review",
		);
	const jinja = /\{\{\s*(ds|ds_nodash|data_interval_start)\b/.test(
		Object.values(files).join("\n"),
	);
	add(
		jinja ? "bad" : "ok",
		"dvalin window macros",
		jinja
			? "Jinja macros are not used in morax specs; use {{.DSTART}} or {{.DEND}}"
			: "uses {{.DSTART}} or no macros",
	);
	return checks;

	function checkSql(sql: string) {
		const code = sql.replace(/--.*$/gm, "");
		if (!code.trim()) return add("bad", "SQL file", "the query is empty");
		const draft = /\(write the columns\)/.test(code);
		if (draft) add("bad", "SQL file", "write the columns to select");
		privacy(code);
		if (type.name === SQL_TYPE)
			add(
				sql.includes(";") ? "bad" : "ok",
				"One SQL statement",
				sql.includes(";")
					? "the runner refuses semicolons, also in comments"
					: "INSERT ... SELECT without a semicolon",
			);
		add(
			code.includes("FINAL") ? "ok" : "warn",
			"Read Replacing tables with FINAL",
			"advised for ReplacingMergeTree sources",
		);
	}

	function privacy(code: string) {
		const label = "No PII reaches the target";
		if (!known.tables) return add("warn", label, "could not check: the catalog did not load");
		const read = [...known.tables].filter(([id]) =>
			new RegExp(`(^|[^\\w.])${literal(id)}(?![\\w.])`).test(code),
		);
		const used = read
			.flatMap(([id]) => known.pii.get(id) ?? [])
			.filter((column) => new RegExp(`\\b${literal(column)}\\b`).test(code));
		if (used.length)
			return add("bad", label, `the query uses ${[...new Set(used)].join(", ")}`);
		if (/select\s+\*/i.test(code) && read.some(([, pii]) => pii !== false))
			return add("bad", label, "SELECT * also brings PII columns");
		const unread = read.filter(([id, pii]) => pii !== false && !known.pii.has(id));
		if (!read.length)
			return add("warn", label, "could not check: no table of the catalog is read");
		if (unread.length)
			return add(
				"warn",
				label,
				`could not check: the PII columns of ${unread.map(([id]) => id).join(", ")} are not known`,
			);
		add("ok", label, "no PII columns in the query");
	}
}
