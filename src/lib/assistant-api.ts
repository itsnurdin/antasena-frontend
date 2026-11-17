import { apiRequest } from "./api";

export interface AssistantCapabilities {
	name: string;
	state: "disabled" | "unconfigured" | "auth_required" | "ready";
	provider: string;
	model: string | null;
	message: string;
	execution: "disabled";
	clickhouse_context?: boolean;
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

/** Explicit chat plus an optional table ID. Evidence is built and authorized by the BFF. */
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
	): Promise<AssistantReply> => {
		const response = await apiRequest("/api/v1/assistant/messages", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				message,
				history,
				...(datasetId ? { dataset_id: datasetId } : {}),
			}),
			signal,
		});
		const body = (await response.json()) as AssistantReply | null;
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
			(datasetId && body.context?.table_id !== datasetId)
		) {
			throw new Error("Unsupported assistant response");
		}
		return body;
	},
};

/** Bound context independently of the displayed transcript. Match the BFF's 24k/10-turn cap. */
export function conversationContext(turns: AssistantTurn[]): AssistantTurn[] {
	return turns
		.slice(-6)
		.map((turn) => ({ role: turn.role, content: turn.content.slice(0, 3000) }));
}

const PROVIDER_NAMES: Record<string, string> = {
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
	if (provider === "openai") return "OpenAI, a hosted service outside Antasena";
	if (provider === "ollama") return "the Ollama model server run by the operator";
	if (provider === "fake")
		return "a local canned-reply stub (no model, nothing leaves the server)";
	return `the configured provider (${provider})`;
}

/** Failures that a second, explicit attempt may fix. Never retried automatically. */
export function retryable(status: number | null): boolean {
	return status === null || status === 429 || status >= 500;
}
