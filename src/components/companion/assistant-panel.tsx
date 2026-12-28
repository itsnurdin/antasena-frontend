"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
	type AssistantSource,
	AssistantStreamError,
	type AssistantTurn,
	assistantApi,
	conversationContext,
	type DatasetBrief,
	type DatasetContext,
	lookupLabel,
	providerDestination,
	providerLabel,
	retryable,
} from "@/lib/assistant-api";
import { AnswerFeedback } from "./answer-feedback";
import { AnswerText, SharedContext } from "./context-panel";
import { CopyAnswer } from "./copy-answer";
import { PauseToggle } from "./pause-toggle";
import { type PetMood, PetSprite } from "./pet-sprite";
import { startersFor, TABLE_STARTERS } from "./starter-questions";
import type { PetWork } from "./work-bubble";

type Line = AssistantTurn & {
	id: number;
	requestId?: string;
	truncated?: boolean;
	context?: DatasetContext | null;
	brief?: DatasetBrief | null;
	sources?: AssistantSource[];
	sha256?: string | null;
	unverified?: string[];
	provider?: string;
	model?: string;
};
type Failure = { message: string; canRetry: boolean };
const SUGGESTIONS = [
	"What can you help with?",
	"Explain Bronze, Silver and Gold",
	"How do I draft a Morax job?",
];
/** After this many seconds the waiting indicator explains that slow replies are normal. */
const SLOW_AFTER = 15;

export function errorMessage(error: unknown): string {
	if (error instanceof AssistantStreamError)
		return "The answer was interrupted and has been discarded. Nothing partial is kept. You can ask again.";
	if (error instanceof ApiError) {
		if (error.status === 401)
			return "Your session expired. Sign in again before asking a question.";
		if (error.status === 403)
			return "You do not have access to AI chat. Contact the administrator.";
		if (error.status === 429)
			return "Too many questions right now. Wait a minute, then try again.";
		if (error.status === 422)
			return "This question or conversation exceeds the accepted limits. Shorten it or clear the chat.";
		if (error.status >= 500)
			return "Lil Nurdin could not reach the assistant. Your question was not answered; try again in a moment.";
	}
	return "Lil Nurdin could not reach the assistant. Check your connection, then try again.";
}

function failureOf(error: unknown): Failure {
	const status = error instanceof ApiError ? error.status : null;
	return { message: errorMessage(error), canRetry: retryable(status) };
}

