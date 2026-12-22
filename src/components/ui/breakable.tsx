import { Fragment } from "react";

/** A long dataset id or path that wraps after `.`, `_` or `/` rather than mid-word. */
export function Breakable({ text }: { text: string }) {
	// The parts never reorder, so their offset is a stable key.
	let offset = 0;
	return text.split(/(?<=[._/])/).map((part) => {
		const key = offset;
		offset += part.length;
		return (
			<Fragment key={key}>
				{part}
				<wbr />
			</Fragment>
		);
	});
}
