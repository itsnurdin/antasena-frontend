import type { ReactNode } from "react";
import type { DriftStatus } from "@/lib/types";

type Tone = "neutral" | "ok" | "warn" | "bad" | "info" | "accent";

const TONES: Record<Tone, string> = {
	neutral: "border-line bg-surface2 text-ink",
	ok: "border-transparent bg-ok-soft text-ok",
	warn: "border-transparent bg-warn-soft text-warn",
	bad: "border-transparent bg-bad-soft text-bad",
	info: "border-transparent bg-info-soft text-info",
	accent: "border-transparent bg-accent-soft text-accent",
};

export function Tag({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
	return (
		<span
			className={`inline-flex items-center whitespace-nowrap rounded-sm border px-1.5 py-px font-mono text-[11px] ${TONES[tone]}`}
		>
			{children}
		</span>
	);
}

const DRIFT: Record<DriftStatus, { tone: Tone; label: string }> = {
	ok: { tone: "ok", label: "same" },
	type_mismatch: { tone: "warn", label: "type differs" },
	missing_live: { tone: "bad", label: "in spec, not in ClickHouse" },
	extra_live: { tone: "warn", label: "in ClickHouse, not in spec" },
	name_only: { tone: "neutral", label: "spec lists name only" },
	no_live: { tone: "neutral", label: "not checked" },
};

export function DriftTag({ status }: { status: DriftStatus }) {
	const { tone, label } = DRIFT[status];
	return <Tag tone={tone}>{label}</Tag>;
}

export function driftLabel(status: DriftStatus): string {
	return DRIFT[status].label;
}

/** A table seen in live ClickHouse that Morax does not declare: no owner, lineage or PII review. */
export function UndeclaredTag() {
	return (
		<span title="Found in ClickHouse but not declared in Morax: no owner, lineage or PII classification.">
			<Tag tone="warn">not in Morax</Tag>
		</span>
	);
}

// Whole class names, so Tailwind can see them.
const TIER_DOTS: Record<string, string> = {
	bronze: "bg-tier-bronze",
	silver: "bg-tier-silver",
	gold: "bg-tier-gold",
};

/** Colour cue only: the tier word always sits beside it. */
export function TierDot({ tier }: { tier: string }) {
	return (
		<span
			aria-hidden="true"
			data-tier-dot={tier}
			className={`size-2 shrink-0 rounded-full ${TIER_DOTS[tier.toLowerCase()] ?? "bg-muted"}`}
		/>
	);
}

/** Neutral and bordered, so it stays apart from the filled PII tag and visible on a selected row. */
export function TierTag({ tier }: { tier: string }) {
	return tier ? (
		<span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-muted/40 bg-surface px-1.5 py-px font-mono text-[11px] text-ink">
			<TierDot tier={tier} />
			{tier}
		</span>
	) : null;
}