/** Mounted only while open; closing or a session change discards and cancels this conversation. */
export function AssistantPanel({
	close,
	localHelp,
	sessionAllowed,
	setMood,
	mood,
	paused,
	motionReduced = false,
	togglePause,
	preset,
	onWork,
}: {
	close: () => void;
	localHelp: () => void;
	sessionAllowed: boolean;
	setMood: (mood: PetMood) => void;
	mood: PetMood;
	paused: boolean;
	motionReduced?: boolean;
	togglePause: () => void;
	/** Set by "Ask Lil Nurdin about this table": choose this table; nothing is sent. */
	preset?: { datasetId: string; question?: string; nonce: number } | null;
	/** Reports the phase of the current question for the bubble over the pet; null when idle. */
	onWork?: (work: PetWork | null) => void;
}) {
	const pathname = usePathname();
	const heading = useId();
	const field = useId();
	const hint = useId();
	const datasetField = useId();
	const [attachDataset, setAttachDataset] = useState(false);
	const [datasetId, setDatasetId] = useState("");
	// Off until the person turns it on: looked-up metadata goes to the model.
	const [lookUp, setLookUp] = useState(false);
	const [looking, setLooking] = useState<string | null>(null);
	const [draft, setDraft] = useState("");
	const [lines, setLines] = useState<Line[]>([]);
	// The question being answered: shown in the transcript and restored to the box on failure.
	const [asking, setAsking] = useState<string | null>(null);
	// Provisional streamed text. Never part of the transcript; dropped unless the stream completes.
	const [streamed, setStreamed] = useState("");
	const [outcome, setOutcome] = useState<"done" | "failed" | null>(null);
	const [elapsed, setElapsed] = useState(0);
	const [failure, setFailure] = useState<Failure | null>(null);
	const [sessionLost, setSessionLost] = useState(false);
	const nextId = useRef(0);
	const appliedPreset = useRef<number | null>(null);
	const request = useRef<AbortController | null>(null);
	const input = useRef<HTMLTextAreaElement>(null);
	const end = useRef<HTMLDivElement>(null);
	const latest = useRef<HTMLDivElement>(null);
	const pending = asking !== null;
	const status = useQuery({
		queryKey: ["assistant-capabilities"],
		queryFn: ({ signal }) => assistantApi.capabilities(signal),
		retry: false,
		staleTime: 0,
	});
	useEffect(() => {
		input.current?.focus();
		return () => request.current?.abort();
	}, []);
	useEffect(() => {
		if (!pending) return;
		setElapsed(0);
		const started = Date.now();
		const timer = setInterval(
			() => setElapsed(Math.floor((Date.now() - started) / 1000)),
			1000,
		);
		return () => clearInterval(timer);
	}, [pending]);
	useEffect(() => {
		// A new answer: show its first line, not its end, so long replies read from the top.
		if (lines.length && lines[lines.length - 1].role === "assistant")
			latest.current?.scrollIntoView?.({ block: "start" });
	}, [lines]);
	useEffect(() => {
		if (pending || failure) end.current?.scrollIntoView?.({ block: "nearest" });
	}, [pending, failure]);
	useEffect(() => {
		if (sessionAllowed) return;
		request.current?.abort();
		request.current = null;
		setAsking(null);
		setLines([]);
		setDraft("");
		setAttachDataset(false);
		setDatasetId("");
		setLookUp(false);
	}, [sessionAllowed]);

	useEffect(() => {
		if (preset?.question) setDraft(preset.question);
	}, [preset]);

	const allowed = sessionAllowed && !sessionLost;
	const ready = allowed && status.data?.state === "ready" && !status.isError;
	const provider = status.data?.provider ?? "";
	const useLookup = lookUp && status.data?.lookup === true;
	const datasets = useQuery({
		queryKey: ["assistant-datasets", heading],
		queryFn: ({ signal }) => assistantApi.datasets(signal),
		enabled: attachDataset && ready && status.data?.clickhouse_context === true,
		retry: false,
		staleTime: 0,
		gcTime: 0,
	});
	useEffect(() => {
		if (!preset?.datasetId || appliedPreset.current === preset.nonce) return;
		if (status.data?.clickhouse_context !== true) return;
		appliedPreset.current = preset.nonce;
		setAttachDataset(true);
		setDatasetId(preset.datasetId);
		setLines([]);
		setFailure(null);
	}, [preset, status.data?.clickhouse_context]);
	const contextReady =
		!attachDataset ||
		(!datasets.isError && datasets.data?.datasets.some((item) => item.id === datasetId));
	useEffect(() => {
		if (ready) input.current?.focus();
	}, [ready]);
	const cancel = () => {
		request.current?.abort();
		request.current = null;
		if (asking !== null) setDraft(asking);
		setAsking(null);
		setStreamed("");
		setMood("idle");
		setFailure({
			message: "Stopped waiting. The provider may already have received the question.",
			canRetry: true,
		});
	};
	const submit = async (text: string = draft) => {
		const message = text.trim();
		// Ref as well as state: a double click before the next render must not submit twice.
		if (!ready || !contextReady || !message || message.length > 4000 || request.current) return;
		const controller = new AbortController();
		request.current = controller;
		setAsking(message);
		setDraft("");
		setFailure(null);
		setStreamed("");
		setLooking(null);
		setOutcome(null);
		setMood("thinking");
		try {
			const args: [string, AssistantTurn[], AbortSignal] = [
				message,
				conversationContext(lines),
				controller.signal,
			];
			const reply =
				status.data?.stream === true
					? await assistantApi.askStream(
							...args,
							attachDataset ? datasetId : undefined,
							(piece) => {
								if (request.current === controller)
									setStreamed((old) => old + piece);
							},
							...(useLookup
								? [
										{
											onLookup: (tool: string) => {
												if (request.current === controller)
													setLooking(tool);
											},
										},
									]
								: []),
						)
					: useLookup
						? await assistantApi.ask(
								...args,
								attachDataset ? datasetId : undefined,
								true,
							)
						: attachDataset
							? await assistantApi.ask(...args, datasetId)
							: await assistantApi.ask(...args);
			if (controller.signal.aborted || request.current !== controller) return;
			if (!reply.answer || reply.execution !== "disabled")
				throw new Error("Unsupported response");
			const question: Line = { id: nextId.current++, role: "user", content: message };
			const answer: Line = {
				id: nextId.current++,
				role: "assistant",
				content: reply.answer,
				requestId: reply.request_id,
				truncated: reply.truncated,
				context: reply.context,
				brief: reply.dataset_context ?? null,
				sources: reply.sources ?? [],
				sha256: reply.context_sha256 ?? null,
				unverified: reply.unverified_names ?? [],
				provider: reply.provider,
				model: reply.model,
			};
			setStreamed("");
			setLines((previous) => [...previous, question, answer].slice(-20));
			setOutcome("done");
			setMood("happy");
		} catch (error) {
			if (controller.signal.aborted || request.current !== controller) return;
			if (
				error instanceof ApiError &&
				(error.status === 401 || (error.status === 403 && !attachDataset))
			) {
				setLines([]);
				setDraft("");
				setAttachDataset(false);
				setDatasetId("");
				setLookUp(false);
				setSessionLost(true);
				setFailure({ message: errorMessage(error), canRetry: false });
			} else {
				// Keep the question so the person can retry or edit it; nothing is resent on its own.
				setDraft(message);
				setFailure(
					error instanceof ApiError && error.status === 403 && attachDataset
						? {
								message:
									"Access to this dataset was denied. Choose an authorized dataset or stop sharing dataset metadata.",
								canRetry: false,
							}
						: failureOf(error),
				);
			}
			setMood("sad");
			setOutcome("failed");
		} finally {
			if (request.current === controller) {
				request.current = null;
				setAsking(null);
				setStreamed("");
				setLooking(null);
			}
		}
	};
	const stopRef = useRef(cancel);
	stopRef.current = cancel;
	const phase: PetWork["phase"] | null = pending
		? streamed
			? "answering"
			: "thinking"
		: outcome;
	useEffect(() => {
		if (!onWork) return;
		onWork(phase ? { phase, elapsed, stop: () => stopRef.current() } : null);
	}, [onWork, phase, elapsed]);
	useEffect(() => () => onWork?.(null), [onWork]);
	useEffect(() => {
		if (!outcome) return;
		const timer = setTimeout(() => setOutcome(null), 3000);
		return () => clearTimeout(timer);
	}, [outcome]);
	const lastAssistant = lines.findLastIndex((line) => line.role === "assistant");
	return (
		<section
			role="dialog"
			aria-modal="false"
			aria-labelledby={heading}
			onKeyDown={(event) => {
				if (event.key === "Escape") close();
			}}
			className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden border-line bg-bg text-left text-ink shadow-2xl sm:inset-auto sm:bottom-4 sm:right-4 sm:h-auto sm:max-h-[min(680px,calc(100dvh-2rem))] sm:w-[min(400px,calc(100vw-2rem))] sm:rounded-xl sm:border"
		>
			<div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2 sm:px-4 sm:py-3">
				<span className="relative h-[65px] w-[60px] shrink-0" aria-hidden="true">
					<span className="absolute origin-top-left scale-50">
						<PetSprite mood={mood} paused={paused} />
					</span>
				</span>
				<div className="mr-auto min-w-0">
					<h2 id={heading}>Lil Nurdin</h2>
					<p className="truncate text-xs text-muted">
						{ready && status.data
							? providerLabel(status.data.provider, status.data.model)
							: "Your Antasena companion · questions only"}
					</p>
				</div>
				<PauseToggle
					paused={paused}
					motionReduced={motionReduced}
					togglePause={togglePause}
				/>
				<button
					type="button"
					onClick={close}
					className="rounded-md border border-line px-2 py-1 text-xs"
					aria-label="Close Lil Nurdin chat"
				>
					Close
				</button>
			</div>
			<div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm sm:p-4">
				<div className="flex items-center gap-2">
					<h3 className="mr-auto">AI chat</h3>
					<button
						type="button"
						onClick={localHelp}
						className="rounded-md border border-line px-3 py-1 text-xs"
					>
						Local help
					</button>
				</div>
				<p className="text-xs text-muted">
					AI answers can be mistaken. Your questions and recent chat go to{" "}
					{provider ? providerDestination(provider) : "the configured provider"}. Metadata
					is shared only if you choose it below; no dataset rows are sent. Avoid secrets
					and personal data.
				</p>
				{!allowed ? (
					<output className="block">
						An active organizational session is required. Recover your session, then
						reopen chat.
					</output>
				) : status.isPending ? (
					<output className="block">Checking assistant configuration…</output>
				) : status.isError ? (
					<div role="alert" className="rounded-md border border-bad bg-bad-soft p-3">
						<p>{errorMessage(status.error)}</p>
						<button
							type="button"
							className="mt-1 link"
							onClick={() => status.refetch()}
						>
							Retry connection
						</button>
					</div>
				) : status.data?.state !== "ready" ? (
					<output className="block">{status.data?.message}</output>
				) : (
					<p className="text-xs text-muted">
						Answers come from {providerLabel(status.data.provider, status.data.model)}.
						Actions and approvals are disabled.
					</p>
				)}
				{lines.length === 0 && !pending && (
					<div className="space-y-2">
						<p>Hi, I’m Lil Nurdin. What would you like to understand?</p>
						<div className="flex flex-wrap gap-2">
							{SUGGESTIONS.map((suggestion) => (
								<button
									type="button"
									key={suggestion}
									disabled={pending || !ready}
									className="rounded-full border border-line px-3 py-1.5 text-left text-xs hover:border-accent disabled:opacity-50"
									onClick={() => {
										setDraft(suggestion);
										input.current?.focus();
									}}
								>
									{suggestion}
								</button>
							))}
						</div>
					</div>
				)}
				<div
					role="log"
					aria-label="Conversation"
					aria-live="polite"
					aria-relevant="additions"
					className="space-y-3"
				>
					{lines.map((line, index) => (
						<div
							key={line.id}
							ref={index === lastAssistant ? latest : undefined}
							className={`scroll-mt-2 rounded-lg p-3 motion-safe:animate-[chat-in_200ms_ease-out] ${
								line.role === "user"
									? "ml-8 bg-surface"
									: "mr-2 border border-line bg-bg"
							}`}
						>
							<p className="mb-1 text-xs font-semibold">
								{line.role === "user" ? "You" : "Lil Nurdin"}
							</p>
							{line.role === "assistant" ? (
								<AnswerText answer={line.content} sources={line.sources} />
							) : (
								<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
									{line.content}
								</p>
							)}
							{line.context && (
								<p className="mt-2 text-xs text-muted [overflow-wrap:anywhere]">
									ClickHouse metadata:{" "}
									<a
										className="link"
										href={`/catalog?table=${encodeURIComponent(line.context.table_id)}`}
									>
										{line.context.table_id}
									</a>
									{" · "}
									{line.context.rows === null
										? "Row count unavailable"
										: `${line.context.rows.toLocaleString()} estimated rows`}
									{" · "}
									<time dateTime={line.context.observed_at}>
										{line.context.observed_at}
									</time>
									{line.context.columns_truncated && " · Column list truncated"}
								</p>
							)}
							{!!line.unverified?.length && (
								<p
									role="note"
									className="mt-2 rounded-md bg-warn-soft p-2 text-xs [overflow-wrap:anywhere]"
								>
									Not found in anything Lil Nurdin read:{" "}
									{line.unverified.join(", ")}. The name may be made up, so check
									it in the catalog.
								</p>
							)}
							{line.truncated && (
								<p className="mt-1 text-xs text-muted">
									The answer reached its length limit.
								</p>
							)}
							{line.role === "assistant" && (
								<SharedContext
									sources={line.sources}
									brief={line.brief}
									sha256={line.sha256}
									answer={line.content}
								/>
							)}
							{line.role === "assistant" && (
								<p className="mt-2">
									<CopyAnswer answer={line.content} sources={line.sources} />
								</p>
							)}
							{line.role === "assistant" && line.requestId && (
								<AnswerFeedback requestId={line.requestId} />
							)}
							{line.role === "assistant" && line.provider && (
								<p className="mt-2 text-xs text-muted">
									Answered by {providerLabel(line.provider, line.model)}
								</p>
							)}
						</div>
					))}
				</div>
				{asking !== null && (
					<div className="ml-8 rounded-lg bg-surface p-3 opacity-80">
						<p className="mb-1 text-xs font-semibold">You · sending</p>
						<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{asking}</p>
					</div>
				)}
				{pending && streamed && (
					<div className="mr-2 rounded-lg border border-dashed border-line p-3">
						<p className="mb-1 text-xs font-semibold">
							Lil Nurdin · receiving, not final
						</p>
						<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{streamed}</p>
					</div>
				)}
				{pending && (
					<output className="flex items-center gap-2 text-xs text-muted">
						<span className="flex gap-1" aria-hidden="true">
							{[0, 150, 300].map((delay) => (
								<span
									key={delay}
									className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-bounce"
									style={{ animationDelay: `${delay}ms` }}
								/>
							))}
						</span>
						<span>
							Lil Nurdin is{" "}
							{streamed ? "answering" : looking ? lookupLabel(looking) : "thinking"}…
							{elapsed >= 3 ? ` ${elapsed} s` : ""}
							{elapsed >= SLOW_AFTER &&
								" Still working: self-hosted models can take a minute, especially for the first question."}
						</span>
					</output>
				)}
				{failure && (
					<div role="alert" className="rounded-md border border-bad bg-bad-soft p-3">
						<p>{failure.message}</p>
						<div className="mt-1 flex gap-3 text-xs">
							{failure.canRetry && ready && draft.trim() && (
								<button
									type="button"
									className="link font-medium"
									disabled={pending || !contextReady}
									onClick={() => void submit()}
								>
									Try again
								</button>
							)}
							<button type="button" className="link" onClick={() => setFailure(null)}>
								Dismiss
							</button>
						</div>
					</div>
				)}
				<div ref={end} />
			</div>
			<form
				className="space-y-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4"
				onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}
			>
				{status.data?.lookup === true && (
					<div className="rounded-md border border-line p-2 text-xs">
						<label className="flex items-start gap-2">
							<input
								type="checkbox"
								className="mt-0.5"
								checked={lookUp}
								disabled={!ready || pending}
								onChange={(event) => setLookUp(event.target.checked)}
							/>
							<span>Let Lil Nurdin look things up for this chat</span>
						</label>
						{lookUp && (
							<p className="mt-1 text-muted">
								It can read the table details, jobs, run states and glossary you
								have access to, and sends what it finds to{" "}
								{providerDestination(provider)}. It never reads row values or
								changes anything. Answers take longer.
							</p>
						)}
					</div>
				)}
				{status.data?.clickhouse_context && (
					<fieldset className="space-y-2 rounded-md border border-line p-2 text-xs">
						<legend className="px-1 font-medium">Dataset context (optional)</legend>
						<label className="flex items-start gap-2">
							<input
								type="checkbox"
								className="mt-0.5"
								checked={attachDataset}
								disabled={!ready || pending}
								onChange={(event) => {
									setAttachDataset(event.target.checked);
									setDatasetId("");
									setLines([]);
									setFailure(null);
								}}
							/>
							<span>Share one dataset’s metadata with the AI</span>
						</label>
						{attachDataset && (
							<>
								<div className="rounded-md bg-surface p-2">
									<p>
										<strong>Shared:</strong> the dataset’s declared Morax
										metadata (description, owner, columns, contract, declared
										quality rules, lineage in your namespaces, privacy labels),
										Durin semantics when available, and ClickHouse engine,
										column types and estimated row count.
									</p>
									<p>
										<strong>Never shared:</strong> row values, query results,
										SQL execution, PII rationale, reader roles, policies,
										contact details.
									</p>
									<p>
										<strong>Sent to:</strong> {providerDestination(provider)}.
										Changing this clears the chat.
									</p>
								</div>
								{datasets.isPending ? (
									<output className="block">Loading ClickHouse datasets…</output>
								) : datasets.isError ? (
									<div role="alert">
										<p>
											{datasets.error instanceof ApiError &&
											datasets.error.status === 403
												? "You do not have access to ClickHouse metadata."
												: "ClickHouse metadata could not be loaded. No preview data was substituted."}
										</p>
										<button
											type="button"
											className="link"
											onClick={() => datasets.refetch()}
										>
											Retry ClickHouse connection
										</button>
									</div>
								) : !datasets.data?.datasets.length ? (
									<output className="block">
										No declared ClickHouse datasets are available in your
										namespaces.
									</output>
								) : (
									<>
										<label htmlFor={datasetField}>ClickHouse dataset</label>
										<select
											id={datasetField}
											value={datasetId}
											disabled={pending}
											className="block w-full rounded-md border border-line bg-surface p-2 text-base sm:text-xs"
											onChange={(event) => {
												setDatasetId(event.target.value);
												setLines([]);
												setFailure(null);
											}}
										>
											<option value="">Choose a dataset…</option>
											{datasets.data.datasets.map((item) => (
												<option key={item.id} value={item.id}>
													{item.id}
												</option>
											))}
										</select>
										{datasetId &&
											!datasets.data.datasets.some(
												(item) => item.id === datasetId,
											) && (
												<p role="alert" className="text-bad">
													The table {datasetId} is not available for
													sharing with Lil Nurdin: it may be undeclared,
													outside your namespaces, or not in ClickHouse.
													Choose another table.
												</p>
											)}
										{datasets.data.truncated && (
											<p>Showing the first 500 declared datasets.</p>
										)}
									</>
								)}
							</>
						)}
					</fieldset>
				)}
				<label htmlFor={field} className="text-xs font-medium">
					Ask Lil Nurdin
				</label>
				{ready && !pending && !lines.length && !draft && (
					<fieldset className="flex flex-wrap gap-1.5 text-xs">
						<legend className="mb-1 text-muted">Try asking</legend>
						{(attachDataset && datasetId && contextReady
							? TABLE_STARTERS
							: startersFor(pathname)
						).map((question) => (
							<button
								key={question}
								type="button"
								className="rounded-full border border-line px-2.5 py-1 text-left hover:bg-surface"
								onClick={() => {
									setDraft(question);
									setMood("typing");
									input.current?.focus();
								}}
							>
								{question}
							</button>
						))}
					</fieldset>
				)}
				<textarea
					id={field}
					ref={input}
					value={draft}
					maxLength={4000}
					rows={3}
					disabled={!ready || pending}
					aria-describedby={hint}
					onChange={(event) => {
						setDraft(event.target.value);
						setMood(event.target.value ? "typing" : "idle");
					}}
					onKeyDown={(event) => {
						if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
							event.preventDefault();
							void submit();
						}
					}}
					placeholder="Ask about Antasena or a technical question…"
					className="block w-full resize-y rounded-md border border-line bg-surface p-2 text-base disabled:opacity-60 sm:text-sm"
				/>
				{attachDataset && datasetId && (
					<p className="text-xs [overflow-wrap:anywhere]">
						This question will include metadata of <strong>{datasetId}</strong>.
					</p>
				)}
				<div className="flex flex-wrap items-center gap-3 text-xs">
					<button
						type="submit"
						disabled={!ready || !contextReady || pending || !draft.trim()}
						className="rounded-md bg-accent px-3 py-2 font-medium text-accent-ink disabled:opacity-50"
					>
						Send question
					</button>
					{pending && (
						<button type="button" onClick={cancel} className="link">
							Stop waiting
						</button>
					)}
					<button
						type="button"
						disabled={pending || !lines.length}
						onClick={() => {
							setLines([]);
							setFailure(null);
							setMood("idle");
						}}
						className="ml-auto link disabled:opacity-50"
					>
						Clear chat
					</button>
					<span id={hint} className="w-full text-muted">
						Ctrl+Enter sends. Chat is kept in memory and cleared on close.
					</span>
				</div>
			</form>
		</section>
	);
}
