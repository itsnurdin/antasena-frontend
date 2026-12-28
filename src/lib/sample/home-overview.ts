import type { IconName } from "@/components/portal/ico";
import type { Tone } from "@/components/portal/tag";

/**
 * What the Overview cards without a source yet show: the example records of the shared design.
 * Some names match real tables, but what is said about them here is invented. So rows lead to the
 * page of their kind and never to a record.
 */
export interface SampleRow {
	icon: IconName;
	href: string;
	title: string;
	text: string;
	tag: string;
	tone: Tone;
}

export const SAMPLE_TASKS: SampleRow[] = [
	{
		icon: "reviews",
		href: "/changes",
		title: "!214 netops: add summary_ticket_daily",
		text: "CI green, waiting for approver · 2 hours ago",
		tag: "Approval",
		tone: "warn",
	},
	{
		icon: "catalog",
		href: "/catalog",
		title: "proactive_silver.incident",
		text: "Not updated since the last schedule · 2 days ago",
		tag: "Stale data",
		tone: "warn",
	},
	{
		icon: "catalog",
		href: "/catalog",
		title: "lakehouse.federated_utilization_pue_all_platform",
		text: "Not updated since the last schedule · 6 days ago",
		tag: "Stale data",
		tone: "warn",
	},
	{
		icon: "assistant",
		href: "/home",
		title: "Weekly ticket summary",
		text: "Job draft from the assistant is ready to review",
		tag: "Draft",
		tone: "info",
	},
];

export const SAMPLE_QUALITY = {
	datasets: 8,
	passed: 26,
	attention: 3,
	empty: 3,
	rows: [
		["proactive_silver.incident", "3/4"],
		["lakehouse.federated_utilization_pue_all_platform", "3/4"],
		["kafka:alarm_parsed", "0/4"],
	],
} as const;

export const SAMPLE_ACTIVITY: { icon: IconName; what: string; who: string; when: string }[] = [
	{ icon: "reviews", what: "MR !214 opened", who: "Nurdin S.", when: "2 hours" },
	{
		icon: "runs",
		what: "Replay netops_gold.detail_ticket 3 run (dry-run)",
		who: "Nurdin S.",
		when: "5 hours",
	},
	{
		icon: "assistant",
		what: "Assistant draft created, verify passed on 2nd try",
		who: "Nurdin S.",
		when: "yesterday",
	},
	{ icon: "acc_req", what: "Access request A-32 created", who: "Dewi P.", when: "2 days" },
];
