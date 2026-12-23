import type { CatalogFilters } from "@/lib/types";

/** Tiers the catalog chips offer. A URL tier outside this list is ignored, never sent. */
export const CATALOG_TIERS = ["bronze", "silver", "gold"] as const;

/** URL keys owned by the catalog filters. `table` and `tab` belong to the detail pane. */
export const CATALOG_FILTER_KEYS = [
	"q",
	"namespace",
	"database",
	"kind",
	"tier",
	"pii",
	"federated",
	"examples",
] as const;

type Readable = Pick<URLSearchParams, "get" | "toString">;

function text(params: Readable, key: string): string | undefined {
	return params.get(key)?.trim() || undefined;
}

/** Catalog filters as stated by the URL. Absent or malformed values mean "no filter". */
export function readCatalogFilters(params: Readable, showExamples = false): CatalogFilters {
	const tier = text(params, "tier");
	const examples = params.get("examples");
	return {
		q: text(params, "q"),
		namespace: text(params, "namespace"),
		kind: text(params, "kind"),
		tier: tier && (CATALOG_TIERS as readonly string[]).includes(tier) ? tier : undefined,
		pii: params.get("pii") === "true" || undefined,
		federated: params.get("federated") === "true" || undefined,
		// A link that states it wins; otherwise the reader's own choice applies.
		includeExample: examples === "true" || (examples !== "false" && showExamples),
	};
}

/** True when any filter narrows the default catalog view. */
export function hasActiveFilters(filters: CatalogFilters): boolean {
	return Boolean(
		filters.q ||
			filters.namespace ||
			filters.kind ||
			filters.tier ||
			filters.pii ||
			filters.federated,
	);
}

/**
 * The /catalog href with `changes` applied to the current params. `undefined` or "" removes a
 * key; every other key (including `table` and `tab`) is kept as it is.
 */
export function catalogHref(params: Readable, changes: Record<string, string | undefined>): string {
	const next = new URLSearchParams(params.toString());
	for (const [key, value] of Object.entries(changes)) {
		if (value === undefined || value === "") next.delete(key);
		else next.set(key, value);
	}
	const query = next.toString();
	return query ? `/catalog?${query}` : "/catalog";
}

/** Changes that clear every filter while keeping the selected table and tab. */
export const CLEAR_FILTERS: Record<string, undefined> = Object.fromEntries(
	CATALOG_FILTER_KEYS.map((key) => [key, undefined]),
);
