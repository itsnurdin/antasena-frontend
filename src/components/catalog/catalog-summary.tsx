import { CircleHelp, Database, type LucideIcon, Network, ShieldAlert } from "lucide-react";
import type { CatalogSummary as Item } from "@/lib/types";

function Card({
	icon: Icon,
	label,
	value,
	tone,
}: {
	icon: LucideIcon;
	label: string;
	value: number;
	tone: "accent" | "warn" | "info" | "muted";
}) {
	const chip =
		tone === "warn"
			? "bg-warn-soft text-warn"
			: tone === "info"
				? "bg-info-soft text-info"
				: tone === "muted"
					? "bg-surface2 text-muted"
					: "bg-accent-soft text-accent";
	return (
		<div className="group flex items-center gap-3 rounded-lg border border-line bg-surface p-3 shadow-sm transition motion-safe:hover:-translate-y-0.5 hover:border-accent">
			<span className={`grid size-10 shrink-0 place-items-center rounded-md ${chip}`}>
				<Icon size={18} aria-hidden="true" />
			</span>
			<div className="min-w-0">
				<dt className="truncate text-xs text-muted">{label}</dt>
				<dd className="text-2xl font-semibold tabular-nums">{value}</dd>
			</div>
		</div>
	);
}

/**
 * Counts for the whole unfiltered inventory, so the cards do not change with the search and
 * filters below. Rendered only for complete coverage: a partial snapshot gets no totals.
 */
export function CatalogSummary({ items }: { items: Item[] }) {
	return (
		<section aria-label="Catalog totals" className="space-y-2">
			<h2 className="eyebrow">In this catalog</h2>
			<dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<Card icon={Database} label="Datasets" value={items.length} tone="accent" />
				<Card
					icon={ShieldAlert}
					label="With PII"
					value={items.filter((i) => i.has_pii).length}
					tone="warn"
				/>
				<Card
					icon={Network}
					label="Federated"
					value={items.filter((i) => i.federated).length}
					tone="info"
				/>
				<Card
					icon={CircleHelp}
					label="Not declared"
					value={items.filter((i) => i.declared === false).length}
					tone="muted"
				/>
			</dl>
		</section>
	);
}
