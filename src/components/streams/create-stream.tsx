"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { CheckLines } from "@/components/governance/check-list";
import { Yaml } from "@/components/governance/yaml";
import { PageHead, PageMeta } from "@/components/portal/page-head";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import type { CheckLine } from "@/lib/sample/governance";
import { SAMPLE_SCHEMAS } from "@/lib/sample/streams";
import {
	NEW_STREAM,
	SINKS,
	type Sink,
	type StreamDraft,
	streamConfig,
	verifyStream,
} from "@/lib/sample/streams-build";

type TextKey = "name" | "topic" | "group" | "target" | "batch" | "flush" | "retry";

/** The form stays in this page: it is checked against the example streams and sent nowhere. */
export function CreateStream() {
	const [draft, setDraft] = useState(NEW_STREAM);
	const [checks, setChecks] = useState<CheckLine[] | null>(null);
	/** An edit makes the last result stale. */
	const change = (part: Partial<StreamDraft>) => {
		setDraft((old) => ({ ...old, ...part }));
		setChecks(null);
	};
	const text = (key: TextKey, label: string, hint?: string) => (
		<Field id={`stream-${key}`} label={label} hint={hint}>
			<input
				id={`stream-${key}`}
				value={draft[key]}
				onChange={(event) => change({ [key]: event.target.value })}
			/>
		</Field>
	);

	return (
		<>
			<PageMeta value={{ icon: "stream_build" }}>
				<PageHead
					title="Create stream"
					aside={
						<div className="chips justify-end">
							<Tag tone="warn">MR target repo: not decided yet</Tag>
							<SampleTag />
						</div>
					}
				>
					Consume one Kafka topic and write it to a target through focalor. The Protobuf
					data contract comes from euis. The result is an MR, not a direct change. Flink
					pipelines and the Egeria data gateway are not created here.
				</PageHead>
			</PageMeta>
			<div className="split" style={{ gridTemplateColumns: "minmax(0,6fr) minmax(0,6fr)" }}>
				<section className="panel">
					<header>
						<h3 aria-level={2}>Configuration</h3>
					</header>
					<div className="pb">
						<div className="form">
							{text("name", "Stream name")}
							{text("topic", "Kafka topic", "must already exist")}
							{text("group", "Consumer group", "empty uses focalor-<name>")}
							<Field
								id="stream-schema"
								label="Data contract (euis)"
								hint={
									<>
										Only registered contracts can be used.{" "}
										<Link href="/contracts/new" className="btn sm ml-1">
											+ New data contract
										</Link>
									</>
								}
							>
								<select
									id="stream-schema"
									value={draft.schema}
									onChange={(event) => change({ schema: event.target.value })}
								>
									{SAMPLE_SCHEMAS.map(({ domain, reg }) => (
										<option key={domain} value={domain}>
											{reg === "registered"
												? domain
												: `${domain} (not registered)`}
										</option>
									))}
								</select>
							</Field>
							<Field id="stream-sink" label="Target">
								<select
									id="stream-sink"
									value={draft.sink}
									onChange={(event) => {
										const sink = event.target.value as Sink;
										change({ sink, target: SINKS[sink].target });
									}}
								>
									{Object.entries(SINKS).map(([sink, { label }]) => (
										<option key={sink} value={sink}>
											{label}
										</option>
									))}
								</select>
							</Field>
							{text("target", SINKS[draft.sink].field)}
							{text("batch", "Batch size")}
							{text("flush", "Flush every (seconds)")}
							{text("retry", "Maximum retries")}
							<div className="field">
								<label htmlFor="stream-dead-letter">Dead letter</label>
								<label
									htmlFor="stream-dead-letter"
									className="flex items-center gap-1.5 text-[13px] font-normal"
								>
									<input
										id="stream-dead-letter"
										type="checkbox"
										className="my-[3px] mr-[3px] ml-1"
										checked={draft.deadLetter}
										onChange={(event) =>
											change({ deadLetter: event.target.checked })
										}
									/>{" "}
									isolate poison messages
								</label>
							</div>
						</div>
						<div className="mt-3.5 flex gap-2">
							<button
								type="button"
								className="btn"
								onClick={() => setChecks(verifyStream(draft))}
							>
								Verify
							</button>
							<button
								type="button"
								className="btn pri"
								disabled={!checks?.every(([state]) => state !== "bad")}
								onClick={() => sampleOnly("Open MR")}
							>
								Open MR
							</button>
						</div>
					</div>
				</section>
				<section className="panel">
					<header>
						<h3 aria-level={2}>Results and preview</h3>
					</header>
					<div className="pb grid gap-3.5">
						<div aria-live="polite">
							{checks ? (
								<CheckLines lines={checks} />
							) : (
								<p className="muted">
									Not verified yet. Verify checks the topic, the schema in euis,
									the target name and the reliability settings.
								</p>
							)}
						</div>
						<Yaml text={streamConfig(draft)} label="Stream configuration" />
						<p className="muted">
							The config format is a sample. How focalor accepts a new tenant through
							configuration is not verified yet, and the second tenant (sdcos_alarm)
							is not onboarded.
						</p>
					</div>
				</section>
			</div>
		</>
	);
}

function Field({
	id,
	label,
	hint,
	children,
}: {
	id: string;
	label: string;
	hint?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="field">
			<label htmlFor={id}>{label}</label>
			{children}
			{hint ? <small>{hint}</small> : null}
		</div>
	);
}
