/** Example content from the shared design: a plan, not a promise of this platform. */

export type Phase = [id: string, name: string, contents: string, pages: string];

export const PHASES: Phase[] = [
	[
		"P0",
		"Prerequisites",
		"TLS and authz for dvalin, cluster memory, a read-only ClickHouse user, decisions on SSO and identity",
		"Roles & permissions",
	],
	[
		"P1",
		"Read-only MVP",
		"Static catalog from morax + ClickHouse schemas, job status, runs, replay dry-run",
		"Home, Data catalog, Jobs, Runs, Data quality",
	],
	[
		"P2",
		"Spike Durin (P-00)",
		"Pin a 2.0.x engine release that includes the impersonation hardening (BLOCKED, waiting for the upstream release), cluster capacity (Q4), test impersonation and PATCH in a scratch namespace",
		"-",
	],
	[
		"P3",
		"Durin catalog",
		"Durin = a headless catalog engine with no UI. morax CI publishes resources, contracts, glossary, ontology (D-M6). Antasena reads and writes Durin-owned fields on behalf of the user through bot impersonation (D-M7)",
		"Data catalog, Ontology, Glossary, Domains & products",
	],
	["P4", "OpenLineage", "Run lineage from Airflow, run lineage page", "Data catalog, Jobs"],
	[
		"P5",
		"Authoring",
		"Forms, editor, verify specs, MRs through a bot, CI gate",
		"Create job, Table definitions, Change requests, Data contracts",
	],
	[
		"P6",
		"Qwen & MCP",
		"Job draft assistant, evaluation, MCP endpoint",
		"Home (chat), Settings › MCP",
	],
	[
		"P7",
		"Unified access & PII",
		"Access requests through rbac-api, always with an end date. Reveal PII values with a grant from rbac and the pii-api service, once Mechanism C is opened",
		"Request access, Roles & permissions, Data privacy",
	],
	[
		"P8",
		"Stream",
		"Info and health for egeria and Flink (read only), Kafka streams to a target through focalor, euis data contract picker, MRs for both. Waiting for a decision on the MR target repo",
		"Streams, Create stream",
	],
];

export const PRINCIPLES: string[] = [
	"No direct changes to the cluster. Everything goes through an MR to morax and CI",
	"The user identity is passed on, the namespace is the access boundary",
	"Qwen output is never taken as correct before verification passes",
	"The cross-namespace catalog is metadata only, no sample data",
	"One MCP, one entry point for credentials",
	"If Qwen or the catalog is down, manual authoring still works",
];
