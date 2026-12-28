/** Example requests and events from the shared design. Nothing here is read from this platform. */
import type { Tone } from "@/components/portal/tag";

export const SAMPLE_ACCESS_REQUESTS: {
	id: string;
	by: string;
	system: string;
	what: string;
	state: string;
	tag: string;
	tone: Tone;
}[] = [
	{
		id: "A-32",
		by: "dewi.p",
		system: "SeaweedFS",
		what: "read prefix proactive/exports/, 30 days",
		state: "waiting for approver",
		tag: "waiting",
		tone: "warn",
	},
	{
		id: "A-31",
		by: "rina.a",
		system: "Airflow",
		what: "backfill alarm_silver.detail_bms_sdcos 30 days",
		state: "waiting for approver",
		tag: "waiting",
		tone: "warn",
	},
	{
		id: "A-28",
		by: "budi.s",
		system: "Metabase",
		what: "group metabase-pue-viewer",
		state: "approved, valid until 2027-03-20",
		tag: "approved",
		tone: "ok",
	},
	{
		id: "A-27",
		by: "nurdin.s",
		system: "PII service",
		what: "netops_silver.ticket_detail.requester_name",
		state: "waiting for netops data owner, then rbac-admin",
		tag: "locked",
		tone: "bad",
	},
];

export const SAMPLE_AUDIT = [
	{ time: "09:41", actor: "nurdin.s", action: "mr.open", detail: "!214 netops" },
	{
		time: "09:12",
		actor: "nurdin.s",
		action: "assistant.generate",
		detail: "prompt hash 7f3a…, verify passed (2 attempts)",
	},
	{
		time: "08:50",
		actor: "nurdin.s",
		action: "replay.dry_run",
		detail: "netops_gold.detail_ticket 3 run",
	},
	{ time: "yesterday", actor: "rina.a", action: "mr.open", detail: "!213 alarm" },
	{
		time: "2 days",
		actor: "dewi.p",
		action: "access.request",
		detail: "A-32 SeaweedFS proactive/exports/",
	},
];
