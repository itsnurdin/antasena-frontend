import { apiRequest } from "./api";

export interface AssistantCapabilities {
	name: string;
	state: "disabled" | "unconfigured" | "auth_required" | "ready";
	provider: string;
	model: string | null;
	message: string;
	execution: "disabled";
	clickhouse_context?: boolean;
	knowledge?: boolean;
	citations?: boolean;
	/** The BFF can stream answers (server-sent events). Off unless the operator enables it. */
	stream?: boolean;
	/** Lil Nurdin can look things up in this person's catalog and jobs when a question opts in. */
	lookup?: boolean;
}

export interface AssistantTurn {
	role: "user" | "assistant";
	content: string;
}

export interface AssistantReply {
	answer: string;
	provider: string;
	model: string;
	request_id: string;
	truncated: boolean;
	execution: "disabled";
	context?: DatasetContext | null;
	/** The declared context layer of the selected dataset (2026-11-17). */
	dataset_context?: DatasetBrief | null;
	/** Numbered citations: exactly what was sent with the question. */
	sources?: AssistantSource[];
	/** SHA-256 of the exact reference text and lookup results the model received; also audited. */
	context_sha256?: string | null;
	/** Lookups that ran for this answer, by tool name. */
	lookups?: string[];
	/** Table names in the answer that nothing the model received contains: probably invented. */
	unverified_names?: string[];
}

export interface AssistantSource {
	n: number;
	kind: "knowledge" | "glossary" | "dataset" | "job";
	key: string;
	title: string;
	link: string | null;
}

export interface BriefSection {
	name:
		| "declaration"
		| "privacy"
		| "contract"
		| "quality"
		| "lineage"
		| "semantics"
		| "clickhouse";
	source: "morax" | "durin" | "clickhouse";
	status: "available" | "unavailable" | "not_declared";
	note?: string | null;
	facts: Record<string, unknown>;
}

export interface DatasetBrief {
	table_id: string;
	namespace: string;
	observed_at: string;
	sections: BriefSection[];
}

const SOURCE_KINDS = new Set(["knowledge", "glossary", "dataset", "job"]);
const SECTION_STATUS = new Set(["available", "unavailable", "not_declared"]);

/** Only same-origin app paths are rendered as links: never `//host`, a scheme, or backslashes. */
export function safeAppLink(link: unknown): string | null {
	if (typeof link !== "string" || link.length > 500) return null;
	if (!link.startsWith("/") || link.startsWith("//") || link.includes("\\")) return null;
	return link;
}

function validSources(value: unknown): value is AssistantSource[] {
	return (
		Array.isArray(value) &&
		value.length <= 50 &&
		value.every(
			(item, index) =>
				item &&
				typeof item === "object" &&
				item.n === index + 1 &&
				SOURCE_KINDS.has(item.kind) &&
				typeof item.key === "string" &&
				typeof item.title === "string" &&
				item.title.length <= 300 &&
				(item.link === null || safeAppLink(item.link) !== null),
		)
	);
}

function validBrief(value: unknown): value is DatasetBrief {
	if (!value || typeof value !== "object") return false;
	const brief = value as DatasetBrief;
	return (
		typeof brief.table_id === "string" &&
		typeof brief.namespace === "string" &&
		typeof brief.observed_at === "string" &&
		Array.isArray(brief.sections) &&
		brief.sections.length <= 10 &&
		brief.sections.every(
			(section) =>
				section &&
				typeof section.name === "string" &&
				SECTION_STATUS.has(section.status) &&
				typeof section.facts === "object" &&
				section.facts !== null,
		)
	);
}

export interface DatasetContext {
	source: "clickhouse";
	table_id: string;
	observed_at: string;
	engine: string;
	rows: number | null;
	rows_kind: "estimate";
	columns: { name: string; type_name: string }[];
	columns_truncated: boolean;
}

export interface AssistantDatasets {
	state: "ready";
	source: "clickhouse";
	datasets: { id: string; namespace: string }[];
	truncated: boolean;
}

function validContext(value: unknown): value is DatasetContext {
	if (!value || typeof value !== "object") return false;
	const context = value as DatasetContext;
	return (
		context.source === "clickhouse" &&
		typeof context.table_id === "string" &&
		context.table_id.length > 0 &&
		context.table_id.length <= 255 &&
		typeof context.observed_at === "string" &&
		Number.isFinite(Date.parse(context.observed_at)) &&
		typeof context.engine === "string" &&
		context.rows_kind === "estimate" &&
		(context.rows === null || (Number.isSafeInteger(context.rows) && context.rows >= 0)) &&
		typeof context.columns_truncated === "boolean" &&
		Array.isArray(context.columns) &&
		context.columns.length <= 100 &&
		context.columns.every(
			(column) =>
				column && typeof column.name === "string" && typeof column.type_name === "string",
		)
	);
}

