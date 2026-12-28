/**
 * The "New table" form of the shared design: an example resource.yaml and the first checks on it.
 * It is worked out in the browser and sent nowhere.
 */

export interface DraftColumn {
	/** Stable while the row is edited; never shown. */
	key: number;
	name: string;
	type: string;
	comment: string;
	pii: boolean;
}

export interface DraftTable {
	database: string;
	name: string;
	description: string;
	engine: string;
	version: string;
	orderBy: string;
	partitionBy: string;
	ttl: string;
	columns: DraftColumn[];
}

/** One line of a list of checks: its state, what is checked, and what was found. */
export type CheckState = "ok" | "warn" | "bad" | "idle" | "run";
export type CheckLine = [state: CheckState, title: string, text: string];

export const COLUMN_TYPES = [
	"String",
	"LowCardinality(String)",
	"Nullable(String)",
	"Date",
	"DateTime",
	"UInt8",
	"UInt32",
	"UInt64",
	"Int64",
	"Float64",
	"Nullable(Float64)",
	"Decimal(18, 2)",
];

export const ENGINES = [
	"ReplicatedMergeTree",
	"ReplicatedReplacingMergeTree",
	"MergeTree",
	"ReplacingMergeTree",
];

const column = (key: number, name: string, type: string, comment: string): DraftColumn => ({
	key,
	name,
	type,
	comment,
	pii: false,
});

const NETOPS: DraftTable = {
	database: "netops_gold",
	name: "summary_ticket_daily",
	description: "Number of tickets per day, type and site.",
	engine: "ReplicatedReplacingMergeTree",
	version: "_ingest_ts",
	orderBy: "created_date, ticket_type, site",
	partitionBy: "toYYYYMM(created_date)",
	ttl: "created_date + INTERVAL 400 DAY",
	columns: [
		column(1, "created_date", "Date", "Date the ticket was created"),
		column(2, "ticket_type", "String", "interconnection or smarthands"),
		column(3, "site", "String", "Site code, empty if not known"),
		column(4, "total_ticket", "UInt64", "Number of tickets"),
		column(5, "_ingest_ts", "DateTime", "Row version"),
	],
};

const PROCUREMENT: DraftTable = {
	database: "procurement_gold",
	name: "summary_order_request_daily",
	description: "Number of order requests per day.",
	engine: "ReplicatedReplacingMergeTree",
	version: "_ingest_ts",
	orderBy: "ingested_date",
	partitionBy: "toYYYYMM(ingested_date)",
	ttl: "ingested_date + INTERVAL 400 DAY",
	columns: [
		column(1, "ingested_date", "Date", "Date the data came in"),
		column(2, "total_row", "UInt64", "Number of requests"),
		column(3, "_ingest_ts", "DateTime", "Row version"),
	],
};

export function draftTable(namespace: string | null): { table: DraftTable; databases: string[] } {
	return namespace === "business"
		? {
				table: PROCUREMENT,
				databases: ["procurement_bronze", "procurement_silver", "procurement_gold"],
			}
		: {
				table: NETOPS,
				databases: ["netops_silver", "netops_gold", "alarm_silver", "facility_gold"],
			};
}

const quoted = (text: string) => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
export const isReplacing = (engine: string) => /Replacing/.test(engine);

