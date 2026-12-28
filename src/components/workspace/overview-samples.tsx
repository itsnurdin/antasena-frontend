import Link from "next/link";
import { Ico, type IconName } from "@/components/portal/ico";
import { openConversation } from "@/lib/home-chat";
import { SAMPLE_QUALITY, SAMPLE_TASKS, type SampleRow } from "@/lib/sample/home-overview";
import { SAMPLE_PIPELINES, SAMPLE_STREAMS } from "@/lib/sample/streams";
import {
	type CardContent,
	COLOURS,
	CountRow,
	Empty,
	Pill,
	type Share,
	ShareBar,
	TagRow,
} from "./overview-card";

/** Cards whose source is not connected: example records, or the empty state of the design. */
export function tasksCard(shown: boolean): CardContent {
	const rows = shown ? SAMPLE_TASKS : [];
	return {
		sample: true,
		tone: rows.length ? "warn" : undefined,
		sub: rows.length ? `${rows.length} items waiting for you` : "No open tasks",
		pill: rows.length ? <Pill tone="warn">{rows.length} open</Pill> : null,
		body: rows.length ? (
			rows.map((row) => <TagRow key={row.title} row={row} />)
		) : (
			<Empty
				icon="tick"
				title="All done"
				text="Approvals, stale data and drafts for you appear here."
			/>
		),
		foot: "Approvals, stale data and drafts",
		link: { href: "/changes", label: "Open Change requests" },
	};
}

export function qualityCard(shown: boolean): CardContent {
	const link = { href: "/quality", label: "Open Data quality" };
	if (!shown)
		return {
			sample: true,
			sub: "No datasets yet",
			body: (
				<Empty
					icon="coverage"
					title="No check results yet"
					text="Results appear once this namespace has datasets."
				/>
			),
			foot: "Sample results",
			link,
		};
	const { datasets, passed, attention, empty, rows } = SAMPLE_QUALITY;
	const total = passed + attention + empty;
	const parts: Share[] = [
		["ok", "passed", passed],
		["warn", "need attention", attention],
		["idle", "no data", empty],
	];
	return {
		sample: true,
		tone: "warn",
		sub: `${total} checks on ${datasets} datasets`,
		pill: <Pill tone="warn">{attention} need attention</Pill>,
		body: (
			<>
				<span className="cap">Checks passed</span>
				<span className="big">{Math.round((100 * passed) / total)}%</span>
				<ShareBar label="Quality check results" parts={parts} />
				<div className="sleg">
					{parts.map(([colour, name, count]) => (
						<span key={name}>
							<i className={COLOURS[colour]} />
							{name} <b>{count}</b>
						</span>
					))}
				</div>
				{rows.map(([name, count]) => (
					<CountRow key={name} href="/quality" name={name} count={`${count} passed`} />
				))}
			</>
		),
		foot: `${rows.length} of ${datasets} datasets`,
		link,
	};
}

export function streamCard(shown: boolean): CardContent {
	const link = { href: "/streams", label: "Open Streams" };
	const foot = "focalor, Egeria and Flink";
	if (!shown)
		return {
			sample: true,
			sub: "No streams yet",
			body: (
				<Empty
					icon="streams"
					title="No streams yet"
					text="Streams from Kafka to a target appear here."
				/>
			),
			foot,
			link,
		};
	const unwell = SAMPLE_PIPELINES.filter((pipeline) => pipeline.health !== "ok");
	const rows: SampleRow[] = [
		...SAMPLE_STREAMS.map((stream): SampleRow => {
			const live = stream.state === "ok";
			return {
				icon: "streams",
				href: "/streams",
				title: stream.id,
				text: `${stream.topic} to ${stream.dest}`,
				tag: live ? "live" : "not onboarded",
				tone: live ? "ok" : "info",
			};
		}),
		...unwell.map(
			(pipeline): SampleRow => ({
				icon: "jobs",
				href: "/streams",
				title: pipeline.name,
				text: `Flink pipeline · ArgoCD ${pipeline.argo}`,
				tag: "need attention",
				tone: "warn",
			}),
		),
	];
	const live = SAMPLE_STREAMS.filter((stream) => stream.state === "ok").length;
	return {
		sample: true,
		tone: unwell.length ? "warn" : undefined,
		sub: `${live} of ${SAMPLE_STREAMS.length} streams live · ${SAMPLE_PIPELINES.length} Flink pipelines`,
		pill: unwell.length ? (
			<Pill tone="warn">
				{unwell.length} {unwell.length === 1 ? "needs" : "need"} attention
			</Pill>
		) : null,
		body: rows.map((row) => <TagRow key={row.title} row={row} />),
		foot,
		link,
	};
}

const STEPS: [href: string, icon: IconName, text: string][] = [
	["/catalog", "catalog", "Find an existing table"],
	["/jobs/new", "build", "Create a job with a form"],
	["/home", "assistant", "Ask how to draft a job"],
	["/runs", "runs", "Preview a rerun or backfill"],
];

export const QUICK_CARD: CardContent = {
	sub: "The most used steps",
	body: (
		<div className="qk">
			{STEPS.map(([href, icon, text]) => (
				<Link
					key={href}
					href={href}
					className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5 hover:border-accent"
					onClick={href === "/home" ? () => openConversation(null) : undefined}
				>
					<span className="tile sm">
						<Ico name={icon} />
					</span>
					{text}
				</Link>
			))}
		</div>
	),
};
