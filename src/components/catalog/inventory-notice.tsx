import type { CatalogInventory } from "@/lib/types";

const sourceLabels: Record<CatalogInventory["source"], string> = {
	metadata_service: "Configured metadata service",
	morax_preview: "Preview of declared definitions",
	morax_clickhouse_preview: "Morax and ClickHouse preview",
};

export function InventoryNotice({
	inventory,
	refreshing,
	className = "block px-3 py-2 text-xs",
}: {
	inventory: CatalogInventory;
	refreshing: boolean;
	/** Replaces the default block spacing, so each caller lays the notice out. */
	className?: string;
}) {
	return (
		<output className={className}>
			<span className="block">{sourceLabels[inventory.source]}</span>
			{inventory.coverage === "partial" ? (
				<span className="block font-semibold">
					Partial catalog. Some catalog data is missing or unverified.
				</span>
			) : (
				<span className="block">Complete for this source snapshot.</span>
			)}
			{refreshing && (
				<span className="block">Refreshing. Showing the previous snapshot.</span>
			)}
		</output>
	);
}
