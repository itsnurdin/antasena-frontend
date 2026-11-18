import { type AssistantSource, safeAppLink } from "./assistant-api";

export type AnswerPart =
	| { kind: "text"; text: string }
	| { kind: "citation"; n: number; source: AssistantSource }
	| { kind: "unverified"; text: string };

const MARKER = /\[(\d{1,3})\]/g;

/**
 * Split an answer into text and citation markers. Only `[n]` that matches a source that was
 * actually sent becomes a citation; any other number is kept as text but flagged `unverified`,
 * so an invented citation never looks like a real one.
 */
export function answerParts(answer: string, sources: AssistantSource[] = []): AnswerPart[] {
	const byNumber = new Map(sources.map((source) => [source.n, source]));
	const parts: AnswerPart[] = [];
	let last = 0;
	for (const match of answer.matchAll(MARKER)) {
		const index = match.index ?? 0;
		if (index > last) parts.push({ kind: "text", text: answer.slice(last, index) });
		const n = Number(match[1]);
		const source = byNumber.get(n);
		parts.push(
			source ? { kind: "citation", n, source } : { kind: "unverified", text: match[0] },
		);
		last = index + match[0].length;
	}
	if (last < answer.length) parts.push({ kind: "text", text: answer.slice(last) });
	return parts;
}

/** Numbers the answer actually cites, in first-use order (for the source list emphasis). */
export function citedNumbers(answer: string, sources: AssistantSource[] = []): number[] {
	const valid = new Set(sources.map((source) => source.n));
	const seen: number[] = [];
	for (const match of answer.matchAll(MARKER)) {
		const n = Number(match[1]);
		if (valid.has(n) && !seen.includes(n)) seen.push(n);
	}
	return seen;
}

/** Plain text for the clipboard: the answer, then only the sources it cites (same-origin links). */
export function answerWithSources(answer: string, sources: AssistantSource[] = []): string {
	const cited = citedNumbers(answer, sources)
		.map((n) => sources.find((source) => source.n === n))
		.filter((source): source is AssistantSource => source !== undefined);
	if (!cited.length) return answer;
	const lines = cited.map((source) => {
		const link = safeAppLink(source.link);
		return `[${source.n}] ${source.title}${link ? ` (${link})` : ""}`;
	});
	return `${answer}\n\nSources:\n${lines.join("\n")}`;
}
