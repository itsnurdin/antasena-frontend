/** What the Usage and Access tabs will show. Example records from the shared design, about no real table. */

export const SAMPLE_USAGE = [
	{
		kind: "Metabase dashboard",
		name: "Cross-Connect Inventory",
		amount: "171 queries / 30 d",
	},
	{ kind: "Downstream job", name: "netops_gold.detail_ticket", amount: "daily" },
	{ kind: "ClickHouse users", name: "airflow_k8s, metabase_ro", amount: "2 identities" },
];

export const SAMPLE_ROLES = [
	{
		role: "facility_reader / netops_reader",
		scope: "netops all tiers, no PII columns",
		members: "group analyst-netops",
		enforced: "matches",
		tone: "ok",
	},
	{
		role: "netops_gold_reader",
		scope: "tier gold",
		members: "metabase service account",
		enforced: "matches",
		tone: "ok",
	},
	{
		role: "netops_pii_reader",
		scope: "cleartext PII columns",
		members: "none, values only with a reveal grant",
		enforced: "1 direct grant in ClickHouse is not in rbac",
		tone: "warn",
	},
] as const;