function validNames(value: unknown): value is string[] {
	return (
		Array.isArray(value) &&
		value.length <= 20 &&
		value.every((name) => typeof name === "string" && name.length <= 300)
	);
}

function checkedReply(body: AssistantReply | null, datasetId?: string): AssistantReply {
	if (
		!body ||
		body.execution !== "disabled" ||
		typeof body.answer !== "string" ||
		!body.answer.trim() ||
		body.answer.length > 24_000 ||
		typeof body.provider !== "string" ||
		typeof body.model !== "string" ||
		typeof body.request_id !== "string" ||
		typeof body.truncated !== "boolean" ||
		(body.context != null && !validContext(body.context)) ||
		(datasetId && body.context?.table_id !== datasetId) ||
		(body.sources !== undefined && !validSources(body.sources)) ||
		(body.dataset_context != null && !validBrief(body.dataset_context)) ||
		(body.dataset_context != null && body.dataset_context.table_id !== datasetId) ||
		(body.lookups !== undefined && !validNames(body.lookups)) ||
		(body.unverified_names !== undefined && !validNames(body.unverified_names)) ||
		(body.context_sha256 != null &&
			(typeof body.context_sha256 !== "string" ||
				!/^[0-9a-f]{64}$/.test(body.context_sha256)))
	) {
		throw new Error("Unsupported assistant response");
	}
	return body as AssistantReply;
}

/** A streamed answer that did not finish. `code` is a fixed BFF code, never provider text. */
export class AssistantStreamError extends Error {
	constructor(readonly code: string) {
		super(code);
		this.name = "AssistantStreamError";
	}
}

const MAX_STREAMED_CHARS = 24_000;
const MAX_STREAM_BUFFER = 600_000;

function parseEvent(block: string): { event: string; data: unknown } | null {
	let event = "message";
	const data: string[] = [];
	for (const line of block.split("\n")) {
		if (line.startsWith("event:")) event = line.slice(6).trim();
		else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
	}
	if (!data.length) return null;
	try {
		return { event, data: JSON.parse(data.join("\n")) };
	} catch {
		throw new AssistantStreamError("stream_invalid");
	}
}

/**
 * Same request as `ask`, answered as server-sent events. `onDelta` receives provisional text; only
 * the final `done` reply (validated exactly like a normal one) counts. Anything else ends in an
 * AssistantStreamError and the caller must discard what it showed. With `lookup` the question allows
 * lookups, and `onLookup` gets the name of each one as it starts.
 */
async function askStream(
	message: string,
	history: AssistantTurn[],
	signal: AbortSignal,
	datasetId: string | undefined,
	onDelta: (text: string) => void,
	lookup?: { onLookup: (tool: string) => void },
): Promise<AssistantReply> {
	const response = await apiRequest("/api/v1/assistant/messages/stream", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			message,
			history,
			...(datasetId ? { dataset_id: datasetId } : {}),
			...(lookup ? { lookup: true } : {}),
		}),
		signal,
	});
	if (!response.body) throw new AssistantStreamError("stream_unavailable");
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let characters = 0;
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			if (buffer.length > MAX_STREAM_BUFFER) throw new AssistantStreamError("stream_invalid");
			for (let end = buffer.indexOf("\n\n"); end !== -1; end = buffer.indexOf("\n\n")) {
				const parsed = parseEvent(buffer.slice(0, end));
				buffer = buffer.slice(end + 2);
				if (!parsed) continue;
				const data = parsed.data as { text?: unknown; code?: unknown; tool?: unknown };
				if (parsed.event === "delta") {
					if (typeof data?.text !== "string")
						throw new AssistantStreamError("stream_invalid");
					characters += data.text.length;
					if (characters > MAX_STREAMED_CHARS)
						throw new AssistantStreamError("stream_invalid");
					onDelta(data.text);
				} else if (parsed.event === "lookup") {
					if (typeof data?.tool === "string") lookup?.onLookup(data.tool);
				} else if (parsed.event === "done") {
					return checkedReply(parsed.data as AssistantReply | null, datasetId);
				} else if (parsed.event === "error") {
					const code =
						typeof data?.code === "string" ? data.code.slice(0, 64) : "stream_error";
					throw new AssistantStreamError(code);
				}
			}
		}
		throw new AssistantStreamError("stream_ended");
	} finally {
		void reader.cancel().catch(() => undefined);
	}
}

/** Explicit chat plus an optional table ID. Evidence is built and authorized by the BFF. */
export type AssistantFeedbackReason = "wrong" | "unclear" | "unsafe" | "other";

export interface FeedbackSummaryData {
	questions?: { answered: number; with_sources: number; without_sources: number; failed: number };
	total: number;
	up: number;
	down: number;
	by_reason: Record<string, number>;
	by_provider: Record<string, { up: number; down: number }>;
	window: string;
}

