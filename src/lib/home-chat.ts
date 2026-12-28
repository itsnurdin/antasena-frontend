import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { errorMessage } from "@/components/companion/assistant-panel";
import { toast } from "@/components/portal/toast";
import { ApiError } from "./api";
import {
	type AssistantReply,
	type AssistantTurn,
	assistantApi,
	conversationContext,
	retryable,
} from "./assistant-api";
import type { Session } from "./operations-api";

/**
 * The conversations of Home. They live in this module, so an answer keeps coming while the reader
 * is on another page. They are never stored: a reload, a sign-out or another person ends them.
 */

export interface Failure {
	message: string;
	canRetry: boolean;
}

export interface Turn {
	id: number;
	question: string;
	/** Clock time of the question, for the reader. */
	at: string;
	startedAt: number;
	/** The table whose metadata went along, if any. */
	table: string | null;
	state: "busy" | "done" | "failed";
	/** Provisional text. Dropped unless the answer completes. */
	streamed: string;
	/** Look-ups by tool name: as they start, then as the reply lists them. */
	lookups: string[];
	reply?: AssistantReply;
	failure?: Failure;
}

interface Choices {
	/** Off until the person turns it on: what is looked up goes to the model. */
	lookUp: boolean;
	table: string | null;
}

export interface Conversation extends Choices {
	id: string;
	title: string;
	/** Addresses and keys taken out of the questions before they were sent. */
	masked: number;
	turns: Turn[];
}

interface HomeChat {
	owner: string | null;
	conversations: Conversation[];
	/** An own conversation, an example, or null for the welcome. */
	current: string | null;
	draft: string;
	/** What the next new conversation starts with. */
	fresh: Choices;
	/** Why the chat was closed and emptied, until the session is good again. */
	lost: string | null;
	/** The latest news for a screen reader. */
	said: string;
}

const NOTHING: Choices = { lookUp: false, table: null };
const EMPTY: HomeChat = {
	owner: null,
	conversations: [],
	current: null,
	draft: "",
	fresh: NOTHING,
	lost: null,
	said: "",
};

let state = EMPTY;
let nextId = 0;
const listeners = new Set<() => void>();
const running = new Map<string, AbortController>();

