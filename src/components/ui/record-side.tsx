"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { contractsQuery, definitionsQuery, jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { SearchBox } from "./filters";
import { RecordName } from "./record-name";

interface SideItem {
	id: string;
	/** One quiet line under the name. */
	detail: string;
	example: boolean | null;
}

/** The record named by the last part of the address. */
function useCurrentId(): string {
	const last = usePathname()?.split("/").pop() ?? "";
	try {
		return decodeURIComponent(last);
	} catch {
		return last;
	}
}

/**
 * The list a record came from, kept beside it on a wide window so the next record is one click
 * away. It only helps to move around: when the list cannot be read it is left out, and the record
 * itself says what is wrong.
 */
function RecordSide({
	label,
	base,
	items,
	children,
}: {
	label: string;
	/** Address of the list; a record is one part deeper. */
	base: string;
	items: SideItem[] | undefined;
	children: ReactNode;
}) {
	const current = useCurrentId();
	const [showExamples] = useShowExamples();
	const [search, setSearch] = useState("");
	const list = useRef<HTMLUListElement>(null);
	// An example is listed when the reader wants examples, or when it is the one that is open.
	const listed = items?.filter((item) => showExamples || !item.example || item.id === current);
	const query = search.trim().toLowerCase();
	const shown = listed?.filter(
		(item) =>
			item.id.toLowerCase().includes(query) || item.detail.toLowerCase().includes(query),
	);
	const ready = Boolean(items);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new record brings its row into view.
	useEffect(() => {
		const box = list.current;
		const row = box?.querySelector<HTMLElement>("[aria-current=page]");
		if (!box || !row) return;
		const view = box.getBoundingClientRect();
		const place = row.getBoundingClientRect();
		if (place.top < view.top || place.bottom > view.bottom)
			box.scrollTop += place.top - view.top - view.height / 3;
	}, [current, ready]);

	return (
		<div
			className={`grid items-start gap-3 ${shown ? "min-[1360px]:grid-cols-[260px_minmax(0,1fr)] min-[1600px]:grid-cols-[minmax(0,3fr)_minmax(0,8fr)]" : ""}`}
		>
			{shown && listed ? (
				<nav
					aria-label={label}
					className="card sticky top-3 flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden max-[1359px]:hidden"
				>
					<div className="space-y-2 border-b border-line p-3">
						<h2>{label}</h2>
						<div className="flex">
							<SearchBox
								label={`Find in ${label}`}
								placeholder="Find…"
								value={search}
								onChange={setSearch}
							/>
						</div>
					</div>
					<ul ref={list} className="min-h-0 flex-1 overflow-y-auto">
						{shown.map((item) => (
							<li key={item.id} className="border-b border-line last:border-b-0">
								<Link
									href={`${base}/${encodeURIComponent(item.id)}`}
									aria-current={item.id === current ? "page" : undefined}
									className={`block px-3 py-2 hover:bg-accent-soft focus-visible:-outline-offset-2 ${
										item.id === current
											? "bg-accent-soft shadow-[inset_3px_0_0_var(--accent)]"
											: ""
									}`}
								>
									<span className="wrap-anywhere">
										<RecordName id={item.id} />
									</span>
									<span className="block truncate text-xs text-muted">
										{item.detail}
									</span>
								</Link>
							</li>
						))}
					</ul>
					<p className="border-t border-line px-3 py-2 text-xs text-muted">
						{query ? `${shown.length} of ${listed.length}` : listed.length}
					</p>
				</nav>
			) : null}
			{/* Cards inside follow the room that is left, not the window. */}
			<div className="@container min-w-0">{children}</div>
		</div>
	);
}

export function JobsBeside({ children }: { children: ReactNode }) {
	const [showExamples] = useShowExamples();
	const { data } = useQuery(jobsQuery(showExamples));
	return (
		<RecordSide
			label="Jobs"
			base="/jobs"
			items={data?.map((job) => ({
				id: job.id,
				detail: job.task || job.namespace,
				// The job list leaves examples out by itself.
				example: false,
			}))}
		>
			{children}
		</RecordSide>
	);
}

export function DefinitionsBeside({ children }: { children: ReactNode }) {
	const { data } = useQuery(definitionsQuery(true));
	return (
		<RecordSide
			label="Table definitions"
			base="/tables"
			items={data?.map((row) => ({ id: row.id, detail: row.kind, example: row.example }))}
		>
			{children}
		</RecordSide>
	);
}

export function ContractsBeside({ children }: { children: ReactNode }) {
	const { data } = useQuery(contractsQuery());
	return (
		<RecordSide
			label="Data contracts"
			base="/contracts"
			items={data?.map((row) => ({
				id: row.dataset,
				detail: row.namespace,
				example: row.example,
			}))}
		>
			{children}
		</RecordSide>
	);
}