export const assistantApi = {
	capabilities: async (signal?: AbortSignal): Promise<AssistantCapabilities> => {
		const response = await apiRequest("/api/v1/assistant/capabilities", { signal });
		const body = (await response.json()) as AssistantCapabilities | null;
		if (
			!body ||
			body.execution !== "disabled" ||
			typeof body.message !== "string" ||
			typeof body.provider !== "string" ||
			typeof body.name !== "string" ||
			(body.model !== null && typeof body.model !== "string") ||
			(body.clickhouse_context !== undefined &&
				typeof body.clickhouse_context !== "boolean") ||
			!["disabled", "unconfigured", "auth_required", "ready"].includes(body.state)
		) {
			throw new Error("Unsupported assistant configuration");
		}
		return body;
	},
	feedback: async (
		requestId: string,
		rating: "up" | "down",
		reason?: AssistantFeedbackReason,
	): Promise<void> => {
		await apiRequest("/api/v1/assistant/feedback", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ request_id: requestId, rating, ...(reason ? { reason } : {}) }),
		});
	},
	feedbackSummary: async (): Promise<FeedbackSummaryData> => {
		const response = await apiRequest("/api/v1/assistant/feedback/summary");
		const body = (await response.json()) as FeedbackSummaryData | null;
		if (
			!body ||
			![body.total, body.up, body.down].every(Number.isInteger) ||
			typeof body.window !== "string" ||
			!body.by_reason ||
			!body.by_provider
		) {
			throw new Error("Unsupported feedback summary");
		}
		return body;
	},
	datasets: async (signal?: AbortSignal): Promise<AssistantDatasets> => {
		const response = await apiRequest("/api/v1/assistant/datasets", { signal });
		const body = (await response.json()) as AssistantDatasets | null;
		if (
			!body ||
			body.state !== "ready" ||
			body.source !== "clickhouse" ||
			typeof body.truncated !== "boolean" ||
			!Array.isArray(body.datasets) ||
			body.datasets.length > 500 ||
			!body.datasets.every(
				(item) =>
					item &&
					typeof item.id === "string" &&
					item.id.length > 0 &&
					item.id.length <= 255 &&
					typeof item.namespace === "string",
			)
		) {
			throw new Error("Unsupported ClickHouse dataset response");
		}
		return body;
	},
	ask: async (
		message: string,
		history: AssistantTurn[],
		signal: AbortSignal,
		datasetId?: string,
		lookup?: boolean,
	): Promise<AssistantReply> => {
		const response = await apiRequest("/api/v1/assistant/messages", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				message,
				history,
				...(datasetId ? { dataset_id: datasetId } : {}),
				...(lookup ? { lookup: true } : {}),
			}),
			signal,
		});
		const body = (await response.json()) as AssistantReply | null;
		return checkedReply(body, datasetId);
	},
	askStream: askStream,
};

/** Bound context independently of the displayed transcript. Match the BFF's 24k/10-turn cap. */
export function conversationContext(turns: AssistantTurn[]): AssistantTurn[] {
	return turns
		.slice(-6)
		.map((turn) => ({ role: turn.role, content: turn.content.slice(0, 3000) }));
}

const PROVIDER_NAMES: Record<string, string> = {
	bifrost: "DCI AI gateway (Bifrost)",
	openai: "OpenAI (hosted)",
	ollama: "Ollama (self-hosted)",
	fake: "Canned development replies",
};

/** Human label for the provider/model pair the BFF reports. Unknown names are shown verbatim. */
export function providerLabel(provider: string, model?: string | null): string {
	const name = PROVIDER_NAMES[provider] ?? provider;
	return model ? `${name} · ${model}` : name;
}

/** Where a question and any shared dataset metadata go, in plain words for the consent text. */
export function providerDestination(provider: string): string {
	if (provider === "bifrost") return "DCI's AI gateway (Bifrost)";
	if (provider === "openai") return "OpenAI, a hosted service outside Antasena";
	if (provider === "ollama") return "the Ollama model server run by the operator";
	if (provider === "fake")
		return "a local canned-reply stub (no model, nothing leaves the server)";
	return `the configured provider (${provider})`;
}

const LOOKUP_LABELS: Record<string, string> = {
	search_catalog: "searching the catalog",
	describe_table: "reading a table's details",
	search_jobs: "searching jobs",
	recent_runs: "checking recent runs",
	search_glossary: "checking the glossary",
	search_help: "checking the help text",
};

/** What a running lookup does, in words. An unknown name is never shown as is. */
export function lookupLabel(tool: string): string {
	return LOOKUP_LABELS[tool] ?? "looking something up";
}

/** Failures that a second, explicit attempt may fix. Never retried automatically. */
export function retryable(status: number | null): boolean {
	return status === null || status === 429 || status >= 500;
}
