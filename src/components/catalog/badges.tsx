import type { ReactNode } from "react";
import { Tag as PortalTag } from "@/components/portal/tag";
import type { DriftStatus } from "@/lib/types";

type Tone = "neutral" | "ok" | "warn" | "bad" | "info" | "accent";

/** The portal tag under the tone names older pages use. New code uses `portal/tag` itself. */
export function Tag({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
	return (
		<PortalTag tone={tone === "neutral" ? "" : tone === "accent" ? "acc" : tone}>
			{children}
		</PortalTag>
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

/** What a list row and the open record say about a table, in the same order and tones. */
export function RecordTags({
	table,
}: {
	table: {
		tier: string;
		federated: boolean | null;
		has_pii: boolean | null;
		example: boolean | null;
		declared?: boolean;
	};
}) {
	return (
		<>
			{table.tier ? (
				<Tag tone="accent">{table.tier}</Tag>
			) : (
				<span title="No tier is declared for this table.">
					<Tag>no tier</Tag>
				</span>
			)}
			{table.federated ? <Tag tone="info">federated</Tag> : null}
			{table.has_pii ? <Tag tone="warn">PII</Tag> : null}
			{table.declared === false ? (
				<span title="Found in ClickHouse but not declared in Morax: no owner, lineage or PII classification.">
					<Tag tone="warn">not in Morax</Tag>
				</span>
			) : null}
			{table.example ? <Tag>example</Tag> : null}
		</>
	);
}
