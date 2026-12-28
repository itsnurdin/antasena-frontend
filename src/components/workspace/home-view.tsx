"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Backdrop } from "@/components/home/backdrop";
import { Composer } from "@/components/home/composer";
import { SampleTurn, TurnView } from "@/components/home/message";
import { type Assistant, useAssistant } from "@/components/home/use-assistant";
import { Ico, type IconName } from "@/components/portal/ico";
import { SampleTag } from "@/components/portal/tag";
import {
	admit,
	type Conversation,
	isBusy,
	openConversation,
	setDraft,
	useHomeChat,
} from "@/lib/home-chat";
import { useNamespace, useSession } from "@/lib/namespace";
import { jobsQuery } from "@/lib/queries";
import { SAMPLE_CONVERSATIONS } from "@/lib/sample/home";
import { useShowExamples } from "@/lib/show-examples";
import { latestRuns, useRecentRuns } from "./recent-runs";

/** `proactive_bronze.incident_fetch` is `incident_fetch` in a sentence. */
const shortName = (id: string) => id.split(".").at(-1) ?? id;

type Suggestion = [icon: IconName, tone: "" | "bad" | "warn", text: string];

/** Starting points. The first two appear only when a job of this namespace really failed. */
function useSuggestions(): Suggestion[] {
	const { current } = useNamespace();
	const [examples] = useShowExamples();
	const jobs = useQuery(jobsQuery(examples));
	const runs = useRecentRuns();
	const failed = new Set(
		latestRuns(runs.data?.runs ?? [])
			.filter(({ state }) => state === "failed")
			.map(({ job_id }) => job_id),
	);
	const job = jobs.data?.find(
		({ id, namespace }) => failed.has(id) && (!current || namespace === current),
	);
	const found: Suggestion[] = job
		? [["runs", "bad", `Why did ${shortName(job.id)} fail?`]]
		: [["runs", "", "Which jobs failed in their latest run?"]];
	if (job?.output) found.push(["hist", "warn", `Is table ${shortName(job.output)} up to date?`]);
	return [
		...found,
		["jobs", "", "How do I draft a weekly summary job?"],
		["catalog", "", "Which table holds PUE data?"],
	];
}

function Welcome({ assistant, onPick }: { assistant: Assistant; onPick: (text: string) => void }) {
	const session = useSession();
	const suggestions = useSuggestions();
	const signedIn = session && session.auth_mode !== "disabled";
	const name = signedIn ? session.display_name.trim().split(/\s+/)[0] : "";
	return (
		<div className="wel">
			<span className="gl">
				<i
					style={
						assistant.state === "ready"
							? undefined
							: { background: "var(--muted)", animation: "none" }
					}
				/>
				{assistant.state === "ready" ? `${assistant.label} ready` : assistant.label}
			</span>
			<h1>
				Hello{name ? ` ${name}` : ""}, what data are <em>we working on</em> today?
			</h1>
			<p>
				Ask about the catalog, look into a failed run, or ask how to draft a job or table.
				Every change still goes via an MR.
			</p>
			<div className="sug">
				{suggestions.map(([icon, tone, text]) => (
					<button
						key={text}
						type="button"
						className={`gl ${tone}`}
						title="Puts this question in the box. You send it."
						onClick={() => onPick(text)}
					>
						<Ico name={icon} />
						{text}
					</button>
				))}
			</div>
		</div>
	);
}

/** Follows the conversation: down to a new question, along with its text, then to the answer. */
function useFollow(open: Conversation | undefined) {
	const chat = useRef<HTMLElement>(null);
	const last = open?.turns.at(-1);
	const id = last?.id;
	const text = last?.streamed.length ?? 0;
	const done = last?.reply !== undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: another conversation or question.
	useEffect(() => {
		const node = chat.current;
		if (node && id !== undefined) node.scrollTop = node.scrollHeight;
	}, [open?.id, id]);
	useEffect(() => {
		const node = chat.current;
		if (node && text && node.scrollHeight - node.scrollTop - node.clientHeight < 80)
			node.scrollTop = node.scrollHeight;
	}, [text]);
	const seen = useRef<number | undefined>(undefined);
	useEffect(() => {
		if (id === undefined) return;
		// An answer that has just come in reads from its first line.
		if (done && seen.current === id)
			chat.current?.querySelector(".ms.a:last-child")?.scrollIntoView?.({ block: "start" });
		seen.current = done ? undefined : id;
	}, [id, done]);
	return chat;
}

/** Home is one conversation with the assistant, with earlier ones in the panel beside it. */
export function HomeView() {
	const assistant = useAssistant();
	const chat = useHomeChat();
	const box = useRef<HTMLTextAreaElement>(null);
	const open = chat.conversations.find((item) => item.id === chat.current);
	const sample = open ? undefined : SAMPLE_CONVERSATIONS.find((item) => item.id === chat.current);
	const talking = Boolean(open ?? sample);
	const scroller = useFollow(open);
	const { person } = assistant;

	useEffect(() => admit(person), [person]);
	useEffect(() => {
		document.body.classList.toggle("talk", talking);
		return () => document.body.classList.remove("talk");
	}, [talking]);

	const title = open?.title ?? sample?.title;
	const stream = assistant.capabilities ? assistant.capabilities.stream === true : null;
	return (
		<>
			<Backdrop busy={chat.conversations.some(isBusy)} />
			<div className="hm">
				<div className="ht">
					{title ? <h1>{title}</h1> : null}
					{sample ? (
						<SampleTag what="An example conversation. Nobody asked this and nothing was read." />
					) : null}
					<span className="sp" />
					<button
						type="button"
						className="gl only-m"
						onClick={() =>
							document
								.querySelector<HTMLElement>('.mtop [aria-controls="sn"]')
								?.click()
						}
					>
						<Ico name="hist" />
						<span className="lx">History</span>
					</button>
					<button
						type="button"
						className="gl"
						aria-label="New chat"
						onClick={() => {
							openConversation(null);
							box.current?.focus();
						}}
					>
						<Ico name="build" />
						<span className="lx">New chat</span>
					</button>
				</div>
				<section
					ref={scroller}
					className="chat"
					aria-label="Conversation"
					// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys scroll it.
					tabIndex={0}
				>
					{open ? (
						open.turns.map((turn, index) => (
							<TurnView
								key={turn.id}
								turn={turn}
								last={index === open.turns.length - 1}
								stream={stream}
								toBox={() => box.current?.focus({ preventScroll: true })}
							/>
						))
					) : sample ? (
						<SampleTurn key={sample.id} sample={sample} />
					) : (
						<Welcome
							assistant={assistant}
							onPick={(text) => {
								setDraft(text);
								box.current?.focus();
							}}
						/>
					)}
				</section>
				<Composer assistant={assistant} open={open} box={box} />
				<output className="vh">{chat.said}</output>
			</div>
		</>
	);
}
