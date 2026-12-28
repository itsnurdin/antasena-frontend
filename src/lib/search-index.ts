export type SearchGroup =
	| "Pages"
	| "Tables"
	| "Jobs"
	| "Streams"
	| "Change requests"
	| "Terms"
	| "Contracts";

export interface SearchItem {
	/** Unique across groups. */
	key: string;
	group: SearchGroup;
	label: string;
	/** Short facts shown under the label. */
	detail: string;
	/** Short marks after the label, each with a tone of `Tag`. */
	badges?: [text: string, tone: "" | "ok" | "warn" | "bad" | "info" | "acc"][];
	/** The icon of the result, when it is not the one of its group. */
	icon?: string;
	/** Also searched, ranked below the label. */
	keywords: string;
	href: string;
}

export interface SearchSection {
	group: SearchGroup;
	items: SearchItem[];
	/** Matches in this group, including those left out of `items`. */
	total: number;
}

function score(item: SearchItem, token: string): number | null {
	const label = item.label.toLowerCase();
	if (label === token) return 0;
	if (label.startsWith(token)) return 1;
	const at = label.indexOf(token);
	// The start of a part (`gold` in billing_gold.x) says more than the middle of a word.
	if (at > 0) return /[\s._/&-]/.test(label[at - 1]) ? 2 : 3;
	return `${item.detail} ${item.keywords}`.toLowerCase().includes(token) ? 6 : null;
}

/** Items matching every word of the query, best first. */
export function rankItems(items: SearchItem[], query: string): SearchItem[] {
	const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (!tokens.length) return items;
	const ranked: { item: SearchItem; total: number }[] = [];
	for (const item of items) {
		let total = 0;
		for (const token of tokens) {
			const value = score(item, token);
			if (value === null) {
				total = -1;
				break;
			}
			total += value;
		}
		if (total >= 0) ranked.push({ item, total });
	}
	return ranked
		.sort(
			(a, b) =>
				a.total - b.total ||
				a.item.label.length - b.item.label.length ||
				a.item.label.localeCompare(b.item.label),
		)
		.map(({ item }) => item);
}

/**
 * Matches per group, each cut to `limit`. Groups in `first` keep that order; the others follow,
 * the one with the best match first.
 */
export function searchSections(
	items: SearchItem[],
	query: string,
	limit: number,
	first: SearchGroup[] = [],
): SearchSection[] {
	const sections = new Map<SearchGroup, SearchSection>();
	for (const item of rankItems(items, query)) {
		const section = sections.get(item.group) ?? { group: item.group, items: [], total: 0 };
		if (section.items.length < limit) section.items.push(item);
		section.total += 1;
		sections.set(item.group, section);
	}
	const kept = first.flatMap((group) => sections.get(group) ?? []);
	return [...kept, ...[...sections.values()].filter((section) => !kept.includes(section))];
}
