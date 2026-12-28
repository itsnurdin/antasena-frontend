const MARK = { ok: "✓", warn: "!" };

/** How a planned service is meant to work, one line each. The mark is decoration, not a result. */
export function PlanLines({ lines }: { lines: ["ok" | "warn", string][] }) {
	return lines.map(([tone, text]) => (
		<div key={text}>
			<span className={`dot ${tone}`} aria-hidden="true">
				{MARK[tone]}
			</span>
			<span>{text}</span>
		</div>
	));
}
