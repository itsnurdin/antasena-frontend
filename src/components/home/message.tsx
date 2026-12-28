"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { AnswerFeedback } from "@/components/companion/answer-feedback";
import { AnswerText, SharedContext } from "@/components/companion/context-panel";
import { Yaml } from "@/components/governance/yaml";
import { Ico } from "@/components/portal/ico";
import { Tag } from "@/components/portal/tag";
import { sampleOnly, toast } from "@/components/portal/toast";
import { type AssistantReply, lookupLabel, providerLabel } from "@/lib/assistant-api";
import { answerWithSources } from "@/lib/citations";
import { askAgain, editLast, type Turn } from "@/lib/home-chat";
import type { SampleConversation } from "@/lib/sample/home";

/** After this many seconds the waiting line explains that slow replies are normal. */
const SLOW_AFTER = 15;

function Question({
	at,
	table,
	arriving,
	children,
}: {
	at: string;
	table?: string | null;
	arriving?: boolean;
	children: string;
}) {
	return (
		<article className={`ms me ${arriving ? "in" : ""}`} aria-label={`You, ${at}`}>
			<div className="bu">
				{table ? (
					<div className="cxs">
						<span className="cxc">
							<Ico name="cols" />
							{table}
						</span>
					</div>
				) : null}
				{children}
			</div>
			<time>{at}</time>
		</article>
	);
}

function Answer({
	at,
	busy = false,
	note,
	children,
}: {
	at: string;
	busy?: boolean;
	/** Beside the time. */
	note?: string;
	children: ReactNode;
}) {
	return (
		<article className={`ms a ${busy ? "in busy" : ""}`} aria-label={`Assistant, ${at}`}>
			<span className="av">
				<Ico name="assistant" />
			</span>
			<div className="bd">
				<div className="nm">
					<b>Antasena AI</b>
					<time>{at}</time>
					{note ? <span className="muted text-xs">{note}</span> : null}
				</div>
				{children}
			</div>
		</article>
	);
}

/** What was done for an answer: open while it happens, folded afterwards. */
function Steps({ steps, working }: { steps: [name: string, text?: string][]; working?: string }) {
	const [open, setOpen] = useState(false);
	if (!steps.length) return null;
	return (
		<details
			className="tl"
			open={Boolean(working) || open}
			onToggle={(event) => {
				if (!working) setOpen(event.currentTarget.open);
			}}
		>
			<summary>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M9 6l6 6-6 6" />
				</svg>
				{working ?? `Steps: ${steps.length}`}
			</summary>
			<ol>
				{steps.map(([name, text], index) => (
					<li
						// biome-ignore lint/suspicious/noArrayIndexKey: steps are only added at the end.
						key={index}
						className={working && index === steps.length - 1 ? "now" : undefined}
					>
						<b>{name}</b>
						{text ? ` ${text}` : null}
					</li>
				))}
			</ol>
		</details>
	);
}

async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast("Copied");
	} catch {
		toast("The browser denied clipboard access");
	}
}

