import { apiRequest } from "./api";

export interface AssistantCapabilities {
	name: string;
	state: "disabled" | "unconfigured" | "auth_required" | "ready";
	provider: string;
	model: string | null;
	message: string;
	execution: "disabled";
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
}

/** Explicit conversation only: no page contents, dataset records, identity or credentials. */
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
			!["disabled", "unconfigured", "auth_required", "ready"].includes(body.state)
		) {
			throw new Error("Unsupported assistant configuration");
		}
		return body;
	},
	ask: async (
		message: string,
		history: AssistantTurn[],
		signal: AbortSignal,
	): Promise<AssistantReply> => {
		const response = await apiRequest("/api/v1/assistant/messages", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ message, history }),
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
			typeof body.truncated !== "boolean"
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