function set(change: Partial<HomeChat>) {
	state = { ...state, ...change };
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export const readHomeChat = () => state;

function patch(id: string, change: (old: Conversation) => Partial<Conversation>) {
	set({
		conversations: state.conversations.map((item) =>
			item.id === id ? { ...item, ...change(item) } : item,
		),
	});
}

function patchTurn(id: string, turn: number, change: (old: Turn) => Partial<Turn>) {
	patch(id, ({ turns }) => ({
		turns: turns.map((item) => (item.id === turn ? { ...item, ...change(item) } : item)),
	}));
}

const MAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const KEY = /\b(password|passwd|token|secret|api[_-]?key)\s*[:=]\s*\S+/gi;

export const countPrivate = (text: string) =>
	(text.match(MAIL)?.length ?? 0) + (text.match(KEY)?.length ?? 0);
export const maskPrivate = (text: string) =>
	text.replace(MAIL, "[email]").replace(KEY, "$1: [masked]");

/**
 * What goes along with the next question: completed answers only, and none from before the attached
 * table changed, so facts about a table are not sent on once it is no longer shared.
 */
export function historyFor(turns: Turn[], table: string | null): AssistantTurn[] {
	const answered = turns.filter((turn) => turn.reply);
	const from = answered.findLastIndex((turn) => turn.table !== table) + 1;
	return conversationContext(
		answered.slice(from).flatMap((turn) => [
			{ role: "user" as const, content: turn.question },
			{ role: "assistant" as const, content: turn.reply?.answer ?? "" },
		]),
	);
}

export const isBusy = (conversation: Conversation | undefined) =>
	conversation?.turns.at(-1)?.state === "busy";

function failureOf(error: unknown, table: string | null): Failure {
	const status = error instanceof ApiError ? error.status : null;
	if (status === 403 && table)
		return {
			message:
				"Access to this table was denied. Attach a table you may read, or ask without one.",
			canRetry: false,
		};
	return { message: errorMessage(error), canRetry: retryable(status) };
}

async function answer(id: string, turn: Turn, history: AssistantTurn[], stream: boolean) {
	const lookUp = state.conversations.find((item) => item.id === id)?.lookUp === true;
	const controller = new AbortController();
	running.set(id, controller);
	const live = () => running.get(id) === controller;
	const table = turn.table ?? undefined;
	try {
		const reply = stream
			? await assistantApi.askStream(
					turn.question,
					history,
					controller.signal,
					table,
					(piece) => {
						if (live())
							patchTurn(id, turn.id, (old) => ({ streamed: old.streamed + piece }));
					},
					lookUp
						? {
								onLookup: (tool) => {
									if (live())
										patchTurn(id, turn.id, (old) => ({
											lookups: [...old.lookups, tool],
										}));
								},
							}
						: undefined,
				)
			: await assistantApi.ask(turn.question, history, controller.signal, table, lookUp);
		if (!live()) return;
		running.delete(id);
		patchTurn(id, turn.id, (old) => ({
			state: "done",
			streamed: "",
			reply,
			lookups: reply.lookups ?? old.lookups,
		}));
		const shown = window.location.pathname === "/home" && state.current === id;
		set({ said: shown ? `Answer finished. ${reply.answer}` : "Answer finished." });
		const title = state.conversations.find((item) => item.id === id)?.title;
		if (!shown) toast(`Assistant finished: ${title}`);
	} catch (error) {
		if (!live()) return;
		running.delete(id);
		const status = error instanceof ApiError ? error.status : null;
		// The session or the right to chat is gone, so nothing of it stays on screen.
		if (status === 401 || (status === 403 && !turn.table)) return wipe(errorMessage(error));
		const failure = failureOf(error, turn.table);
		patchTurn(id, turn.id, () => ({ state: "failed", streamed: "", failure }));
		set({ said: failure.message });
	}
}

const clock = () => new Date().toTimeString().slice(0, 5);

function start(id: string, question: string, table: string | null, stream: boolean) {
	const conversation = state.conversations.find((item) => item.id === id);
	if (!conversation || running.has(id)) return;
	const turn: Turn = {
		id: nextId++,
		question,
		at: clock(),
		startedAt: Date.now(),
		table,
		state: "busy",
		streamed: "",
		lookups: [],
	};
	const history = historyFor(conversation.turns, table);
	patch(id, ({ turns }) => ({ turns: [...turns, turn] }));
	set({ said: "The assistant is answering." });
	void answer(id, turn, history, stream);
}

/** Sends the message box. An open example is left alone: its text is never part of a question. */
export function ask({ stream }: { stream: boolean }): boolean {
	const text = state.draft.trim();
	const open = state.conversations.find((item) => item.id === state.current);
	if (!text || text.length > 4000 || isBusy(open)) return false;
	const question = maskPrivate(text);
	const { table, lookUp } = open ?? state.fresh;
	const id = open?.id ?? `c${nextId++}`;
	if (!open)
		set({
			conversations: [
				{
					id,
					title: question.length > 46 ? `${question.slice(0, 45)}…` : question,
					masked: 0,
					turns: [],
					table,
					lookUp,
				},
				...state.conversations,
			],
			current: id,
			fresh: NOTHING,
		});
	set({ draft: "" });
	patch(id, (old) => ({ masked: old.masked + countPrivate(text) }));
	start(id, question, table, stream);
	return true;
}

/** Asks the last question of the open conversation again, in place of its answer. */
export function askAgain({ stream }: { stream: boolean }) {
	const open = state.conversations.find((item) => item.id === state.current);
	const last = open?.turns.at(-1);
	if (!open || !last || last.state === "busy") return;
	patch(open.id, ({ turns }) => ({ turns: turns.slice(0, -1) }));
	start(open.id, last.question, last.table, stream);
}

/** Moves the last, unanswered question back to the message box. */
export function editLast() {
	const open = state.conversations.find((item) => item.id === state.current);
	const last = open?.turns.at(-1);
	if (!open || !last || last.state !== "failed") return;
	// What is already typed for the next question stays, under the old one.
	set({ draft: [last.question, state.draft.trim()].filter(Boolean).join("\n\n") });
	if (open.turns.length > 1)
		return patch(open.id, ({ turns }) => ({ turns: turns.slice(0, -1) }));
	set({
		conversations: state.conversations.filter((item) => item !== open),
		current: null,
		fresh: { lookUp: open.lookUp, table: open.table },
	});
}

export function stopAnswer() {
	const id = state.current;
	const last = state.conversations.find((item) => item.id === id)?.turns.at(-1);
	if (!id || last?.state !== "busy") return;
	running.get(id)?.abort();
	running.delete(id);
	patchTurn(id, last.id, () => ({
		state: "failed",
		streamed: "",
		failure: {
			message: "Stopped waiting. The provider may already have received the question.",
			canRetry: true,
		},
	}));
	set({ said: "Answer stopped." });
}

export const openConversation = (id: string | null) =>
	set({ current: id, fresh: NOTHING, said: "" });
export const setDraft = (draft: string) => set({ draft });

/** The look-up and table choices belong to the open conversation, or to the next new one. */
export function choose(change: Partial<Choices>) {
	const open = state.conversations.find((item) => item.id === state.current);
	if (open) patch(open.id, () => change);
	else set({ fresh: { ...state.fresh, ...change } });
}

function wipe(lost: string | null) {
	for (const controller of running.values()) controller.abort();
	running.clear();
	const own = state.conversations.some((item) => item.id === state.current);
	set({ ...EMPTY, owner: state.owner, current: own ? null : state.current, lost });
}

/** Called with whoever is signed in. Another person, or nobody, finds nothing of the last one. */
export function admit(person: string | null) {
	if (state.owner !== person) wipe(null);
	if (state.owner !== person || state.lost) set({ owner: person, lost: null });
}

/** The person who may chat, or null: signed out, refused, or a server without sign-in. */
export function useChatSession(): { person: string | null; stale: boolean; signIn: boolean } {
	const client = useQueryClient();
	const session = useSyncExternalStore(
		// Only new state: the cache also reports a query that is added while a component renders.
		(notify) =>
			client.getQueryCache().subscribe(({ type }) => {
				if (type === "updated") notify();
			}),
		() => client.getQueryState<Session>(["session"]),
		() => undefined,
	);
	const refused = session?.error instanceof ApiError && [401, 403].includes(session.error.status);
	const signIn = session?.data?.auth_mode !== "disabled";
	return {
		person: (signIn && !refused && session?.data?.person_id) || null,
		stale: Boolean(session?.error),
		signIn,
	};
}

export function useHomeChat(): HomeChat {
	const { person } = useChatSession();
	const chat = useSyncExternalStore(subscribe, readHomeChat, () => EMPTY);
	// Until `admit` has run for a new person, nothing of the last one is shown.
	return chat.owner === person ? chat : { ...EMPTY, draft: person ? "" : chat.draft };
}
