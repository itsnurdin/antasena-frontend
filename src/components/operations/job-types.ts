import type { JobSchemas } from "@/lib/operations-api";

export type JobKind = "transform" | "ingest" | "export" | "bi" | "python" | "other";

export interface TaskField {
	key: string;
	label: string;
	/** A value to follow. `$ns` stands for the domain of the job. */
	example: string;
	wide?: boolean;
}

export interface TaskType {
	name: string;
	title: string;
	text: string;
	kind: JobKind;
	/** Reads a table of the catalog. */
	source: boolean;
	/** Writes a table. */
	output: boolean;
	required: readonly string[];
	/** Keys of `task.config` the form asks for. */
	fields: readonly TaskField[];
}

export const KIND_LABEL: Record<JobKind, string> = {
	transform: "transform",
	ingest: "ingest",
	export: "export",
	bi: "BI",
	python: "script",
	other: "task",
};

/** Set by the form's own target and load fields, not one by one. */
export const SQL_TYPE = "ch-sql";

/** The task types of the shared design, with the form each one needs. */
export const TASK_TYPES: readonly TaskType[] = [
	{
		name: "ch-sql",
		title: "SQL to ClickHouse",
		text: "Transform between tables with a query.",
		kind: "transform",
		source: true,
		output: true,
		required: ["OUTPUT_DATABASE", "OUTPUT_TABLE", "LOAD_METHOD", "QUERY_ASSET"],
		fields: [],
	},
	{
		name: "ch-fetch-rest",
		title: "Pull from REST API",
		text: "Fetch API data, write to ClickHouse.",
		kind: "ingest",
		source: false,
		output: true,
		required: ["BASE_URL", "ENDPOINT_PATH", "OUTPUT_DATABASE", "OUTPUT_TABLE"],
		fields: [
			{ key: "BASE_URL", label: "API base URL", example: "https://(host)" },
			{ key: "ENDPOINT_PATH", label: "Endpoint path", example: "/api/v1/(resource)" },
			{ key: "METHOD", label: "HTTP method", example: "GET" },
			{
				key: "AUTH",
				label: "Authentication (JSON, refer to a secret name)",
				example:
					'{"type":"api_key","secret_ref":"(secret-name)","header_name":"X-API-Token"}',
				wide: true,
			},
			{ key: "OUTPUT_DATABASE", label: "Target database", example: "$ns_bronze" },
			{ key: "OUTPUT_TABLE", label: "Target table", example: "(table_name)" },
		],
	},
	{
		name: "ch-gsheet",
		title: "Google Sheet",
		text: "Copy a Sheet tab to a federated_ table.",
		kind: "ingest",
		source: false,
		output: true,
		required: [
			"SPREADSHEET_ID",
			"SHEET_TAB",
			"GCP_SA_SECRET_REF",
			"OUTPUT_DATABASE",
			"OUTPUT_TABLE",
			"LOAD_METHOD",
		],
		fields: [
			{ key: "SPREADSHEET_ID", label: "Google Sheet ID", example: "(enter spreadsheet id)" },
			{ key: "SHEET_TAB", label: "Tab name", example: "Sheet1" },
			{
				key: "GCP_SA_SECRET_REF",
				label: "Service account secret name",
				example: "gsheet-sa",
			},
			{ key: "OUTPUT_DATABASE", label: "Target database", example: "$ns_silver" },
			{
				key: "OUTPUT_TABLE",
				label: "Target table, federated_ prefix required",
				example: "federated_",
			},
			{ key: "LOAD_METHOD", label: "LOAD_METHOD", example: "EXCHANGE" },
		],
	},
	{
		name: "ch-extract-jdbc",
		title: "Pull from a database",
		text: "JDBC from PostgreSQL or SQL Server.",
		kind: "ingest",
		source: false,
		output: true,
		required: [
			"DB_TYPE",
			"CONNECTION_SECRET_REF",
			"SOURCE_TABLE",
			"OUTPUT_DATABASE",
			"OUTPUT_TABLE",
		],
		fields: [
			{ key: "DB_TYPE", label: "Source database type", example: "postgres" },
			{
				key: "CONNECTION_SECRET_REF",
				label: "Connection secret name",
				example: "(secret-name)",
			},
			{ key: "SOURCE_TABLE", label: "Source table", example: "public.(table)" },
			{ key: "OUTPUT_DATABASE", label: "Target database", example: "$ns_silver" },
			{ key: "OUTPUT_TABLE", label: "Target table", example: "detail_(name)" },
		],
	},
	{
		name: "ch-ingest-s3",
		title: "Ingest from S3",
		text: "Read SeaweedFS files into a table.",
		kind: "ingest",
		source: false,
		output: true,
		required: [
			"SOURCE_BUCKET",
			"SOURCE_PREFIX_TEMPLATE",
			"FILE_FORMAT",
			"OUTPUT_DATABASE",
			"OUTPUT_TABLE",
			"LOAD_METHOD",
		],
		fields: [
			{ key: "SOURCE_BUCKET", label: "Source SeaweedFS bucket", example: "(bucket)" },
			{
				key: "SOURCE_PREFIX_TEMPLATE",
				label: "Prefix, window macros allowed",
				example: "$ns/{{.DSTART}}/",
			},
			{ key: "FILE_FORMAT", label: "File format", example: "csv" },
			{ key: "OUTPUT_DATABASE", label: "Target database", example: "$ns_bronze" },
			{ key: "OUTPUT_TABLE", label: "Target table", example: "detail_(name)" },
			{ key: "LOAD_METHOD", label: "LOAD_METHOD", example: "APPEND" },
		],
	},
	{
		name: "ch-ingest-mail",
		title: "Ingest from email",
		text: "Fetch email attachments.",
		kind: "ingest",
		source: false,
		output: true,
		required: ["MAILBOX_SECRET_REF", "OUTPUT_DATABASE", "OUTPUT_TABLE"],
		fields: [
			{ key: "MAILBOX_SECRET_REF", label: "Mailbox secret name", example: "(secret-name)" },
			{ key: "SENDER_FILTER", label: "Sender filter", example: "(sender address)" },
			{ key: "ATTACHMENT_PATTERN", label: "Attachment name pattern", example: "*.csv" },
			{ key: "OUTPUT_DATABASE", label: "Target database", example: "$ns_bronze" },
			{ key: "OUTPUT_TABLE", label: "Target table", example: "detail_(name)" },
		],
	},
	{
		name: "ch-export-s3",
		title: "Export to S3",
		text: "Write query results as files.",
		kind: "export",
		source: true,
		output: false,
		required: ["SOURCE_QUERY_ASSET", "TARGET_BUCKET", "TARGET_PREFIX_TEMPLATE", "FILE_FORMAT"],
		fields: [
			{ key: "SOURCE_QUERY_ASSET", label: "Source SQL file", example: "query.sql" },
			{ key: "TARGET_BUCKET", label: "Target SeaweedFS bucket", example: "(bucket)" },
			{
				key: "TARGET_PREFIX_TEMPLATE",
				label: "Target prefix",
				example: "$ns/exports/{{.DSTART}}/",
			},
			{ key: "FILE_FORMAT", label: "File format", example: "parquet" },
		],
	},
	{
		name: "ch-export-api",
		title: "Export to API",
		text: "Send results to an HTTP endpoint.",
		kind: "export",
		source: true,
		output: false,
		required: ["SOURCE_QUERY_ASSET", "TARGET_URL"],
		fields: [
			{ key: "SOURCE_QUERY_ASSET", label: "Source SQL file", example: "query.sql" },
			{
				key: "TARGET_URL",
				label: "Target URL, must be on the allowed host list",
				example: "https://(host)/(path)",
			},
			{ key: "METHOD", label: "HTTP method", example: "POST" },
		],
	},
	{
		name: "ch-export-email",
		title: "Export by email",
		text: "Send scheduled reports.",
		kind: "export",
		source: true,
		output: false,
		required: ["SMTP_SECRET_REF", "TO", "SUBJECT_TEMPLATE", "BODY_ASSET"],
		fields: [
			{ key: "SMTP_SECRET_REF", label: "SMTP secret name", example: "(secret-name)" },
			{ key: "TO", label: "Recipients", example: "(address)" },
			{ key: "SUBJECT_TEMPLATE", label: "Subject", example: "Daily report {{.DSTART}}" },
			{ key: "BODY_ASSET", label: "Email body file", example: "body.html" },
		],
	},
	{
		name: "ch-export-redis",
		title: "Export to Redis",
		text: "Push results to a Redis key.",
		kind: "export",
		source: true,
		output: false,
		required: ["SOURCE_QUERY_ASSET", "TARGET_CONNECTION_SECRET_REF", "KEY_TEMPLATE"],
		fields: [
			{ key: "SOURCE_QUERY_ASSET", label: "Source SQL file", example: "query.sql" },
			{
				key: "TARGET_CONNECTION_SECRET_REF",
				label: "Redis secret name",
				example: "(secret-name)",
			},
			{ key: "KEY_TEMPLATE", label: "Key template", example: "$ns:(name):{{.DSTART}}" },
			{ key: "TTL_SECONDS", label: "Key TTL (seconds)", example: "86400" },
		],
	},
	{
		name: "ch-export-pg",
		title: "Export to PostgreSQL",
		text: "Write results to a Postgres table.",
		kind: "export",
		source: true,
		output: false,
		required: [
			"SOURCE_QUERY_ASSET",
			"TARGET_CONNECTION_SECRET_REF",
			"TARGET_TABLE_ID",
			"TARGET_TRUNCATE",
		],
		fields: [
			{ key: "SOURCE_QUERY_ASSET", label: "Source SQL file", example: "query.sql" },
			{
				key: "TARGET_CONNECTION_SECRET_REF",
				label: "PostgreSQL secret name",
				example: "(secret-name)",
			},
			{ key: "TARGET_TABLE_ID", label: "Target table", example: "public.(table)" },
			{ key: "TARGET_TRUNCATE", label: "Empty the target table first", example: "false" },
		],
	},
	{
		name: "bi-refresh",
		title: "Refresh BI",
		text: "Refresh a Metabase dataset or card.",
		kind: "bi",
		source: true,
		output: false,
		required: ["METABASE_SECRET_REF", "REFRESH_TYPE"],
		fields: [
			{ key: "METABASE_SECRET_REF", label: "Metabase secret name", example: "(secret-name)" },
			{ key: "REFRESH_TYPE", label: "Refresh type", example: "(type)" },
			{ key: "DASHBOARD_ID", label: "Dashboard ID", example: "(id)" },
		],
	},
	{
		name: "python",
		title: "Python script",
		text: "Custom logic in a controlled image.",
		kind: "python",
		source: true,
		output: false,
		required: ["PYTHON_VERSION", "RUN_COMMAND"],
		fields: [
			{ key: "PYTHON_VERSION", label: "Python version", example: "3.12" },
			{ key: "RUN_COMMAND", label: "Command", example: "python main.py" },
			{ key: "MAIN_ASSET", label: "Main file", example: "main.py" },
			{ key: "REQUIREMENTS_ASSET", label: "Requirements file", example: "requirements.txt" },
		],
	},
];

/**
 * The types of the configured Morax schemas. The schema decides which types exist and which keys
 * they require; the design adds a title and a label where it knows the type.
 */
export function typesFromSchemas(tasks: JobSchemas["tasks"]): TaskType[] {
	const known = new Map(TASK_TYPES.map((type) => [type.name, type]));
	const order = [...TASK_TYPES.map((type) => type.name), ...Object.keys(tasks).sort()];
	return [...new Set(order)]
		.filter((name) => name in tasks)
		.map((name) => {
			const type = known.get(name);
			const required = tasks[name].required ?? [];
			const own = name === SQL_TYPE ? type?.required : type?.fields.map((f) => f.key);
			return {
				...(type ?? {
					name,
					title: "Task type in Morax",
					text: "The form asks for the keys its schema requires.",
					kind: "other",
					source: false,
					output: required.includes("OUTPUT_TABLE"),
				}),
				required,
				fields: [
					...(type?.fields ?? []),
					...required
						.filter((key) => !own?.includes(key))
						.map((key) => ({ key, label: "Required by the schema", example: "" })),
				],
			};
		});
}
