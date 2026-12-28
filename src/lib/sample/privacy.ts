/**
 * Example records and plans from the shared design for Data privacy, Roles & permissions and
 * Settings. Nothing here is read from this platform.
 */
import type { Tone } from "@/components/portal/tag";

export const REVEAL_RULES = [
	"Requests are only for yourself. The requester and approvers are taken from the signed-in account",
	"Two people approve: the domain data owner, then one rbac-admin. They are different people and not the requester",
	"One grant covers one column, at most 8 hours and 100 values. Values revealed again are counted again",
	"Jobs never use the reveal path. Only people do",
	"Grants and value reveals are recorded in the rbac audit",
];

export const SAMPLE_ROLES = [
	{
		user: "nurdin.s@dci-indonesia.com",
		namespace: "operations",
		roles: ["author", "approver"],
		until: "2027-06-20",
	},
	{
		user: "rina.a@dci-indonesia.com",
		namespace: "operations",
		roles: ["author"],
		until: "2027-03-31",
	},
	{
		user: "dewi.p@dci-indonesia.com",
		namespace: "operations",
		roles: ["author", "approver"],
		until: "2027-06-20",
	},
	{
		user: "budi.s@dci-indonesia.com",
		namespace: "business",
		roles: ["author"],
		until: "2027-03-31",
	},
];

export const SAMPLE_GROUP_YAML = `# config/groups/operations-author.yaml (sample shape)
id: operations-author
namespace: operations
approvers_group: operations-approver
max_ttl_days: 180`;

export const SYSTEM_ACCESS: {
	system: string;
	viewer: string;
	author: string;
	approver: string;
	enforcedBy: string;
	phase: string;
	tone: Tone;
}[] = [
	{
		system: "Antasena (catalog, jobs, runs)",
		viewer: "View",
		author: "View, open MRs",
		approver: "Review MRs in GitLab",
		enforcedBy: "Antasena BFF + CI gate on path-to-namespace",
		phase: "P1 / P5",
		tone: "ok",
	},
	{
		system: "ClickHouse",
		viewer: "Metadata only",
		author: "Read data through the domain group, no PII columns",
		approver: "Same, plus approve group membership",
		enforcedBy:
			"rbac-api stores membership, rbac-worker applies it. Role structure comes from OpenTofu",
		phase: "P7",
		tone: "warn",
	},
	{
		system: "Airflow",
		viewer: "View DAGs, runs, namespace logs",
		author: "Request a replay or backfill through dvalin",
		approver: "Approve large backfills",
		enforcedBy: "dvalin authz and audit. No direct access to the Airflow UI",
		phase: "P1 / P5",
		tone: "ok",
	},
	{
		system: "SeaweedFS",
		viewer: "None",
		author: "Request access to a namespace prefix, always time-limited",
		approver: "Approve requests",
		enforcedBy: "rbac-api and rbac-worker. Applying it to SeaweedFS is not verified yet",
		phase: "P7, not verified yet",
		tone: "warn",
	},
	{
		system: "Metabase",
		viewer: "View namespace collections",
		author: "Request group membership, and refresh through a bi-refresh job",
		approver: "Approve requests",
		enforcedBy: "rbac-api and rbac-worker. Applying it to Metabase is not verified yet",
		phase: "P7, not verified yet",
		tone: "warn",
	},
	{
		system: "PII service",
		viewer: "View the column policy",
		author: "Request to reveal values, only for yourself",
		approver:
			"The domain data owner, then one rbac-admin. Two different people, not the requester",
		enforcedBy:
			"rbac grants the permission, pii-api shows the values. Locked until Mechanism C is opened",
		phase: "P7, locked",
		tone: "bad",
	},
];

export const SYSTEM_NOTES: ["ok" | "warn", string][] = [
	[
		"ok",
		"Membership is stored in the rbac database. Antasena sends requests to rbac-api and stores no roles of its own.",
	],
	["ok", "No system is called with a shared identity without recording who asked."],
	[
		"warn",
		"Metabase and SeaweedFS have not been tested on the cluster. That column is a design, not a guarantee.",
	],
	[
		"warn",
		"PII access never becomes a permanent role. At most 8 hours and 100 values per grant.",
	],
];

/** Names only, as the design shows them. No value belongs here. */
export const SAMPLE_SECRETS = [
	{ name: "DATASTORE_CLICKHOUSE", use: "morax project · used by 7 jobs" },
	{ name: "GSHEET_SA", use: "netops · used by 1 job" },
	{ name: "SDP_API_TOKEN", use: "netops · used by 1 job" },
];

export const SAMPLE_NOTIFICATIONS = [
	{ title: "Failed jobs", text: "Tell me when a job in my namespaces fails", on: true },
	{ title: "MR changes", text: "CI status and review requests", on: true },
	{ title: "Stale data", text: "Tables that missed their last schedule", on: false },
];

export const SAMPLE_MCP_SESSIONS = [
	{ name: "Claude Code · laptop", seen: "active 5 minutes ago" },
	{ name: "Claude.ai · browser", seen: "active yesterday" },
];

export const MCP_TOOLS: { name: string; type: "read" | "draft" | "write"; does: string }[] = [
	{ name: "search_catalog", type: "read", does: "Search tables and columns" },
	{ name: "get_table", type: "read", does: "Schema, owner, PII, description" },
	{ name: "get_lineage", type: "read", does: "Upstream and downstream of a table" },
	{
		name: "get_ontology",
		type: "read",
		does: "Entities, relations and data products of a domain",
	},
	{
		name: "get_glossary_term",
		type: "read",
		does: "Definition of a business term and the columns that use it",
	},
	{ name: "list_jobs", type: "read", does: "Jobs in the namespaces you may see" },
	{ name: "get_job", type: "read", does: "Job spec and status" },
	{ name: "get_job_runs", type: "read", does: "Run history" },
	{ name: "validate_spec", type: "read", does: "Run verify specs" },
	{ name: "draft_job", type: "draft", does: "Qwen writes a draft, validated" },
	{ name: "submit_for_review", type: "write", does: "Open an MR (needs user approval)" },
];

export const MCP_COMMAND = `claude mcp add antasena \\
  --transport http \\
  https://antasena.example/mcp`;

export const MCP_SAFEGUARDS = [
	"Write tools need explicit approval for each call",
	"Text from the catalog and specs is treated as data, not as commands",
	"Rate limit per user, every call goes to the audit log",
	"No tool changes the cluster directly",
];
