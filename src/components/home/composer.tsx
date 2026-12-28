"use client";

import Link from "next/link";
import {
	type KeyboardEvent,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
} from "react";
import { Ico } from "@/components/portal/ico";
import { toast } from "@/components/portal/toast";
import { providerDestination } from "@/lib/assistant-api";
import { catalogHref } from "@/lib/catalog-url";
import {
	ask,
	type Conversation,
	choose,
	countPrivate,
	historyFor,
	isBusy,
	setDraft,
	stopAnswer,
	useHomeChat,
} from "@/lib/home-chat";
import { stirBackdrop } from "./backdrop";
import { ContextWindow } from "./context-window";
import type { Assistant } from "./use-assistant";
import { type MentionOption, mentionAt, useMention } from "./use-mention";

/** The design's assistant-off state: why, and what works without it. */
function OffNote({ assistant, words }: { assistant: Assistant; words: string }) {
	const { reason, retry } = assistant;
	if (!reason) return null;
	return (
		<output className="note block [&_a]:underline">
			{reason}{" "}
			{retry ? (
				<>
					<button type="button" className="underline" onClick={retry}>
						Try again
					</button>
					{" · "}
				</>
			) : null}
			<Link href={catalogHref(new URLSearchParams(), { q: words })}>
				{words ? "Search the catalog for these words" : "Search the catalog"}
			</Link>
			{" · "}
			<Link href="/runs">Latest runs</Link>
			{" · "}
			<Link href="/jobs/new">Job form</Link>
		</output>
	);
}

function SendButton({ busy }: { busy: boolean }) {
	return busy ? (
		<button
			type="button"
			className="snd stop"
			aria-label="Stop the answer"
			onClick={(event) => {
				// Stopping turns this same button into Send before the click ends, and it would send.
				event.preventDefault();
				// The second half of a double click on Send lands here and must not stop the answer.
				if (event.detail < 2) stopAnswer();
			}}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
			</svg>
		</button>
	) : (
		<button type="submit" className="snd" aria-label="Send">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 19V5M6 11l6-6 6 6" />
			</svg>
		</button>
	);
}

/** What the reader should know before this question goes out. Nothing here is sent by itself. */
function Notes({
	assistant,
	open,
	table,
	lookUp,
	draft,
	canShare,
}: {
	assistant: Assistant;
	open?: Conversation;
	table: string | null;
	lookUp: boolean;
	draft: string;
	canShare: boolean;
}) {
	const { capabilities } = assistant;
	const found = countPrivate(draft);
	const to = capabilities ? providerDestination(capabilities.provider) : "";
	const last = open?.turns.findLast((turn) => turn.reply);
	return (
		<>
			{found ? (
				<p className="note">
					Private data or keys in this text: {found}. Masked before sending.
				</p>
			) : null}
			{table && !canShare ? (
				<p role="alert" className="note">
					The metadata of {table} cannot be shared right now. Remove it to ask without it.
				</p>
			) : table ? (
				<p className="muted mx-2.5 mb-1.5 text-[13px]">
					Questions include the declared metadata of <b>{table}</b> (columns, contract,
					quality rules, lineage, privacy labels) and its ClickHouse engine, types and
					estimated row count. Never row values. It goes to {to}.
				</p>
			) : null}
			{last && last.table !== table ? (
				<p className="muted mx-2.5 mb-1.5 text-[13px]">
					The attached table changed, so earlier messages are not sent along.
				</p>
			) : null}
			{lookUp && capabilities?.lookup ? (
				<p className="muted mx-2.5 mb-1.5 text-[13px]">
					It can read the table details, jobs, run states and glossary you have access to,
					and sends what it finds to {to}. It never reads row values or changes anything.
					Answers take longer.
				</p>
			) : null}
		</>
	);
}

