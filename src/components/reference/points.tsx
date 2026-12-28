/** A list of statements, each behind the same mark. The mark says nothing about a check. */
export function Points({
	items,
	mark,
	tone,
}: {
	items: string[];
	mark: string;
	tone: "ok" | "idle";
}) {
	return items.map((item) => (
		<div key={item}>
			<span className={`dot ${tone}`} aria-hidden="true">
				{mark}
			</span>
			<span>{item}</span>
		</div>
	));
}
