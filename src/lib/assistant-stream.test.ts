import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/api";
import { AssistantStreamError, assistantApi } from "./assistant-api";

vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	apiRequest: vi.fn(),
}));

const reply = {
	answer: "Bronze is landing.",
	provider: "fake",
	model: "canned-v1",
	request_id: "11111111-2222-4333-8444-555555555555",
	truncated: false,
	execution: "disabled",
};

function sseBody(chunks: string[]): Response {
	const encoder = new TextEncoder();
	return new Response(
		new ReadableStream({
			start(controller) {
				for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
				controller.close();
			},
		}),
		{ headers: { "Content-Type": "text/event-stream" } },
	);
}
const delta = (text: string) => `event: delta\ndata: ${JSON.stringify({ text })}\n\n`;
const done = (body: object = reply) => `event: done\ndata: ${JSON.stringify(body)}\n\n`;

beforeEach(() => {
	vi.mocked(apiRequest).mockReset();
});
afterEach(() => vi.clearAllMocks());

it("passes each delta on and resolves with the validated final reply", async () => {
	vi.mocked(apiRequest).mockResolvedValue(
		sseBody([delta("Bronze "), delta("is landing."), done()]),
	);
	const seen: string[] = [];
	const result = await assistantApi.askStream(
		"What is Bronze?",
		[],
		new AbortController().signal,
		undefined,
		(t) => seen.push(t),
	);
	expect(seen).toEqual(["Bronze ", "is landing."]);
	expect(result.answer).toBe("Bronze is landing.");
	const [path, init] = vi.mocked(apiRequest).mock.calls[0];
	expect(path).toBe("/api/v1/assistant/messages/stream");
	expect(init?.method).toBe("POST");
});

it("reassembles events that are split across network chunks", async () => {
	const text = delta("split") + done();
	vi.mocked(apiRequest).mockResolvedValue(
		sseBody([text.slice(0, 9), text.slice(9, 40), text.slice(40)]),
	);
	const seen: string[] = [];
	await assistantApi.askStream("q", [], new AbortController().signal, undefined, (t) =>
		seen.push(t),
	);
	expect(seen).toEqual(["split"]);
});

it("raises a fixed-code error for an error event and for a stream that ends early", async () => {
	vi.mocked(apiRequest).mockResolvedValue(
		sseBody([delta("partial"), `event: error\ndata: {"code":"provider_unavailable"}\n\n`]),
	);
	await expect(
		assistantApi.askStream("q", [], new AbortController().signal, undefined, () => {}),
	).rejects.toMatchObject({ name: "AssistantStreamError", code: "provider_unavailable" });

	vi.mocked(apiRequest).mockResolvedValue(sseBody([delta("cut off")]));
	await expect(
		assistantApi.askStream("q", [], new AbortController().signal, undefined, () => {}),
	).rejects.toBeInstanceOf(AssistantStreamError);
});

it("rejects a final reply that fails the same validation as a normal reply", async () => {
	vi.mocked(apiRequest).mockResolvedValue(sseBody([done({ ...reply, execution: "enabled" })]));
	await expect(
		assistantApi.askStream("q", [], new AbortController().signal, undefined, () => {}),
	).rejects.toThrow("Unsupported assistant response");
});

it("refuses more than 24,000 streamed characters", async () => {
	vi.mocked(apiRequest).mockResolvedValue(sseBody([delta("x".repeat(25_000)), done()]));
	await expect(
		assistantApi.askStream("q", [], new AbortController().signal, undefined, () => {}),
	).rejects.toBeInstanceOf(AssistantStreamError);
});

it("sends the lookup opt-in, reports each lookup and accepts the job source kind", async () => {
	const final = {
		...reply,
		sources: [{ n: 1, kind: "job", key: "lookup#1", title: "Job search", link: "/jobs" }],
		lookups: ["search_jobs"],
		unverified_names: [],
	};
	vi.mocked(apiRequest).mockResolvedValue(
		sseBody([`event: lookup\ndata: {"tool":"search_jobs"}\n\n`, done(final)]),
	);
	const tools: string[] = [];
	const result = await assistantApi.askStream(
		"q",
		[],
		new AbortController().signal,
		undefined,
		() => {},
		{ onLookup: (tool) => tools.push(tool) },
	);
	expect(tools).toEqual(["search_jobs"]);
	expect(result.sources?.[0].kind).toBe("job");
	expect(JSON.parse(String(vi.mocked(apiRequest).mock.calls[0][1]?.body)).lookup).toBe(true);
});

it("does not mention lookups in the request unless the person opted in", async () => {
	vi.mocked(apiRequest).mockResolvedValue(sseBody([done()]));
	await assistantApi.askStream("q", [], new AbortController().signal, undefined, () => {});
	expect(JSON.parse(String(vi.mocked(apiRequest).mock.calls[0][1]?.body))).toEqual({
		message: "q",
		history: [],
	});
});