export function Composer({
	assistant,
	open,
	box,
}: {
	assistant: Assistant;
	/** The own conversation on screen. An example counts as none: a question starts a new one. */
	open?: Conversation;
	box: RefObject<HTMLTextAreaElement | null>;
}) {
	const { draft, fresh } = useHomeChat();
	const { table, lookUp } = open ?? fresh;
	const { capabilities } = assistant;
	const mention = useMention(assistant);
	const caret = useRef<number | null>(null);
	const area = useRef<HTMLDivElement>(null);
	const busy = isBusy(open);
	const ready = assistant.state === "ready";

	// The box grows with its text, up to six lines.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the text decides the height.
	useLayoutEffect(() => {
		const node = box.current;
		if (!node) return;
		node.style.height = "auto";
		node.style.height = `${Math.min(144, node.scrollHeight)}px`;
		node.style.overflowY = node.scrollHeight > 144 ? "auto" : "hidden";
		if (caret.current === null) return;
		node.setSelectionRange(caret.current, caret.current);
		caret.current = null;
	}, [draft]);

	// The pop-outs above the box take the room that is left, so their first lines stay in view.
	useEffect(() => {
		const form = area.current?.closest("form");
		if (!form || typeof ResizeObserver === "undefined") return;
		const watch = new ResizeObserver(() =>
			form.style.setProperty("--cw", `${form.offsetHeight}px`),
		);
		watch.observe(form);
		return () => watch.disconnect();
	}, []);

	const { look } = mention;
	const listOpen = mention.word !== null;
	const closeList = useCallback(() => look(null), [look]);
	useEffect(() => {
		if (!listOpen) return;
		const down = (event: PointerEvent) => {
			if (!area.current?.contains(event.target as Node)) closeList();
		};
		document.addEventListener("pointerdown", down);
		return () => document.removeEventListener("pointerdown", down);
	});

	const write = (text: string, place: number) => {
		caret.current = place;
		setDraft(text);
		box.current?.focus();
	};
	const pick = (option: MentionOption | undefined) => {
		const node = box.current;
		if (!option || !node) return;
		const end = node.selectionStart;
		const before = draft.slice(0, end).replace(/@[\w.-]*$/, option.shares ? "" : option.name);
		if (option.shares) choose({ table: option.name });
		const gap = option.shares || /^\s/.test(draft.slice(end)) ? "" : " ";
		write(before + gap + draft.slice(end), before.length + gap.length);
		look(null);
	};
	const send = () => {
		if (busy) return;
		if (!draft.trim()) {
			box.current?.focus();
			return toast("Write your question first");
		}
		if (draft.trim().length > 4000)
			return toast("The question is too long: at most 4,000 characters");
		if (!ready) return toast("The assistant is not available. Nothing was sent.");
		if (table && !mention.canShare(table)) return;
		look(null);
		ask({ stream: capabilities?.stream === true });
		box.current?.focus({ preventScroll: true });
	};
	const keys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.nativeEvent.isComposing) return;
		const count = mention.options.length;
		if (listOpen && event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			return look(null);
		}
		if (listOpen && count && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
			event.preventDefault();
			const next = (mention.at + (event.key === "ArrowDown" ? 1 : count - 1)) % count;
			mention.setAt(next);
			return document.getElementById(`ct${next}`)?.scrollIntoView?.({ block: "nearest" });
		}
		if (event.key === "Tab" && event.shiftKey) return look(null);
		if (listOpen && count && (event.key === "Enter" || event.key === "Tab")) {
			event.preventDefault();
			return pick(mention.options[mention.at]);
		}
		if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault();
			send();
		}
	};

	const history = historyFor(open?.turns ?? [], table);
	const characters = history.reduce((sum, turn) => sum + turn.content.length, draft.length);
	return (
		<form
			className="cw"
			onSubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			<div ref={area}>
				{/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is always set, to one of two that take a name. */}
				<div
					className="pvw"
					id="ctm"
					// Without a match there is only a sentence in it, and a list may not hold that.
					role={mention.options.length ? "listbox" : "group"}
					aria-label="Tables, jobs and terms"
					tabIndex={mention.options.length ? 0 : undefined}
					hidden={!listOpen}
				>
					{mention.options.map((option, index) => (
						// biome-ignore lint/a11y/useFocusableInteractive lint/a11y/useKeyWithClickEvents: the message box keeps the focus and handles the keys.
						<div
							key={option.key}
							role="option"
							id={`ct${index}`}
							aria-selected={index === mention.at}
							onPointerDown={(event) => event.preventDefault()}
							onClick={() => pick(option)}
						>
							<span className="tile sm">
								<Ico name={option.icon} />
							</span>
							<span>
								{option.name}
								<small>{option.hint}</small>
							</span>
						</div>
					))}
					{mention.options.length ? null : <p>{mention.nothing}</p>}
				</div>
				<div className="cb">
					{table ? (
						<div className="cxs">
							<span className="cxc">
								<Ico name="cols" />
								{table}
								<button
									type="button"
									aria-label={`Remove ${table}`}
									disabled={busy}
									onClick={() => {
										choose({ table: null });
										box.current?.focus();
									}}
								>
									<Ico name="close" />
								</button>
							</span>
						</div>
					) : null}
					<OffNote assistant={assistant} words={draft.trim()} />
					<Notes
						assistant={assistant}
						open={open}
						table={table}
						lookUp={lookUp}
						draft={draft}
						canShare={table !== null && mention.canShare(table)}
					/>
					<textarea
						ref={box}
						rows={1}
						maxLength={4000}
						placeholder="Ask a question. Type @ to name or attach a table"
						aria-label="Message to the assistant"
						aria-autocomplete="list"
						aria-haspopup="listbox"
						aria-controls="ctm"
						aria-activedescendant={
							listOpen && mention.options.length ? `ct${mention.at}` : undefined
						}
						value={draft}
						onChange={(event) => {
							const { value, selectionStart } = event.target;
							setDraft(value);
							look(mentionAt(value.slice(0, selectionStart)));
							stirBackdrop();
						}}
						onKeyDown={keys}
					/>
					<div className="rw">
						<button
							type="button"
							className="cbt"
							aria-label="Context: name or attach a table, job or term"
							onClick={() => {
								const place = box.current?.selectionStart ?? draft.length;
								const before = draft.slice(0, place);
								const at = before && !/\s$/.test(before) ? " @" : "@";
								write(before + at + draft.slice(place), place + at.length);
								look("");
							}}
						>
							<Ico name="build" />
							Context
						</button>
						<ContextWindow
							assistant={assistant}
							characters={characters}
							masked={open?.masked ?? 0}
							lookUp={lookUp}
						/>
						{capabilities?.lookup ? (
							<button
								type="button"
								className="cbt"
								aria-pressed={lookUp}
								aria-label={`Look-ups ${lookUp ? "on" : "off"}: allow look-ups in this conversation`}
								disabled={busy}
								onClick={() => choose({ lookUp: !lookUp })}
							>
								<Ico name="find" />
								{lookUp ? "Look-ups on" : "Look-ups off"}
							</button>
						) : null}
						<span />
						<span style={{ flex: "none" }}>
							<SendButton busy={busy} />
						</span>
					</div>
				</div>
			</div>
			<p className="ft2">
				{capabilities
					? `Questions and this conversation go to ${providerDestination(capabilities.provider)}. Avoid secrets and personal data. Answers can be wrong.`
					: "Answers can be wrong. Check a draft before you submit it."}
			</p>
		</form>
	);
}
