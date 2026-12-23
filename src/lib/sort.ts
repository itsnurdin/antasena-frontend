export interface SortState {
	key: string;
	descending: boolean;
}

export type SortValue = string | number | null | undefined;
export type SortColumns<Row> = Record<string, (row: Row) => SortValue>;

/** `rows` or `-rows` as kept in the address. An unknown column means no sorting. */
export function parseSort(value: string, columns: Record<string, unknown>): SortState | null {
	const descending = value.startsWith("-");
	const key = descending ? value.slice(1) : value;
	return key && Object.hasOwn(columns, key) ? { key, descending } : null;
}

/** The address value after a click on a header: ascending, descending, then the given order. */
export function nextSort(current: SortState | null, key: string): string {
	if (current?.key !== key) return key;
	return current.descending ? "" : `-${key}`;
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** A sorted copy. Missing values stay last in both directions; ties keep the given order. */
export function sortRows<Row>(
	rows: Row[],
	sort: SortState | null,
	columns: SortColumns<Row>,
): Row[] {
	if (!sort) return rows;
	const read = columns[sort.key];
	const direction = sort.descending ? -1 : 1;
	return [...rows].sort((a, b) => {
		const left = read(a);
		const right = read(b);
		const noLeft = left === null || left === undefined || left === "";
		const noRight = right === null || right === undefined || right === "";
		if (noLeft || noRight) return Number(noLeft) - Number(noRight);
		if (typeof left === "number" && typeof right === "number")
			return (left - right) * direction;
		return collator.compare(String(left), String(right)) * direction;
	});
}
