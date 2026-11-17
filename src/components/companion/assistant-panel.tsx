"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
	type AssistantTurn,
	assistantApi,
	conversationContext,
	type DatasetContext,
} from "@/lib/assistant-api";
import { type PetMood, PetSprite } from "./pet-sprite";

type Line = AssistantTurn & { id: number; truncated?: boolean; context?: DatasetContext | null };
const SUGGESTIONS = [
	"What can you help with?",
	"Explain Bronze, Silver and Gold",
	"How do I draft a Morax job?",
];

function errorMessage(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.status === 401)
			return "Your session expired. Sign in again before asking a question.";
		if (error.status === 403)
			return "You do not have access to AI chat. Contact the administrator.";
		if (error.status === 429) return "Too many questions. Wait a minute, then try again.";
		if (error.status === 422)
			return "This question or conversation exceeds the accepted limits. Shorten it or clear the chat.";
	}
	return "Lil Durin could not reach the assistant. Retry when the service is available.";
}

/** Mounted only while open; closing or a session change discards and cancels this conversation. */
export function AssistantPanel({
	close,
	localHelp,
	sessionAllowed,
	setMood,
	mood,
	paused,
	togglePause,
}: {
	close: () => void;
	localHelp: () => void;
	sessionAllowed: boolean;
	setMood: (mood: PetMood) => void;
	mood: PetMood;
	paused: boolean;
	togglePause: () => void;
}) {
	const heading = useId();
	const field = useId();
	const datasetField = useId();
	const [attachDataset, setAttachDataset] = useState(false);
	const [datasetId, setDatasetId] = useState("");
	const [draft, setDraft] = useState("");
	const [lines, setLines] = useState<Line[]>([]);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [sessionLost, setSessionLost] = useState(false);
	const nextId = useRef(0);
	const request = useRef<AbortController | null>(null);
	const input = useRef<HTMLTextAreaElement>(null);
	const end = useRef<HTMLDivElement>(null);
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
		if (lines.length || pending) end.current?.scrollIntoView?.({ block: "nearest" });
	}, [lines, pending]);
	useEffect(() => {
		if (sessionAllowed) return;
		request.current?.abort();
		request.current = null;
		setPending(false);
		setLines([]);
		setDraft("");
		setAttachDataset(false);
		setDatasetId("");
	}, [sessionAllowed]);

	const allowed = sessionAllowed && !sessionLost;
	const ready = allowed && status.data?.state === "ready" && !status.isError;
	const datasets = useQuery({
		queryKey: ["assistant-datasets", heading],
		queryFn: ({ signal }) => assistantApi.datasets(signal),
		enabled: attachDataset && ready && status.data?.clickhouse_context === true,
		retry: false,
		staleTime: 0,
		gcTime: 0,
	});
	const contextReady =
		!attachDataset ||
		(!datasets.isError && datasets.data?.datasets.some((item) => item.id === datasetId));
	useEffect(() => {
		if (ready) input.current?.focus();
	}, [ready]);
	const cancel = () => {
		request.current?.abort();
		request.current = null;
		setPending(false);
		setMood("idle");
		setError("Stopped waiting. The provider may already have received the question.");
	};
	const submit = async () => {
		const message = draft.trim();
		// Ref as well as state: a double click before the next render must not submit twice.
		if (!ready || !contextReady || !message || message.length > 4000 || request.current) return;
		const controller = new AbortController();
		request.current = controller;
		setPending(true);
		setError("");
		setMood("thinking");
		try {
			const args: [string, AssistantTurn[], AbortSignal] = [
				message,
				conversationContext(lines),
				controller.signal,
			];
			const reply = attachDataset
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
				truncated: reply.truncated,
				context: reply.context,
			};
			setLines((previous) => [...previous, question, answer].slice(-20));
			setDraft("");
			setMood("happy");
		} catch (failure) {
			if (controller.signal.aborted || request.current !== controller) return;
			if (
				failure instanceof ApiError &&
				(failure.status === 401 || (failure.status === 403 && !attachDataset))
			) {
				setLines([]);
				setDraft("");
				setAttachDataset(false);
				setDatasetId("");
				setSessionLost(true);
			}
			setError(
				failure instanceof ApiError && failure.status === 403 && attachDataset
					? "Access to this dataset was denied. Choose an authorized dataset or turn off ClickHouse metadata."
					: errorMessage(failure),
			);
			setMood("sad");
		} finally {
			if (request.current === controller) {
				request.current = null;
				setPending(false);
			}
		}
	};
	return (
		<section
			role="dialog"
			aria-modal="false"
			aria-labelledby={heading}
			onKeyDown={(event) => {
				if (event.key === "Escape") close();
			}}
			className="fixed bottom-4 right-4 z-50 flex max-h-[min(640px,calc(100dvh-2rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-line bg-bg text-left text-ink shadow-2xl"
		>
			<header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
				<span className="relative h-[65px] w-[60px] shrink-0" aria-hidden="true">
					<span className="absolute origin-top-left scale-50">
						<PetSprite mood={mood} paused={paused} />
					</span>
				</span>
				<div className="mr-auto">
					<h2 id={heading} className="font-semibold">
						Lil Durin
					</h2>
					<p className="text-xs text-mute">Your Antasena companion · questions only</p>
				</div>
				<button
					type="button"
					aria-label={
						paused
							? "Resume all Lil Durin animations"
							: "Pause all Lil Durin animations"
					}
					onClick={togglePause}
					className="rounded border border-line px-2 py-1 text-xs"
				>
					{paused ? "Play" : "Pause"}
				</button>
				<button
					type="button"
					onClick={close}
					className="rounded border border-line px-2 py-1 text-xs"
					aria-label="Close Lil Durin chat"
				>
					Close
				</button>
			</header>
			<div className="min-h-0 space-y-3 overflow-y-auto p-4 text-sm">
				<button
					type="button"
					onClick={localHelp}
					className="rounded border border-line px-3 py-2 text-xs"
				>
					Local help
				</button>
				<h3 className="font-semibold">AI chat</h3>
				<p className="text-xs text-mute">
					AI answers can be mistaken. Your questions and recent chat go to the configured
					provider. ClickHouse metadata is shared only after you select a dataset below.
					No dataset rows are sent. Avoid secrets and personal data.
				</p>
				{!allowed ? (
					<output>
						An active organizational session is required. Recover your session, then
						reopen chat.
					</output>
				) : status.isPending ? (
					<output>Checking assistant configuration…</output>
				) : status.isError ? (
					<div role="alert">
						<p>{errorMessage(status.error)}</p>
						<button
							type="button"
							className="underline"
							onClick={() => status.refetch()}
						>
							Retry connection
						</button>
					</div>
				) : status.data?.state !== "ready" ? (
					<output>{status.data?.message}</output>
				) : (
					<p className="text-xs text-mute">
						Provider: {status.data.provider} · {status.data.model}. Actions and
						approvals are disabled.
					</p>
				)}
				{lines.length === 0 && (
					<div className="space-y-2">
						<p>Hi, I’m Lil Durin. What would you like to understand?</p>
						{SUGGESTIONS.map((suggestion) => (
							<button
								type="button"
								key={suggestion}
								disabled={pending || !ready}
								className="block rounded-md border border-line px-3 py-2 text-left text-xs hover:border-accent disabled:opacity-50"
								onClick={() => {
									setDraft(suggestion);
									input.current?.focus();
								}}
							>
								{suggestion}
							</button>
						))}
					</div>
				)}
				<div
					role="log"
					aria-label="Conversation"
					aria-live="polite"
					aria-relevant="additions"
					className="space-y-3"
				>
					{lines.map((line) => (
						<div
							key={line.id}
							className={`rounded-lg p-3 ${line.role === "user" ? "bg-surface" : "border border-line"}`}
						>
							<p className="mb-1 text-xs font-semibold">
								{line.role === "user" ? "You" : "Lil Durin"}
							</p>
							<p className="whitespace-pre-wrap break-words">{line.content}</p>
							{line.context && (
								<p className="mt-2 text-xs text-mute">
									ClickHouse metadata:{" "}
									<a
										className="underline"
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
							{line.truncated && (
								<p className="mt-1 text-xs text-mute">
									The answer reached its length limit.
								</p>
							)}
						</div>
					))}
				</div>
				{pending && <output>Lil Durin is thinking…</output>}
				{error && <p role="alert">{error}</p>}
				<div ref={end} />
			</div>
			<form
				className="space-y-2 border-t border-line p-4"
				onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}
			>
				{status.data?.clickhouse_context && (
					<div className="space-y-2 text-xs">
						<label className="flex items-center gap-2">
							<input
								type="checkbox"
								checked={attachDataset}
								disabled={!ready || pending}
								onChange={(event) => {
									setAttachDataset(event.target.checked);
									setDatasetId("");
									setLines([]);
									setError("");
								}}
							/>
							Use ClickHouse metadata
						</label>
						{attachDataset && (
							<>
								<p>
									Share the selected table’s schema and approximate row count with{" "}
									{status.data.provider}. No row values or SQL execution.
								</p>
								{datasets.isPending ? (
									<output>Loading ClickHouse datasets…</output>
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
											className="underline"
											onClick={() => datasets.refetch()}
										>
											Retry ClickHouse connection
										</button>
									</div>
								) : !datasets.data?.datasets.length ? (
									<output>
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
											className="block w-full rounded border border-line bg-surface p-2"
											onChange={(event) => {
												setDatasetId(event.target.value);
												setLines([]);
												setError("");
											}}
										>
											<option value="">Choose a dataset…</option>
											{datasets.data.datasets.map((item) => (
												<option key={item.id} value={item.id}>
													{item.id}
												</option>
											))}
										</select>
										{datasets.data.truncated && (
											<p>Showing the first 500 declared datasets.</p>
										)}
									</>
								)}
							</>
						)}
					</div>
				)}
				<label htmlFor={field} className="text-xs font-medium">
					Ask Lil Durin
				</label>
				<textarea
					id={field}
					ref={input}
					value={draft}
					maxLength={4000}
					rows={3}
					disabled={!ready || pending}
					onChange={(event) => {
						setDraft(event.target.value);
						setMood(event.target.value ? "typing" : "idle");
					}}
					placeholder="Ask about Antasena or a technical question…"
					className="block w-full resize-y rounded-md border border-line bg-surface p-2 text-sm disabled:opacity-60"
				/>
				<div className="flex flex-wrap items-center gap-3 text-xs">
					<button
						type="submit"
						disabled={!ready || !contextReady || pending || !draft.trim()}
						className="rounded-md bg-accent px-3 py-2 font-medium text-accent-ink disabled:opacity-50"
					>
						Send question
					</button>
					{pending && (
						<button type="button" onClick={cancel} className="underline">
							Stop waiting
						</button>
					)}
					<button
						type="button"
						disabled={pending || !lines.length}
						onClick={() => {
							setLines([]);
							setError("");
							setMood("idle");
						}}
						className="ml-auto underline disabled:opacity-50"
					>
						Clear chat
					</button>
					<span className="w-full text-mute">
						Chat is kept in memory and cleared on close. Enter adds a new line.
					</span>
				</div>
			</form>
		</section>
	);
}
