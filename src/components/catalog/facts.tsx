import type { ReactNode } from "react";

/** Labels and values, one per line. Its children are `Fact`s. */
export function Facts({ children }: { children: ReactNode }) {
	return <dl className="list">{children}</dl>;
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div>
			<dt className="muted w-[140px] flex-none">{label}</dt>
			<dd className="grow wrap-anywhere">{children}</dd>
		</div>
	);
}

/** A cell without a value, saying why there is none. */
export function None({ children }: { children: ReactNode }) {
	return <span className="muted">{children}</span>;
}

export function count(value: number): string {
	return value.toLocaleString("en-US");
}

export function kindLabel(kind: string): string {
	return kind.replaceAll("_", " ");
}