/** The draft in the shape the backend reads (resource.yaml version 2). */
export function resourceYaml(table: DraftTable, namespace: string): string {
	const domain = table.database.split("_")[0];
	const tier = /_(bronze|silver|gold)$/.exec(table.database)?.[1] ?? "-";
	const pii = table.columns.filter((item) => item.pii).map((item) => item.name);
	const lines = [
		`# resources/${namespace}/${table.database}/${table.name}/resource.yaml   (contract.yaml in the same folder)`,
		"version: 2",
		`name: ${table.database}.${table.name}`,
		"type: table",
		"labels:",
		`  domain: ${domain}`,
		`  tier: ${tier}`,
		`  owner-team: ${domain}-team`,
		"spec:",
		`  description: ${quoted(table.description)}`,
		`  engine: ${table.engine}`,
		...(isReplacing(table.engine) ? [`  version_column: ${table.version}`] : []),
		`  order_by: [${table.orderBy}]`,
		`  partition_by: ${quoted(table.partitionBy)}`,
		"  columns:",
		...table.columns.flatMap((item) => [
			`    - name: ${item.name}`,
			`      type: ${item.type}`,
			`      comment: ${quoted(item.comment)}`,
		]),
		"  ttl:",
		`    rule: ${quoted(table.ttl)}`,
		'    rationale: "Standard retention, change it if the domain decides otherwise."',
		"  pii:",
		...(pii.length
			? ["    classification: confidential", `    columns: [${pii.join(", ")}]`]
			: ["    classification: none"]),
		`    rationale: ${quoted(pii.length ? "Columns are tokenized before writing." : "No personal columns.")}`,
	];
	return lines.join("\n");
}

/** The data modeling rules that can be checked without the platform. */
export function resourceChecks(table: DraftTable): CheckLine[] {
	const names = table.columns.map((item) => item.name);
	const typeOf = (name: string) => table.columns.find((item) => item.name === name)?.type ?? "";
	const order = table.orderBy
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
	const hasDate = (expression: string) => {
		const words: string[] = expression.match(/\w+/g) ?? [];
		return names.some((name) => words.includes(name) && typeOf(name).startsWith("Date"));
	};
	const lines: CheckLine[] = [];
	const add = (ok: boolean, title: string, good: string, bad: string) =>
		lines.push([ok ? "ok" : "bad", title, ok ? good : bad]);

	add(
		table.engine.startsWith("Replicated"),
		"Engine Replicated*MergeTree",
		table.engine,
		"required for every persistent table",
	);
	add(
		/^(detail_|dimension_|summary_|federated_)[a-z0-9_]+$/.test(table.name),
		"Table name",
		"prefix is correct, tier only in the database name",
		"prefix must be detail_, dimension_, summary_ or federated_",
	);
	const wrong = names.filter(
		(name, index) => !/^[a-z_][a-z0-9_]*$/.test(name) || names.indexOf(name) !== index,
	);
	add(
		names.length > 0 && !wrong.length,
		"Columns",
		`${names.length} columns, names unique and lower case`,
		names.length
			? `duplicate or invalid names: ${wrong.map((name) => name || "(empty)").join(", ")}`
			: "at least one column",
	);
	const silent = table.columns.filter((item) => !item.comment.trim()).map((item) => item.name);
	add(
		!silent.length,
		"Column comments",
		"every column has a comment",
		`missing on: ${silent.join(", ")}`,
	);
	const missing = order.filter((name) => !names.includes(name));
	const nullable = order.filter((name) => typeOf(name).startsWith("Nullable"));
	add(
		order.length > 0 && !missing.length && !nullable.length,
		"ORDER BY",
		"all columns exist and are not Nullable",
		!order.length
			? "required"
			: missing.length
				? `not in the column list: ${missing.join(", ")}`
				: `Nullable cannot be a key: ${nullable.join(", ")}`,
	);
	add(
		table.partitionBy.trim() === "tuple()" || hasDate(table.partitionBy),
		"PARTITION BY",
		table.partitionBy,
		"enter tuple() or a function of a date column, e.g. toYYYYMM(date)",
	);
	add(
		/INTERVAL/i.test(table.ttl) && hasDate(table.ttl),
		"TTL declared",
		table.ttl,
		"required, counted from a date column in this table",
	);
	const replacing = isReplacing(table.engine);
	add(
		!replacing || /^(UInt|DateTime)/.test(typeOf(table.version)),
		"Version column for Replacing",
		replacing ? table.version : "not needed",
		"must be in the column list with type UInt or DateTime",
	);
	if (table.columns.some((item) => item.pii))
		lines.push([
			"warn",
			"PII columns",
			"must be tokenized before writing, and the reason goes into the review",
		]);
	return lines;
}
