import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Quoted parts of a value, with the plain text between them. */
function values(text: string): ReactNode[] {
	let at = 0;
	return text.split(/("(?:[^"\\]|\\.)*"|'[^']*')/).map((part) => {
		const key = at;
		at += part.length;
		return /^["']/.test(part) ? (
			<span key={key} className="s">
				{part}
			</span>
		) : (
			part
		);
	});
}

function line(text: string): ReactNode {
	if (/^\s*#/.test(text)) return <span className="c">{text}</span>;
	const found = /^(\s*(?:- )?)([A-Za-z_][\w.-]*)(:.*)$/.exec(text);
	if (!found) return values(text);
	return (
		<>
			{found[1]}
			<span className="k">{found[2]}</span>
			{values(found[3])}
		</>
	);
}

/** A YAML file with its keys, strings and comments set apart. */
export function Yaml({ text, label = "resource.yaml" }: { text: string; label?: string }) {
	let at = 0;
	return (
		<ScrollArea as="pre" label={label} className="code">
			{text.split("\n").map((row, index) => {
				const key = at;
				at += row.length + 1;
				return (
					<span key={key}>
						{index ? "\n" : ""}
						{line(row)}
					</span>
				);
			})}
		</ScrollArea>
	);
}