function CopyButton({ text }: { text: string }) {
	return (
		<button type="button" onClick={() => void copy(text)}>
			<Ico name="contracts" />
			Copy
		</button>
	);
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function useElapsed(since: number): number {
	const [now, setNow] = useState(since);
	useEffect(() => {
		const read = () => setNow(Date.now());
		read();
		const timer = setInterval(read, 1000);
		return () => clearInterval(timer);
	}, []);
	return Math.max(0, Math.floor((now - since) / 1000));
}

function Pending({ turn }: { turn: Turn }) {
	const elapsed = useElapsed(turn.startedAt);
	const steps = turn.lookups.map((tool): [string] => [sentence(lookupLabel(tool))]);
	const writing = Boolean(turn.streamed);
	if (!steps.length && !writing) steps.push(["Thinking"]);
	return (
		<Answer at={turn.at} busy note={writing ? "receiving, not final" : undefined}>
			<Steps
				steps={steps}
				working={writing ? undefined : `Working${elapsed >= 3 ? ` · ${elapsed} s` : ""}`}
			/>
			{writing ? (
				<div className="tx">
					<span>{turn.streamed}</span>
					<i className="cur" />
				</div>
			) : null}
			{elapsed >= SLOW_AFTER ? (
				<p className="muted text-[13px]">
					Still working: self-hosted models can take a minute, especially for the first
					question.
				</p>
			) : null}
		</Answer>
	);
}

function ReadFrom({ context }: { context: NonNullable<AssistantReply["context"]> }) {
	return (
		<p className="muted text-xs [overflow-wrap:anywhere]">
			ClickHouse metadata:{" "}
			<Link className="link" href={`/catalog?table=${encodeURIComponent(context.table_id)}`}>
				{context.table_id}
			</Link>
			{" · "}
			{context.rows === null
				? "Row count unavailable"
				: `${context.rows.toLocaleString("en-US")} estimated rows`}
			{" · "}
			<time dateTime={context.observed_at}>{context.observed_at}</time>
			{context.columns_truncated ? " · Column list truncated" : null}
		</p>
	);
}

function Reply({ turn, reply, again }: { turn: Turn; reply: AssistantReply; again?: () => void }) {
	const unseen = reply.unverified_names ?? [];
	return (
		<Answer at={turn.at}>
			<Steps steps={turn.lookups.map((tool) => [sentence(lookupLabel(tool))])} />
			<div className="tx">
				<AnswerText answer={reply.answer} sources={reply.sources} />
			</div>
			{reply.context ? <ReadFrom context={reply.context} /> : null}
			{unseen.length ? (
				<p role="note" className="note [overflow-wrap:anywhere]">
					Not found in anything the assistant read: {unseen.join(", ")}. The name may be
					made up, so check it in the catalog.
				</p>
			) : null}
			{reply.truncated ? (
				<p className="muted text-xs">The answer reached its length limit.</p>
			) : null}
			<SharedContext
				sources={reply.sources}
				brief={reply.dataset_context}
				sha256={reply.context_sha256}
				answer={reply.answer}
			/>
			<div className="tb">
				<CopyButton text={answerWithSources(reply.answer, reply.sources)} />
				{again ? (
					<button type="button" onClick={again}>
						<Ico name="hist" />
						Retry
					</button>
				) : null}
			</div>
			<AnswerFeedback requestId={reply.request_id} />
			<p className="muted text-xs">
				Answered by {providerLabel(reply.provider, reply.model)}
			</p>
		</Answer>
	);
}

function Failed({ turn, again, edit }: { turn: Turn; again?: () => void; edit: () => void }) {
	return (
		<Answer at={turn.at}>
			<div role="alert" className="tx">
				{turn.failure?.message}
			</div>
			{again ? (
				<div className="acts">
					{turn.failure?.canRetry ? (
						<button type="button" className="btn sm" onClick={again}>
							Try again
						</button>
					) : null}
					<button type="button" className="btn sm" onClick={edit}>
						Edit question
					</button>
				</div>
			) : null}
		</Answer>
	);
}

/**
 * One question with its answer. `stream` is null while nothing can be asked. `toBox` moves the
 * keyboard to the message box, because the pressed button goes away with the answer.
 */
export function TurnView({
	turn,
	last,
	stream,
	toBox,
}: {
	turn: Turn;
	last: boolean;
	stream: boolean | null;
	toBox: () => void;
}) {
	const again =
		last && stream !== null
			? () => {
					askAgain({ stream });
					toBox();
				}
			: undefined;
	const edit = () => {
		editLast();
		toBox();
	};
	return (
		<>
			<Question at={turn.at} table={turn.table} arriving={turn.state === "busy"}>
				{turn.question}
			</Question>
			{turn.state === "busy" ? (
				<Pending turn={turn} />
			) : turn.reply ? (
				<Reply turn={turn} reply={turn.reply} again={again} />
			) : (
				<Failed turn={turn} again={again} edit={edit} />
			)}
		</>
	);
}

/** An example of the design, to read only. */
export function SampleTurn({ sample }: { sample: SampleConversation }) {
	return (
		<>
			<Question at={sample.askedAt}>{sample.question}</Question>
			<Answer at={sample.answeredAt}>
				<Steps steps={sample.steps} />
				<div className="tx">
					<span>{sample.answer}</span>
				</div>
				{sample.draft ? (
					<>
						<Yaml text={sample.draft} label="Example job.yaml" />
						<div className="acts">
							<Tag tone="ok">passed first checks</Tag>
							<button
								type="button"
								className="btn sm pri"
								onClick={() => sampleOnly("Open in editor")}
							>
								Open in editor
							</button>
						</div>
					</>
				) : null}
				{sample.actions.length ? (
					<div className="acts">
						{sample.actions.map((action) => (
							<button
								key={action}
								type="button"
								className="btn sm"
								onClick={() => sampleOnly(action)}
							>
								{action}
							</button>
						))}
					</div>
				) : null}
				<div className="tb">
					<CopyButton text={sample.draft ?? sample.answer} />
					<button type="button" onClick={() => sampleOnly("Retry")}>
						<Ico name="hist" />
						Retry
					</button>
				</div>
			</Answer>
		</>
	);
}
