/** Replay requests and job changes. Example data from the shared design; nothing here is read from this platform. */

export interface SampleRequest {
	kind: "backfill" | "replay";
	job: string;
	ns: string;
	range: string;
	state: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
	{
		kind: "backfill",
		job: "netops_gold.detail_ticket",
		ns: "operations",
		range: "1 Dec to 3 Dec",
		state: "done",
	},
	{
		kind: "replay",
		job: "netops_silver.ticket_detail",
		ns: "operations",
		range: "yesterday",
		state: "running 2/3",
	},
	{
		kind: "backfill",
		job: "alarm_silver.detail_bms_sdcos",
		ns: "operations",
		range: "25 Nov",
		state: "cancelled",
	},
];

export const SAMPLE_JOB_CHANGES = [
	{ id: "!214", title: "add summary_ticket_daily", age: "2 hours" },
	{ id: "!201", title: "change schedule to 05:00", age: "3 days" },
	{ id: "!188", title: "add hook ch-expectations", age: "2 weeks" },
] as const;
