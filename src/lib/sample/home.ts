import type { IconName } from "@/components/portal/ico";

/** The example conversations of the shared design. Nobody asked these; nothing was read for them. */
export interface SampleConversation {
	id: string;
	title: string;
	when: "Today" | "Yesterday" | "Last 7 days";
	icon: IconName;
	question: string;
	askedAt: string;
	answeredAt: string;
	steps: [tool: string, result: string][];
	answer: string;
	/** Buttons under the answer. */
	actions: string[];
	/** A drafted job.yaml. */
	draft?: string;
}

const DRAFT = `# jobs/operations/netops_gold/summary_ticket_weekly/job.yaml
# shape follows jobs/_example in morax; official schema: schemas/dvalin/task-config/ch-sql.json
version: 3
name: netops_gold.summary_ticket_weekly
owner: netops-team
description: >
  summary_ticket_weekly: data from netops_silver.ticket_detail.
schedule:
  start_date: "2026-10-01"   # must be in the past (K-AF-28)
  interval: "0 22 * * 0"   # UTC
behavior:
  depends_on_past: false
  catch_up: false
  retry:
    count: 2
    delay: "15m"
    exponential_backoff: false
labels:
  domain: netops
  tier: gold
task:
  name: ch-sql
  version: "1"
  config:
    OUTPUT_DATABASE: netops_gold
    OUTPUT_TABLE: summary_ticket_weekly
    LOAD_METHOD: MERGE
    QUERY_ASSET: query.sql
    INSERT_DEDUPLICATION_TOKEN_TEMPLATE: "summary_ticket_weekly-{{.DSTART}}"
  window:
    preset: weekly_last_full_week
    location: "Asia/Jakarta"
hooks:
  - name: ch-sensor           # before the task: wait for upstream data
    version: "1"
    config:
      MODE: has_data
      TARGET_DATABASE: netops_silver
      TARGET_TABLE: ticket_detail
      FAIL_ON: empty

  - name: ch-expectations     # after the task: check the result table's quality
    version: "1"
    config:
      EXPECTATIONS_ASSET: expectations.yaml
      TARGET_DATABASE: netops_gold
      TARGET_TABLE: summary_ticket_weekly
dependencies:
  - job: netops_silver.ticket_detail
    type: on_success`;

export const SAMPLE_CONVERSATIONS: SampleConversation[] = [
	{
		id: "h1",
		title: "Why did incident_fetch fail?",
		when: "Today",
		icon: "runs",
		question: "Why did proactive_bronze.incident_fetch fail?",
		askedAt: "08:12",
		answeredAt: "08:12",
		steps: [["get_job_runs", "Monday 05:00 WIB run failed after 2 attempts"]],
		answer: "The Monday 05:00 WIB run failed: timeout while fetching the page at offset 1500 from the Proactive API (sample), also on the second retry.\nSuggestion: rerun it, starting from the preview.",
		actions: ["Prepare replay", "View job"],
	},
	{
		id: "h2",
		title: "Tables that hold PUE data",
		when: "Yesterday",
		icon: "catalog",
		question: "Which table holds PUE data?",
		askedAt: "14:03",
		answeredAt: "14:03",
		steps: [["search_catalog", "1 table matches"]],
		answer: "lakehouse.federated_utilization_pue_all_platform: 2,389 rows, fully replaced every Sunday 05:00 WIB from a Google Sheet. Used by the Metabase dashboard PUE per Hall.",
		actions: ["Open in Catalog"],
	},
	{
		id: "h3",
		title: "Weekly ticket summary",
		when: "Last 7 days",
		icon: "jobs",
		question: "Create a weekly ticket summary per site",
		askedAt: "10:40",
		answeredAt: "10:41",
		steps: [
			["get_table", "netops_silver.ticket_detail, PII columns left out"],
			["draft_job", "attempt 2"],
			["validate_spec", "passed"],
		],
		answer: "Draft ready. Check it in the editor first, then submit it as an MR to morax.",
		actions: [],
		draft: DRAFT,
	},
];

/** The namespace the examples of the design belong to. */
const EXAMPLE_NAMESPACE = "operations";

/** Whether this namespace shows the examples. Where nobody has that namespace, every one does. */
export const showsExamples = (current: string | null, all: string[]) =>
	!all.includes(EXAMPLE_NAMESPACE) || current === EXAMPLE_NAMESPACE;
