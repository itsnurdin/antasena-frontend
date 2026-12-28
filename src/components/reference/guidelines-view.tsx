import type { ReactNode } from "react";
import { PageHead } from "@/components/portal/page-head";

/** Code inside a sentence. */
function C({ children }: { children: string }) {
	return <span className="mono">{children}</span>;
}

const SECTIONS: { title: string; text: ReactNode }[] = [
	{
		title: "Table naming",
		text: (
			<>
				<p>
					The tier (bronze, silver, gold) appears only in the database name:{" "}
					<C>netops_gold</C>. The table shape appears only as a prefix: <C>detail_</C>{" "}
					(atomic grain), <C>dimension_</C> (descriptive entity), <C>summary_</C>{" "}
					(rollup). No abbreviations such as fct_ or dim_, and no physical types such as
					v_ or mv_ in the name.
				</p>
				<p>
					Data from spreadsheets or manual input uses the prefix <C>federated_</C> in the
					table name, for example <C>netops_silver.federated_cross_connect</C>.
				</p>
			</>
		),
	},
	{
		title: "Write modes and idempotency",
		text: (
			<>
				<p>
					Set through <C>LOAD_METHOD</C> in task.config. <b>REPLACE_PARTITION</b>: replace
					one partition, safe to repeat. <b>REPLACE</b>: replace the whole table.{" "}
					<b>EXCHANGE</b>: write to staging, then swap atomically; fits sources that are
					fully replaced, such as a Google Sheet. <b>MERGE</b>: upsert for
					ReplacingMergeTree, needs a real version column. <b>APPEND</b>: only for
					append-only sources.
				</p>
				<p>
					For paths that can be retried, set <C>INSERT_DEDUPLICATION_TOKEN_TEMPLATE</C>{" "}
					without the attempt number, for example <C>{"table_name-{{.DSTART}}"}</C>. The
					runner adds <C>{"-try<N>"}</C> itself. The current pilot runner image only
					supports APPEND and MERGE.
				</p>
			</>
		),
	},
	{
		title: "Personal data (PII)",
		text: (
			<p>
				Bronze may hold PII only behind a special role and a TTL. Silver and gold must
				tokenize any PII they carry (HMAC with a versioned key), or leave the columns out
				entirely. The decision is written in the domain document.
			</p>
		),
	},
	{
		title: "Retention and backup",
		text: (
			<p>
				Every persistent table has a declared TTL. Do not write "already backed up" until
				BACKUP and restore have been tested.
			</p>
		),
	},
	{
		title: "Dependencies, sensors and HTTP",
		text: (
			<p>
				A dependency can be an internal job, a table from another job, or HTTP. HTTP
				parameters and SQL content use the dvalin window macros: <C>{"{{.DSTART}}"}</C>,{" "}
				<C>{"{{.DEND}}"}</C>, <C>{"{{.EXECUTION_TIME}}"}</C>. A sensor (hook{" "}
				<C>ch-sensor</C>) waits for upstream data. Cron in <C>schedule.interval</C> is read
				as UTC.
			</p>
		),
	},
	{
		title: "Replay and backfill",
		text: (
			<p>
				Replay runs an existing run again. Backfill creates runs for a date range. Always
				start with a dry-run. A large backfill needs approval from the namespace approver.
				Antasena can only preview the count: it cannot start either of them yet.
			</p>
		),
	},
	{
		title: "How reviews work",
		text: (
			<p>
				A spec change is an MR to morax. CI checks governance, consistency, schema
				validation, and that the path matches the namespace. GitLab Community Edition cannot
				enforce approvals, so they are enforced through CI and only Maintainers can merge.
			</p>
		),
	},
	{
		title: "Structure of morax (D-M1)",
		text: (
			<>
				<p>
					Specs live in the morax repo: <C>{"jobs/<ns>/<database>/<job>/job.yaml"}</C> and{" "}
					<C>{"resources/<ns>/<database>/<table>/resource.yaml"}</C> plus{" "}
					<C>contract.yaml</C>. There is no folder per store and no tier folder; the tier
					is only in the database name. Business terms are in{" "}
					<C>resources/_glossary.yaml</C>, entities and relations in{" "}
					<C>{"resources/_ontology/<domain>.yaml"}</C>. There are only two namespaces:{" "}
					<C>operations</C> and <C>business</C>; domains (netops, alarm, proactive,
					facility, procurement) are labels.
				</p>
				<p>
					Request lists such as backfills and replays are not specs: they are stored and
					tracked in the database, not in morax.
				</p>
			</>
		),
	},
	{
		title: "Catalog and Durin",
		text: (
			<p>
				The catalog is stored in Durin, a headless engine with no UI. morax CI publishes its
				contents; Antasena only reads. Writing notes or proposed terms on your behalf is not
				connected yet. What git owns (owner, PII, contracts, ontology, approved terms)
				changes only through an MR to morax.
			</p>
		),
	},
	{
		title: "Using the assistant safely",
		text: (
			<p>
				Do not paste data rows, passwords or tokens into the assistant. Drafts are always
				checked by the machine first, but you remain responsible for what is in them.
			</p>
		),
	},
	{
		title: "Read definitions and evidence separately",
		text: (
			<>
				<p>
					Morax provides dataset and job definitions. Live ClickHouse columns and row
					estimates appear only when the connection is available. A definition does not
					establish that a table exists or a pipeline succeeded.
				</p>
				<p>
					Ontology, glossary and product pages show declared metadata. Missing
					declarations and unconfigured quality or usage integrations do not imply a
					passing result.
				</p>
			</>
		),
	},
	{
		title: "Local preview",
		text: (
			<>
				<p>
					The isolated development preview lets you browse without Google sign-in. It does
					not represent organizational access. Workflow saving and AI chat require
					configured identity and remain unavailable in this mode.
				</p>
				<p>
					Local example data is synthetic. Airflow history describes individual runs; it
					is not a platform-wide health assessment.
				</p>
			</>
		),
	},
	{
		title: "Requests are records",
		text: (
			<>
				<p>
					Where enabled, saving a job, metadata or access request records your proposal.
					It never deploys a job, changes a dataset or grants access. Maintainers review
					job and metadata changes through Morax merge requests; access decisions belong
					to the access-policy process.
				</p>
				<p>
					Never put passwords, tokens or personal data into drafts or companion questions.
					AI answers can be mistaken; review them before using them.
				</p>
			</>
		),
	},
];

export function GuidelinesView() {
	return (
		<>
			<PageHead title="Guidelines">
				Rules checked automatically in the wizard, resources and CI. The full version is in
				the ClickHouse data modeling standard and the decision record. The last sections say
				how to read definitions, evidence and requests in Antasena.
			</PageHead>
			<section className="panel">
				<div className="pb grid gap-2">
					{SECTIONS.map(({ title, text }, index) => (
						<details
							key={title}
							open={index === 0}
							className="rounded-md border border-line px-3 py-2"
						>
							<summary className="cursor-pointer font-semibold">
								{/* A heading, so a screen reader can walk the sections. */}
								<h2 className="inline [font:inherit]">{title}</h2>
							</summary>
							<div className="mt-2 grid gap-2">{text}</div>
						</details>
					))}
				</div>
			</section>
		</>
	);
}
