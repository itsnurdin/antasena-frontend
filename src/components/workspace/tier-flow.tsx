import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CATALOG_TIERS, catalogHref } from "@/lib/catalog-url";
import type { CatalogSummary } from "@/lib/types";

const DATABASES_SHOWN = 5;

/** What each tier is for, in the words of the medallion convention. A label, not a verdict. */
const PURPOSE: Record<(typeof CATALOG_TIERS)[number], string> = {
	bronze: "Landing data",
	silver: "Cleaned data",
	gold: "For consumers",
};
// Whole class names, so Tailwind can see them.
const LOOK: Record<(typeof CATALOG_TIERS)[number], { solid: string; bar: string }> = {
	bronze: { solid: "bg-tier-bronze", bar: "bg-tier-bronze/18" },
	silver: { solid: "bg-tier-silver", bar: "bg-tier-silver/22" },
	gold: { solid: "bg-tier-gold", bar: "bg-tier-gold/20" },
};
const href = (changes: Record<string, string>) => catalogHref(new URLSearchParams(), changes);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function byDatabase(items: CatalogSummary[]) {
	const counts = new Map<string, number>();
	for (const { database } of items) counts.set(database, (counts.get(database) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * The catalog as the path data takes through it: bronze, silver, gold. Every number is counted from
 * the returned datasets and opens exactly those datasets.
 */
export function TierFlow({ items }: { items: CatalogSummary[] }) {
	const tiers = CATALOG_TIERS.map((tier) => {
		const own = items.filter((item) => item.tier === tier);
		return { tier, own, databases: byDatabase(own) };
	});
	// One scale for all three columns: a bar of the same length is the same number of datasets.
	const most = Math.max(1, ...tiers.map(({ databases }) => databases[0]?.[1] ?? 0));
	const tiered = tiers.reduce((sum, { own }) => sum + own.length, 0);
	return (
		<div className="space-y-4">
			{tiered ? (
				<div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
					{tiers.map(({ tier, own }) =>
						own.length ? (
							<span
								key={tier}
								className={LOOK[tier].solid}
								style={{ flexGrow: own.length }}
							/>
						) : null,
					)}
				</div>
			) : null}
			<ol className="grid gap-x-10 gap-y-6 md:grid-cols-3">
				{tiers.map(({ tier, own, databases }, index) => (
					<li key={tier} className="relative min-w-0">
						{index ? (
							<ArrowRight
								size={18}
								aria-hidden="true"
								className="absolute top-3 -left-[29px] text-muted max-md:hidden"
							/>
						) : null}
						<Link
							href={href({ tier })}
							className="group flex items-baseline gap-3 rounded-md"
						>
							<span className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
								{own.length}
							</span>
							<span className="min-w-0">
								<span className="block font-semibold capitalize group-hover:text-accent group-hover:underline group-hover:underline-offset-3">
									{tier}
								</span>
								<span className="block text-xs text-muted">{PURPOSE[tier]}</span>
							</span>
						</Link>
						<ul className="mt-3 space-y-1">
							{databases.slice(0, DATABASES_SHOWN).map(([database, count]) => (
								<li key={database}>
									<Link
										href={href({ tier, database })}
										className="relative flex justify-between gap-3 overflow-hidden rounded-sm px-2 py-1 hover:underline hover:underline-offset-3"
									>
										<span
											aria-hidden="true"
											data-bar={database}
											className={`absolute inset-y-0 left-0 rounded-sm ${LOOK[tier].bar}`}
											style={{ width: `${(count / most) * 100}%` }}
										/>
										<span className="relative truncate">{database}</span>
										<span className="relative tabular-nums text-muted">
											{count}
											<span className="sr-only">
												{` ${tier} ${count === 1 ? "dataset" : "datasets"}`}
											</span>
										</span>
									</Link>
								</li>
							))}
						</ul>
						{databases.length > DATABASES_SHOWN ? (
							<Link
								href={href({ tier })}
								className="link mt-1 ml-2 inline-block text-xs"
							>
								{plural(databases.length - DATABASES_SHOWN, "more database")}
							</Link>
						) : null}
						{own.length === 0 ? (
							<p className="mt-3 text-muted">
								No {tier} datasets are visible to you.
							</p>
						) : null}
					</li>
				))}
			</ol>
			{items.length > tiered ? (
				<p className="text-xs text-muted">
					{plural(items.length - tiered, "more dataset")} without a bronze, silver or gold
					tier.
				</p>
			) : null}
		</div>
	);
}
