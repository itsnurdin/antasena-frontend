import type { JobDetail } from "@/lib/types";
import { scheduleText } from "./schedule";

interface Line {
	text: string;
	note?: string;
}

const quoted = (value: string) => `"${value}"`;

/** What Antasena knows of a job, in the order of a Morax spec. A value nobody declared says so. */
function specLines(job: JobDetail): Line[] {
	const value = (key: string, content: string | null | undefined, missing = "not declared") =>
		content ? { text: `${key}: ${content}` } : { text: `${key}:`, note: missing };
	const list = (key: string, items: string[], missing: string): Line[] =>
		items.length
			? [{ text: `${key}:` }, ...items.map((item) => ({ text: `  - ${item}` }))]
			: [{ text: `${key}:`, note: missing }];
	const window = Object.entries(job.window);
	const words = scheduleText(job.interval);
	return [
		{ text: "", note: job.source_path },
		{ text: "", note: "summary of what is declared for this job, not the file itself" },
		value("name", job.id),
		value("namespace", job.namespace),
		value("owner", job.owner),
		{ text: "schedule:" },
		value("  start_date", job.start_date && quoted(job.start_date)),
		job.interval
			? {
					text: `  interval: ${quoted(job.interval)}`,
					note: words === job.interval ? undefined : words,
				}
			: { text: "  interval:", note: "manual, no schedule" },
		{ text: "labels:" },
		value("  tier", job.tier),
		{ text: "task:" },
		value("  name", job.task),
		value("  output", job.output),
		...(job.preset || window.length
			? [
					{ text: "  window:" },
					value("    preset", job.preset),
					...window.map(([key, content]) => ({
						text: `    ${key}: ${quoted(content)}`,
					})),
				]
			: [{ text: "  window:", note: "no execution window settings defined" }]),
		...list(
			"dependencies",
			job.dependencies.map((id) => `job: ${id}`),
			"none defined",
		),
		...list("hooks", job.hooks, "none defined"),
	];
}

/** Colours a key and a quoted value, as in the code blocks of the design. */
function Code({ text }: { text: string }) {
	const match = /^(\s*(?:- )?)([A-Za-z_][\w.-]*)(:)(.*)$/.exec(text);
	if (!match) return text;
	const [, indent, key, colon, rest] = match;
	return (
		<>
			{indent}
			<span className="k">{key}</span>
			{colon}
			{/^ ".*"$/.test(rest) ? (
				<>
					{" "}
					<span className="s">{rest.slice(1)}</span>
				</>
			) : (
				rest
			)}
		</>
	);
}

export function JobSpec({ job }: { job: JobDetail }) {
	return (
		<>
			<pre className="code">
				{specLines(job).map(({ text, note }, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the lines of one job never move.
					<span key={index}>
						<Code text={text} />
						{note ? <span className="c">{`${text ? "   " : ""}# ${note}`}</span> : null}
						{"\n"}
					</span>
				))}
			</pre>
			<p className="muted mt-2">
				Read only. Changes are made as an MR to morax and go through CI.
			</p>
		</>
	);
}
