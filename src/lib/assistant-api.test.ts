import { afterEach, expect, it, vi } from "vitest";
import { setUnauthorizedHandler } from "./api";
import { assistantApi, conversationContext } from "./assistant-api";

const configuration = {
	name: "Lil Nurdin",
	state: "ready",
	provider: "openai",
	model: "fixture-model",
	execution: "disabled",
	message: "Questions only",
};
const answer = {
	answer: "Fixture answer",
	provider: "openai",
	model: "fixture-model",
	request_id: "fixture-id",
	truncated: false,
	execution: "disabled",
};
afterEach(() => {
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
});

it("uses authenticated BFF paths with explicit questions and no key or page context", async () => {
	const fetch = vi
		.fn()
		.mockResolvedValueOnce(Response.json(configuration))
		.mockResolvedValueOnce(Response.json(answer));
	vi.stubGlobal("fetch", fetch);
	const signal = new AbortController().signal;
	expect((await assistantApi.capabilities(signal)).name).toBe("Lil Nurdin");
	expect((await assistantApi.ask("Explain Bronze", [], signal)).execution).toBe("disabled");
	expect(fetch.mock.calls[0][0]).toBe("/api/v1/assistant/capabilities");
	const [path, init] = fetch.mock.calls[1];
	expect(path).toBe("/api/v1/assistant/messages");
	expect(init.method).toBe("POST");
	expect(init.credentials).toBe("same-origin");
	expect(init.signal).toBe(signal);
	expect(init.headers.Authorization).toBeUndefined();
	expect(JSON.parse(init.body)).toEqual({ message: "Explain Bronze", history: [] });
});

it("renews a stale cookie once using the existing shared request core", async () => {
	const fetch = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ detail: "expired" }, { status: 401 }))
		.mockResolvedValueOnce(Response.json({}))
		.mockResolvedValueOnce(Response.json(answer));
	vi.stubGlobal("fetch", fetch);
	await assistantApi.ask("Question", [], new AbortController().signal);
	expect(fetch.mock.calls.map(([path]) => path)).toEqual([
		"/api/v1/assistant/messages",
		"/api/auth/refresh",
		"/api/v1/assistant/messages",
	]);
});

it("does not retry an unavailable provider or treat it as a missing session", async () => {
	const fetch = vi
		.fn()
		.mockResolvedValue(Response.json({ detail: "Provider unavailable" }, { status: 503 }));
	const notify = vi.fn();
	setUnauthorizedHandler(notify);
	vi.stubGlobal("fetch", fetch);
	await expect(assistantApi.ask("Question", [], new AbortController().signal)).rejects.toThrow(
		"Provider unavailable",
	);
	expect(fetch).toHaveBeenCalledTimes(1);
	expect(notify).not.toHaveBeenCalled();
});

it("rejects unexpected shapes and enabled execution rather than displaying them", async () => {
	vi.stubGlobal(
		"fetch",
		vi
			.fn()
			.mockResolvedValueOnce(Response.json({ ...configuration, state: "unknown" }))
			.mockResolvedValueOnce(Response.json({ ...answer, answer: { html: "unexpected" } }))
			.mockResolvedValueOnce(Response.json({ ...answer, execution: "enabled" })),
	);
	await expect(assistantApi.capabilities()).rejects.toThrow("Unsupported");
	await expect(assistantApi.ask("Question", [], new AbortController().signal)).rejects.toThrow(
		"Unsupported",
	);
	await expect(assistantApi.ask("Question", [], new AbortController().signal)).rejects.toThrow(
		"Unsupported",
	);
});

it("sends a bounded recent context without persisting conversations", () => {
	const turns = Array.from({ length: 20 }, (_, index) => ({
		role: "user" as const,
		id: index,
		truncated: false,
		content: `${index}: ${"x".repeat(6000)}`,
	}));
	const context = conversationContext(turns);
	expect(context).toHaveLength(6);
	expect(context[0].content.startsWith("14:")).toBe(true);
	expect(context.every((turn) => turn.content.length === 3000)).toBe(true);
	expect(Object.keys(context[0])).toEqual(["role", "content"]);
	expect(turns[0].content.length).toBeGreaterThan(6000);
});

it("loads explicit dataset choices and sends only the selected identifier, never browser evidence", async () => {
	const fetch = vi
		.fn()
		.mockResolvedValueOnce(
			Response.json({
				state: "ready",
				source: "clickhouse",
				truncated: false,
				datasets: [{ id: "facility_silver.federated_pue_weekly", namespace: "operations" }],
			}),
		)
		.mockResolvedValueOnce(
			Response.json({
				...answer,
				context: {
					source: "clickhouse",
					table_id: "facility_silver.federated_pue_weekly",
					observed_at: "2026-11-16T00:00:00+00:00",
					engine: "MergeTree",
					rows: 123,
					rows_kind: "estimate",
					columns: [],
					columns_truncated: false,
				},
			}),
		);
	vi.stubGlobal("fetch", fetch);
	const signal = new AbortController().signal;
	expect((await assistantApi.datasets(signal)).datasets).toHaveLength(1);
	await assistantApi.ask(
		"Explain the columns",
		[],
		signal,
		"facility_silver.federated_pue_weekly",
	);
	expect(fetch.mock.calls[0][0]).toBe("/api/v1/assistant/datasets");
	expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
		message: "Explain the columns",
		history: [],
		dataset_id: "facility_silver.federated_pue_weekly",
	});
});

it("rejects malformed dataset choices and context rather than claiming a verified source", async () => {
	vi.stubGlobal(
		"fetch",
		vi
			.fn()
			.mockResolvedValueOnce(
				Response.json({
					state: "ready",
					source: "preview",
					datasets: [],
					truncated: false,
				}),
			)
			.mockResolvedValueOnce(Response.json({ ...answer, context: { source: "invented" } })),
	);
	await expect(assistantApi.datasets()).rejects.toThrow("Unsupported");
	await expect(assistantApi.ask("Question", [], new AbortController().signal)).rejects.toThrow(
		"Unsupported",
	);
});

it("labels providers and destinations and decides which failures may be retried", async () => {
	const { providerDestination, providerLabel, retryable } = await import("./assistant-api");
	expect(providerLabel("openai", "gpt-4.1-mini")).toBe("OpenAI (hosted) · gpt-4.1-mini");
	expect(providerLabel("bifrost", "qwen")).toBe("DCI AI gateway (Bifrost) · qwen");
	expect(providerDestination("bifrost")).toBe("DCI's AI gateway (Bifrost)");
	expect(providerLabel("ollama", "qwen2.5:3b")).toBe("Ollama (self-hosted) · qwen2.5:3b");
	expect(providerLabel("fake", "canned-v1")).toBe("Canned development replies · canned-v1");
	expect(providerLabel("other", null)).toBe("other");
	expect(providerDestination("openai")).toMatch(/outside Antasena/);
	expect(providerDestination("fake")).toMatch(/nothing leaves/);
	expect(providerDestination("x")).toMatch(/\(x\)/);
	expect([null, 429, 500, 503].every(retryable)).toBe(true);
	expect([401, 403, 422].some(retryable)).toBe(false);
});
