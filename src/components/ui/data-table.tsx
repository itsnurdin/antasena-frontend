import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { useListPlace } from "@/lib/list-place";
import { nextSort, type SortState } from "@/lib/sort";

/** The one list table: same header, row height and hover everywhere, scrolling inside the window. */
export function DataTable({
	label,
	children,
	className = "",
}: {
	label: string;
	children: ReactNode;
	className?: string;
}) {
	const box = useRef<HTMLDivElement>(null);
	useListPlace(box, label);
	return (
		<div
			ref={box}
			className={`data-scroll rounded-lg border border-line bg-surface shadow-sm ${className}`}
		>
			<table aria-label={label} className="metadata-table">
				{children}
			</table>
		</div>
	);
}

/** A column header that sorts. `onSort` gets the value to keep in the address. */
export function SortableTh({
	column,
	sort,
	onSort,
	align = "left",
	children,
}: {
	column: string;
	sort: SortState | null;
	onSort: (value: string) => void;
	align?: "left" | "right";
	children: ReactNode;
}) {
	const active = sort?.key === column;
	const Icon = !active ? ChevronsUpDown : sort.descending ? ArrowDown : ArrowUp;
	return (
		<th
			scope="col"
			aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
			className={align === "right" ? "text-right" : undefined}
		>
			<button
				type="button"
				onClick={() => onSort(nextSort(sort, column))}
				className={`-mx-1 inline-flex min-h-6 items-center gap-1 rounded-sm px-1 uppercase tracking-[inherit] hover:text-ink ${active ? "font-bold text-ink" : ""}`}
			>
				{children}
				<Icon size={12} aria-hidden="true" className={active ? "" : "opacity-50"} />
			</button>
		</th>
	);
}
