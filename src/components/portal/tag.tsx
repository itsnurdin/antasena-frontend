import type { ReactNode } from "react";

export type Tone = "" | "ok" | "warn" | "bad" | "info" | "acc";

export function Tag({ tone = "", children }: { tone?: Tone; children: ReactNode }) {
	return <span className={tone ? `tag ${tone}` : "tag"}>{children}</span>;
}

/** Marks a part of a live page that shows example data, not a reading of this platform. */
export function SampleTag({ what = "Example data. Not connected yet." }: { what?: string }) {
	return (
		<span className="tag info" title={what}>
			Sample
		</span>
	);
}
