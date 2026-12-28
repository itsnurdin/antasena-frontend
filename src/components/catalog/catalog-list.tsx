"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { useListPlace } from "@/lib/list-place";
import { nextSort, type SortState } from "@/lib/sort";
import type { CatalogSummary } from "@/lib/types";
import { RecordTags } from "./badges";
import { count, kindLabel } from "./facts";

function SortTh({
	column,
	sort,
	onSort,
	children,
}: {
	column: string;
	sort: SortState | null;
	onSort: (value: string) => void;
	children: ReactNode;
}) {
	const order = sort?.key === column ? (sort.descending ? "descending" : "ascending") : undefined;
	return (
		<th scope="col" aria-sort={order}>
			<button type="button" onClick={() => onSort(nextSort(sort, column))}>
				{children}
				{order ? <span aria-hidden="true">{sort?.descending ? " ↓" : " ↑"}</span> : null}
			</button>
		</th>
	);
}

function facts(table: CatalogSummary): string {
	return [
		kindLabel(table.kind),
		`${table.column_count} columns`,
		typeof table.rows === "number" ? `${count(table.rows)} rows` : null,
		table.description || "no description",
	]
		.filter(Boolean)
		.join(" · ");
}

/** The rows of the catalog. Mounted once there are rows to show, so their place can be restored. */
export function CatalogRows({
	items,
	empty,
	open,
	reveal,
	updating,
	sort,
	onSort,
	onOpen,
}: {
	items: CatalogSummary[];
	/** Said instead of rows. */
	empty: string;
	/** The table shown beside the list. */
	open: string | undefined;
	/** The table named by the address, brought into view. */
	reveal: string | null;
	updating: boolean;
	sort: SortState | null;
	onSort: (value: string) => void;
	onOpen: (id: string) => void;
}) {
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const node = box.current;
		if (!reveal || !node) return;
		const rows = node.querySelectorAll<HTMLElement>("[data-dataset]");
		const row = [...rows].find((item) => item.dataset.dataset === reveal)?.closest("tr");
		if (!row) return;
		const view = node.getBoundingClientRect();
		const place = row.getBoundingClientRect();
		if (place.top < view.top + 40 || place.top > view.bottom - 40)
			node.scrollTop += place.top - view.top - 80;
	}, [reveal]);
	// After the row above, so a return wins.
	useListPlace(box, "Catalog tables");
	return (
		<div ref={box} aria-busy={updating} className={`tw ${updating ? "opacity-60" : ""}`}>
			<table aria-label="Catalog tables">
				<thead>
					<tr>
						<SortTh column="id" sort={sort} onSort={onSort}>
							Table
						</SortTh>
						<SortTh column="owner" sort={sort} onSort={onSort}>
							Owner
						</SortTh>
						<th scope="col">Fresh</th>
					</tr>
				</thead>
				<tbody>
					{items.length === 0 ? (
						<tr>
							<td colSpan={3} className="muted">
								{empty}
							</td>
						</tr>
					) : null}
					{items.map((item) => (
						<tr
							key={item.id}
							data-act="pick"
							className={item.id === open ? "sel relative" : "relative"}
						>
							<td>
								<div className="mono">
									{/* The button covers its row, so the whole row opens the table. */}
									<button
										type="button"
										aria-label={item.id}
										aria-current={item.id === open ? "true" : undefined}
										data-dataset={item.id}
										title={facts(item)}
										className="text-left after:absolute after:inset-0"
										onClick={() => onOpen(item.id)}
									>
										<Breakable text={item.id} />
									</button>
								</div>
								<div className="mt-[3px] flex flex-wrap gap-1">
									<RecordTags table={item} />
								</div>
							</td>
							<td>{item.owner || <span className="muted">Not declared</span>}</td>
							<td>
								<Tag>Not measured</Tag>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
