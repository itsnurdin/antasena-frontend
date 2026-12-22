import { CircleHelp, Database, type LucideIcon, Network, ShieldAlert } from "lucide-react";
import type { CatalogSummary as Item } from "@/lib/types";

function Total({
	icon: Icon,
	label,
	value,
	tone,
}: {
	icon: LucideIcon;
	label: string;
	value: number;
	tone: string;
}) {
	return (
		<div className="flex items-center gap-2">
			<Icon size={15} className={tone} aria-hidden="true" />
			<dt className="text-xs text-muted">{label}</dt>
			<dd className="font-semibold tabular-nums">{value}</dd>
		</div>
	);
}

/**
 * Counts for the whole unfiltered inventory, so the cards do not change with the search and
 * filters below. Rendered only for complete coverage: a partial snapshot gets no totals.
 */
export function CatalogSummary({ items }: { items: Item[] }) {
	return (
		<section
			aria-label="Catalog totals"
			className="rounded-lg border border-line bg-surface px-4 py-2"
		>
			<dl className="flex flex-wrap items-center gap-x-8 gap-y-1">
				<Total icon={Database} label="Datasets" value={items.length} tone="text-accent" />
				<Total
					icon={ShieldAlert}
					label="With PII"
					value={items.filter((i) => i.has_pii).length}
					tone="text-warn"
				/>
				<Total
					icon={Network}
					label="Federated"
					value={items.filter((i) => i.federated).length}
					tone="text-info"
				/>
				<Total
					icon={CircleHelp}
					label="Not declared"
					value={items.filter((i) => i.declared === false).length}
					tone="text-muted"
				/>
			</dl>
		</section>
	);
}
