import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { type AssistantReply, AssistantStreamError, assistantApi } from "./assistant-api";
import {
	admit,
	ask,
	askAgain,
	choose,
	editLast,
	maskPrivate,
	openConversation,
	readHomeChat,
	setDraft,
	stopAnswer,
} from "./home-chat";
import { SAMPLE_CONVERSATIONS } from "./sample/home";

vi.mock("./assistant-api", async (original) => ({
	...(await original<typeof import("./assistant-api")>()),
	assistantApi: { ask: vi.fn(), askStream: vi.fn() },
}));

const reply = (answer: string): AssistantReply => ({
	answer,
	provider: "fake",
	model: "fixture",
	request_id: "r",
	truncated: false,
	execution: "disabled",
});
const settle = () => new Promise((done) => setTimeout(done));
const say = (text: string) => {
	setDraft(text);
	return ask({ stream: false });
};
const open = () => {
	const chat = readHomeChat();
	return chat.conversations.find((item) => item.id === chat.current);
};

beforeEach(() => {
	admit("nobody");
	admit("ani");
	openConversation(null);
	vi.mocked(assistantApi.ask).mockImplementation(async (text) => reply(`Answer to ${text}`));
});
afterEach(() => vi.resetAllMocks());

it("sends once, without look-ups or a table, and takes the finished answers along next time", async () => {
	expect(say("first")).toBe(true);
	expect(say("again")).toBe(false);
	await settle();
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	expect(assistantApi.ask).toHaveBeenCalledWith(
		"first",
		[],
		expect.any(AbortSignal),
		undefined,
		false,
	);
	say("second");
	await settle();
	expect(vi.mocked(assistantApi.ask).mock.calls[1][1]).toEqual([
		{ role: "user", content: "first" },
		{ role: "assistant", content: "Answer to first" },
	]);
	expect(open()?.title).toBe("first");
});

it("never sends an example along: a question there starts a new conversation", async () => {
	openConversation(SAMPLE_CONVERSATIONS[0].id);
	say("mine");
	await settle();
	expect(vi.mocked(assistantApi.ask).mock.calls[0][1]).toEqual([]);
	expect(open()?.turns).toHaveLength(1);
});

it("leaves out what was said before the attached table changed", async () => {
	choose({ table: "a.one" });
	say("about one");
	await settle();
	choose({ table: "a.two" });
	say("about two");
	await settle();
	const [, second] = vi.mocked(assistantApi.ask).mock.calls;
	expect(second[1]).toEqual([]);
	expect(second[3]).toBe("a.two");
});

it("allows look-ups only in the conversation where they were turned on", async () => {
	choose({ lookUp: true });
	say("with");
	await settle();
	openConversation(null);
	say("without");
	await settle();
	expect(vi.mocked(assistantApi.ask).mock.calls.map((call) => call[4])).toEqual([true, false]);
});

it("masks addresses and keys before anything is sent or kept", async () => {
	expect(maskPrivate("password: hunter2 and a.b@c.co")).toBe("password: [masked] and [email]");
	say("Mail a.b@c.co");
	await settle();
	expect(vi.mocked(assistantApi.ask).mock.calls[0][0]).toBe("Mail [email]");
	expect(open()?.masked).toBe(1);
	expect(JSON.stringify(readHomeChat())).not.toContain("a.b@c.co");
});

it("drops provisional text when the answer is stopped or breaks off", async () => {
	let signal: AbortSignal | undefined;
	vi.mocked(assistantApi.askStream).mockImplementation(
		(_text, _history, given, _table, piece) => {
			signal = given;
			piece("Half an ans");
			return new Promise(() => {});
		},
	);
	setDraft("slow");
	ask({ stream: true });
	expect(open()?.turns[0].streamed).toBe("Half an ans");
	stopAnswer();
	expect(signal?.aborted).toBe(true);
	expect(open()?.turns[0]).toMatchObject({ state: "failed", streamed: "" });
	expect(open()?.turns[0].failure?.message).toMatch(/may already have received/);

	vi.mocked(assistantApi.askStream).mockImplementation(async (_t, _h, _s, _d, piece) => {
		piece("Half");
		throw new AssistantStreamError("stream_ended");
	});
	askAgain({ stream: true });
	await settle();
	expect(open()?.turns).toHaveLength(1);
	expect(open()?.turns[0]).toMatchObject({ state: "failed", streamed: "" });
	// The question can be changed; it is not sent again by itself.
	editLast();
	expect(readHomeChat().draft).toBe("slow");
	expect(readHomeChat().conversations).toHaveLength(0);
	expect(assistantApi.askStream).toHaveBeenCalledTimes(2);
});

it("empties everything for another person, and ignores a late answer", async () => {
	let finish: (value: AssistantReply) => void = () => {};
	vi.mocked(assistantApi.ask).mockReturnValue(
		new Promise((done) => {
			finish = done;
		}),
	);
	say("private");
	setDraft("half a thought");
	admit("budi");
	finish(reply("late"));
	await settle();
	expect(readHomeChat()).toMatchObject({ owner: "budi", conversations: [], draft: "" });
});

it.each([401, 403])("closes and empties the chat on a %i", async (status) => {
	vi.mocked(assistantApi.ask).mockRejectedValue(new ApiError(status, "no"));
	say("hello");
	await settle();
	expect(readHomeChat().conversations).toHaveLength(0);
	expect(readHomeChat().lost).toBeTruthy();
});

it("keeps the conversation when only the attached table is refused", async () => {
	choose({ table: "a.one" });
	vi.mocked(assistantApi.ask).mockRejectedValue(new ApiError(403, "no"));
	say("hello");
	await settle();
	expect(open()?.turns[0].failure).toMatchObject({ canRetry: false });
	expect(readHomeChat().lost).toBeNull();
});

it("keeps what is already typed when the last question is edited", async () => {
	vi.mocked(assistantApi.ask).mockRejectedValue(new ApiError(503, "down"));
	say("first");
	await settle();
	setDraft("the next one");
	editLast();
	expect(readHomeChat().draft).toBe("first\n\nthe next one");
});
