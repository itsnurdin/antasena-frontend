/** Merge requests as the Change requests page shows them. Example data from the shared design; nothing here is read from this platform. */

export const SAMPLE_CHANGES = [
	{
		id: "!214",
		title: "netops: add summary_ticket_daily",
		by: "Nurdin S.",
		ns: "operations",
		st: "review",
		ci: "ok",
		age: "2 hours",
		diff: [
			[
				"jobs/operations/netops_gold/summary_ticket_daily/job.yaml",
				[
					"+name: netops_gold.summary_ticket_daily",
					"+owner: netops-team",
					'+  interval: "0 22 * * *"',
					"+    LOAD_METHOD: MERGE",
					"+    preset: daily_yesterday",
				],
			],
		],
		dom: "netops",
	},
	{
		id: "!213",
		title: "alarm: change detail_bms_sdcos schedule to 02:00",
		by: "Rina A.",
		ns: "operations",
		st: "ci",
		ci: "run",
		age: "20 min",
		diff: [
			[
				"jobs/operations/alarm_silver/detail_bms_sdcos/job.yaml",
				['-  interval: "0 18 * * *"', '+  interval: "0 19 * * *"'],
			],
		],
		dom: "alarm",
	},
	{
		id: "!211",
		title: "proactive: fix incident window",
		by: "Dewi P.",
		ns: "operations",
		st: "blocked",
		ci: "bad",
		age: "1 day",
		err: "Validate failed: target incident_fetch does not use an allowed prefix.",
		diff: [
			[
				"jobs/operations/proactive_bronze/incident_fetch/job.yaml",
				["-    preset: daily_yesterday", "+    preset: weekly_last_full_week"],
			],
		],
		dom: "proactive",
	},
	{
		id: "!208",
		title: "lakehouse: move owner to lakehouse-team",
		by: "Budi S.",
		ns: "operations",
		st: "merged",
		ci: "ok",
		age: "3 days",
		diff: [
			[
				"jobs/operations/lakehouse/federated_utilization_pue_all_platform/job.yaml",
				["-owner: data-platform", "+owner: lakehouse-team"],
			],
		],
		dom: "lakehouse",
	},
	{
		id: "!30",
		repo: "rbac",
		title: "rbac: new group metabase-pue-viewer",
		by: "Budi S.",
		ns: "operations",
		st: "ci",
		ci: "run",
		age: "40 min",
		diff: [
			[
				"config/groups/metabase-pue-viewer.yaml",
				["+id: metabase-pue-viewer", "+system: metabase", "+max_ttl_days: 180"],
			],
		],
		dom: "lakehouse",
	},
] as const;
