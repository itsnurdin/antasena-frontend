"use client";

import Link from "next/link";
import type { KeyboardEvent } from "react";
import { CheckLines } from "@/components/governance/check-list";
import { RecordLink, RecordRow } from "@/components/governance/record-list";
import { TaskGraph } from "@/components/jobs/task-graph";
import { PageHead } from "@/components/portal/page-head";
import { Detail, SectionRail, Split } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { useNamespace } from "@/lib/namespace";
import { type SampleStream, streamsOf } from "@/lib/sample/governance-streams";
import { SAMPLE_GATEWAYS, SAMPLE_PIPELINES, SAMPLE_STREAMS } from "@/lib/sample/streams";
import { streamHealth } from "@/lib/sample/streams-build";
import { useUrlFilters } from "@/lib/use-url-filters";
import { GatewayTable, PipelineTable } from "./stream-tables";

const attention = SAMPLE_PIPELINES.filter((pipeline) => pipeline.health !== "ok").length;
const running = SAMPLE_PIPELINES.filter((pipeline) => pipeline.state === "RUNNING").length;
const liveIn = (streams: SampleStream[]) =>
	streams.filter((stream) => stream.state === "ok").length;

const TABS = [
	{ id: "kafka", label: "Kafka streams to target" },
	{ id: "egeria", label: "Egeria data gateway" },
	{ id: "flink", label: "Flink pipelines" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** The whole page is example content, so the one Sample tag is in its box. */
export function StreamsHeader({ streams }: { streams?: SampleStream[] }) {
	return (
		<PageHead
			title="Streams"
			aside={<SampleTag />}
			count={streams?.length === 0 ? { n: 0, label: "stream live" } : undefined}
			strip={
				streams?.length
					? [
							{ n: liveIn(streams), label: "stream live (focalor)" },
							{ n: SAMPLE_GATEWAYS.length, label: "Egeria data gateway" },
							{
								n: `${running}/${SAMPLE_PIPELINES.length}`,
								label: "Flink pipelines running",
							},
							{
								n: attention,
								label: attention === 1 ? "needs attention" : "need attention",
							},
						]
					: undefined
			}
		>
			Data flowing through Kafka: streams to a target through focalor, the Egeria data
			gateway, and Flink pipelines. Only focalor and euis data contracts can be created or
			changed from Antasena. The rest is info and health checks.
		</PageHead>
	);
}

export function StreamsView() {
	const { get, set } = useUrlFilters();
	const { current } = useNamespace();
	const streams = streamsOf(current);
	const tab = TABS.find((item) => item.id === get("tab"))?.id ?? "kafka";

	if (!streams.length)
		return (
			<>
				<StreamsHeader streams={streams} />
				<NoStreams namespace={current} />
			</>
		);
	return (
		<>
			<StreamsHeader streams={streams} />
			<StreamTabs
				value={tab}
				count={streams.length}
				onChange={(id) => set({ tab: id === "kafka" ? "" : id })}
			/>
			{tab === "egeria" ? (
				<GatewayTable />
			) : tab === "flink" ? (
				<PipelineTable />
			) : (
				<KafkaStreams streams={streams} chosen={get("stream")} />
			)}
		</>
	);
}

function NoStreams({ namespace }: { namespace: string | null }) {
	const { all, choose } = useNamespace();
	const other = all.find((name) => SAMPLE_STREAMS.some((stream) => stream.ns === name));
	return (
		<section className="panel">
			<div className="empty">
				<h2>No data yet</h2>
				<p>This page has no sample data for the {namespace} namespace yet.</p>
				{other ? (
					<div>
						<button type="button" className="btn" onClick={() => choose(other)}>
							View {other}
						</button>
					</div>
				) : null}
			</div>
		</section>
	);
}

function StreamTabs({
	value,
	count,
	onChange,
}: {
	value: TabId;
	count: number;
	onChange: (id: TabId) => void;
}) {
	const badges: Record<TabId, [text: string, tone: string]> = {
		kafka: [String(count), ""],
		egeria: [String(SAMPLE_GATEWAYS.length), ""],
		flink: attention ? [`${attention} attention`, "warn"] : ["", ""],
	};
	const move = (event: KeyboardEvent<HTMLDivElement>) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
		const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")];
		const at = tabs.indexOf(document.activeElement as HTMLElement);
		if (!step || at < 0) return;
		event.preventDefault();
		tabs[(at + step + tabs.length) % tabs.length].focus();
	};
	return (
		<div className="tabs" role="tablist" aria-label="Stream type" onKeyDown={move}>
			{TABS.map(({ id, label }) => {
				const [text, tone] = badges[id];
				return (
					<button
						key={id}
						type="button"
						role="tab"
						aria-selected={id === value}
						tabIndex={id === value ? 0 : -1}
						onClick={() => onChange(id)}
					>
						{label}
						{text ? <span className={`bdg ${tone}`}>{text}</span> : null}
					</button>
				);
			})}
		</div>
	);
}

function KafkaStreams({ streams, chosen }: { streams: SampleStream[]; chosen: string }) {
	const selected = streams.find((stream) => stream.id === chosen) ?? streams[0];
	return (
		<Split
			list={
				<section className="panel lb">
					<header>
						<h3 aria-level={2}>Stream</h3>
						<Link href="/streams/new" className="btn sm pri">
							+ New stream
						</Link>
					</header>
					<div className="tw">
						<table aria-label="Streams">
							<thead>
								<tr>
									<th scope="col">Stream</th>
									<th scope="col">Status</th>
								</tr>
							</thead>
							<tbody>
								{streams.map((stream) => (
									<StreamRow
										key={stream.id}
										stream={stream}
										selected={stream === selected}
									/>
								))}
							</tbody>
						</table>
					</div>
				</section>
			}
			rail={
				<SectionRail
					key={`rail:${selected.id}`}
					items={[
						{ id: "stream-flow", label: "Flow", icon: "streams" },
						{ id: "stream-health", label: "Health", icon: "quality" },
					]}
				/>
			}
			detail={<StreamDetail key={selected.id} stream={selected} />}
		/>
	);
}

function StreamRow({ stream, selected }: { stream: SampleStream; selected: boolean }) {
	return (
		<RecordRow selected={selected}>
			<td>
				<b className="mono">
					<RecordLink
						id={stream.id}
						href={`/streams?stream=${encodeURIComponent(stream.id)}`}
						selected={selected}
					/>
				</b>
				<div className="muted">
					{stream.topic} to {stream.dest}
				</div>
				<div className="mt-1">
					<Tag tone="acc">{stream.sink}</Tag>
				</div>
			</td>
			<td>
				{stream.state === "ok" ? (
					<Tag tone="ok">live</Tag>
				) : (
					<Tag tone="info">not onboarded</Tag>
				)}
			</td>
		</RecordRow>
	);
}

function StreamDetail({ stream }: { stream: SampleStream }) {
	return (
		<Detail
			icon="streams"
			title={<span className="mono">{stream.id}</span>}
			label={stream.id}
			sections
			actions={
				<>
					<div className="min-w-0">
						<div className="muted">{stream.note}</div>
					</div>
					<button
						type="button"
						className="btn sm"
						onClick={() => sampleOnly("Change via MR")}
					>
						Change via MR
					</button>
				</>
			}
		>
			<div id="stream-flow">
				<h3>Flow (stream only, separate from catalog lineage)</h3>
				<TaskGraph
					label="Stream flow"
					columns={[
						{ label: "Source", nodes: [{ name: stream.src, detail: "source" }] },
						{
							label: "Topic",
							nodes: [
								{
									name: stream.topic,
									detail: `Kafka topic · ${stream.parts} partitions`,
								},
							],
						},
						{
							label: "Consumer",
							nodes: [{ name: "focalor", detail: stream.group }],
							focus: true,
						},
						{ label: "Target", nodes: [{ name: stream.dest, detail: stream.sink }] },
					]}
				/>
			</div>
			<div id="stream-health">
				<h3>Health check</h3>
				<CheckLines lines={streamHealth(stream)} />
			</div>
		</Detail>
	);
}
