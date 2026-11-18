import { afterEach, expect, it, vi } from "vitest";
import { setUnauthorizedHandler } from "./api";
import { type AssistantSource, assistantApi, safeAppLink } from "./assistant-api";
import { answerParts, citedNumbers } from "./citations";

const sources: AssistantSource[] = [
	{ n: 1, kind: "knowledge", key: "a#b", title: "Changes: access", link: null },
	{
		n: 2,
		kind: "dataset",
		key: "db.t#declaration",
		title: "db.t: definition",
		link: "/tables/db.t",
	},
];

afterEach(() => {
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
});

it("turns provided numbers into citations and flags invented ones", () => {
	const parts = answerParts("Access is decided in RBAC [1]. Grain is weekly [2][7].", sources);
	expect(parts.map((part) => part.kind)).toEqual([
		"text",
		"citation",
		"text",
		"citation",
		"unverified",
		"text",
	]);
	expect(parts[4]).toEqual({ kind: "unverified", text: "[7]" });
	expect(citedNumbers("[2] then [1] then [2] and [9]", sources)).toEqual([2, 1]);
	expect(answerParts("No markers.", sources)).toEqual([{ kind: "text", text: "No markers." }]);
});

it("renders only same-origin app paths as links", () => {
	expect(safeAppLink("/tables/db.t")).toBe("/tables/db.t");
	expect(safeAppLink("/catalog?table=db.t&tab=lineage")).toBe("/catalog?table=db.t&tab=lineage");
	for (const bad of [
		"//evil.example",
		"https://evil.example",
		"javascript:alert(1)",
		"/\\evil",
		"",
		null,
		7,
	]) {
		expect(safeAppLink(bad)).toBeNull();
	}
});

const base = {
	answer: "Fixture [1]",
	provider: "openai",
	model: "fixture-model",
	request_id: "id",
	truncated: false,
	execution: "disabled",
};

async function ask(body: object, datasetId?: string) {
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
	return assistantApi.ask("q", [], new AbortController().signal, datasetId);
}

it("accepts well-formed sources, brief and hash, and rejects unsafe or inconsistent ones", async () => {
	const sha = "a".repeat(64);
	const reply = await ask({ ...base, sources, context_sha256: sha });
	expect(reply.sources).toHaveLength(2);
	await expect(
		ask({ ...base, sources: [{ ...sources[0], link: "https://evil.example" }] }),
	).rejects.toThrow();
	await expect(
		ask({
			...base,
			sources: [
				{ ...sources[1], n: 1 },
				{ ...sources[0], n: 2 },
			],
		}),
	).resolves.toBeTruthy();
	await expect(ask({ ...base, sources: [sources[1]] })).rejects.toThrow(); // numbering must start at 1
	await expect(ask({ ...base, context_sha256: "not-a-hash" })).rejects.toThrow();
	const brief = {
		table_id: "db.t",
		namespace: "operations",
		observed_at: "2026-11-17T00:00:00+00:00",
		sections: [{ name: "declaration", source: "morax", status: "available", facts: {} }],
	};
	// A brief for a dataset that was not asked about is refused.
	await expect(ask({ ...base, dataset_context: brief })).rejects.toThrow();
	await expect(
		ask({
			...base,
			dataset_context: { ...brief, sections: [{ ...brief.sections[0], status: "bogus" }] },
		}),
	).rejects.toThrow();
});
