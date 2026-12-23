"use client";

import { useQueries } from "@tanstack/react-query";
import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { describeCron } from "@/lib/cron";
import { contractsQuery, glossaryQuery, inventoryQuery, jobsQuery } from "@/lib/queries";
import { type SearchGroup, type SearchItem, searchSections } from "@/lib/search-index";
import { useShowExamples } from "@/lib/show-examples";
import { NAV_GROUPS } from "./nav-config";
import { onOpenSearch } from "./open-search";

const PER_GROUP = 6;

const PAGES: SearchItem[] = NAV_GROUPS.flatMap(({ label: group, items }) =>
	items
		.filter((item) => item.ready)
		.map((item) => ({
			key: `page:${item.href}`,
			group: "Pages" as const,
			label: item.label,
			detail: group.charAt(0) + group.slice(1).toLowerCase(),
			keywords: "",
			href: item.href,
		})),
);

const facts = (...parts: (string | null | undefined | false)[]) =>
	parts.filter(Boolean).join(" · ");

/** Everything searchable that has loaded, and the names of the sources that have not. */
function useSearchItems() {
	const [includeExample] = useShowExamples();
	const [inventory, jobs, contracts, glossary] = useQueries({
		queries: [
			inventoryQuery({ includeExample }),
			jobsQuery(includeExample),
			contractsQuery(),
			glossaryQuery(),
		],
	});
	const items = useMemo(() => {
		const found: SearchItem[] = [...PAGES];
		for (const row of inventory.data?.items ?? [])
			found.push({
				key: `dataset:${row.id}`,
				group: "Datasets",
				label: row.id,
				detail: facts(row.kind.replaceAll("_", " "), row.tier, row.owner),
				keywords: `${row.namespace} ${row.description}`,
				href: `/catalog?table=${encodeURIComponent(row.id)}`,
			});
		for (const job of jobs.data ?? [])
			found.push({
				key: `job:${job.id}`,
				group: "Jobs",
				label: job.id,
				detail: facts(job.task, describeCron(job.interval) ?? job.interval ?? "Manual"),
				keywords: `${job.namespace} ${job.owner} ${job.output ?? ""}`,
				href: `/jobs/${encodeURIComponent(job.id)}`,
			});
		for (const contract of contracts.data ?? []) {
			if (contract.example && !includeExample) continue;
			found.push({
				key: `contract:${contract.dataset}`,
				group: "Data contracts",
				label: contract.dataset,
				detail: facts(contract.version && `v${contract.version}`, contract.status),
				keywords: `contract ${contract.description}`,
				href: `/contracts/${encodeURIComponent(contract.dataset)}`,
			});
		}
		for (const term of glossary.data?.terms ?? [])
			found.push({
				key: `term:${term.id}`,
				group: "Business terms",
				label: term.name,
				detail: "",
				keywords: `${term.definition ?? ""} ${(term.synonyms ?? []).join(" ")}`,
				href: `/glossary?term=${encodeURIComponent(term.id)}`,
			});
		return found;
	}, [inventory.data, jobs.data, contracts.data, glossary.data, includeExample]);
	const sources = [
		["datasets", inventory],
		["jobs", jobs],
		["data contracts", contracts],
		["business terms", glossary],
	] as const;
	const names = (state: "isPending" | "isError") =>
		sources.filter(([, query]) => query[state]).map(([name]) => name);
	return {
		items,
		loading: names("isPending"),
		failed: names("isError"),
		partial: inventory.data?.coverage === "partial",
	};
}

function SearchPanel({ close }: { close: (opened?: boolean) => void }) {
	const router = useRouter();
	const id = useId();
	const [query, setQuery] = useState("");
	// The chosen option by key: its position moves when a slow source arrives. Null is the first.
	const [active, setActive] = useState<string | null>(null);
	const shown = useRef<{ text: string; groups: SearchGroup[] }>({ text: "", groups: [] });
	const list = useRef<HTMLDivElement>(null);
	const { items, loading, failed, partial } = useSearchItems();
	const text = query.trim();
	const sections = useMemo(() => {
		if (!text) return [{ group: "Pages" as const, items: PAGES, total: PAGES.length }];
		// Groups already on screen for these words keep their place; late ones go below them.
		if (shown.current.text !== text) shown.current = { text, groups: [] };
		const next = searchSections(items, text, PER_GROUP, shown.current.groups);
		shown.current.groups = next.map((section) => section.group);
		return next;
	}, [items, text]);
	// The catalog searches column names on the server, which this list cannot.
	const deeper: SearchItem | null = text
		? {
				key: "catalog-search",
				group: "Datasets",
				label: `Search columns and descriptions for “${text}”`,
				detail: "Data catalog",
				keywords: "",
				href: `/catalog?q=${encodeURIComponent(text)}`,
			}
		: null;
	const options = [...sections.flatMap((section) => section.items), ...(deeper ? [deeper] : [])];
	const current = Math.max(
		0,
		options.findIndex((item) => item.key === active),
	);
	const matches = sections.reduce((sum, section) => sum + section.total, 0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new active option is the signal.
	useEffect(() => {
		list.current?.querySelector("[aria-selected=true]")?.scrollIntoView?.({ block: "nearest" });
	}, [current, text]);

	const go = (item: SearchItem | undefined) => {
		if (!item) return;
		close(true);
		router.push(item.href);
	};
	const option = (item: SearchItem) => {
		const index = options.indexOf(item);
		const selected = index === current;
		return (
			// biome-ignore lint/a11y/useKeyWithClickEvents: the search box handles the keys.
			<div
				key={item.key}
				role="option"
				id={`${id}-${index}`}
				aria-selected={selected}
				tabIndex={-1}
				onClick={() => go(item)}
				onMouseMove={() => setActive(item.key)}
				className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 ${selected ? "bg-accent-soft" : ""}`}
			>
				<span
					className={`min-w-0 flex-1 truncate ${item.group === "Pages" || item === deeper ? "font-medium" : "font-mono text-[13px]"}`}
				>
					{item.label}
				</span>
				<span className="max-w-[45%] shrink-0 truncate text-xs text-muted">
					{item.detail}
				</span>
				<CornerDownLeft
					size={14}
					aria-hidden="true"
					className={`shrink-0 text-muted ${selected ? "" : "invisible"}`}
				/>
			</div>
		);
	};
	return (
		<>
			<div className="flex items-center gap-3 border-b border-line px-4">
				<Search size={18} aria-hidden="true" className="shrink-0 text-muted" />
				<input
					// biome-ignore lint/a11y/noAutofocus: the reader just asked for this box.
					autoFocus
					role="combobox"
					aria-label="Search everything"
					aria-expanded="true"
					aria-controls={`${id}-list`}
					aria-activedescendant={`${id}-${current}`}
					aria-autocomplete="list"
					autoComplete="off"
					spellCheck={false}
					placeholder="Dataset, job, contract, term or page"
					className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none!"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setActive(null);
					}}
					onKeyDown={(event) => {
						if (event.nativeEvent.isComposing) return;
						const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
						if (step) {
							event.preventDefault();
							setActive(
								options[(current + step + options.length) % options.length].key,
							);
						} else if (event.key === "Enter") {
							event.preventDefault();
							go(options[current]);
						}
					}}
				/>
				<button
					type="button"
					onClick={() => close()}
					className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:text-ink"
				>
					Close
				</button>
			</div>
			<div
				ref={list}
				id={`${id}-list`}
				role="listbox"
				aria-label="Search results"
				className="min-h-0 flex-1 overflow-y-auto p-2"
			>
				{sections.map(({ group, items: rows, total }) => (
					// biome-ignore lint/a11y/useSemanticElements: a group of options, not form fields.
					<div key={group} role="group" aria-label={group} className="pb-2">
						<div
							aria-hidden="true"
							className="eyebrow flex justify-between px-3 py-1.5"
						>
							<span>{group}</span>
							{total > rows.length ? (
								<span className="normal-case tracking-normal">
									{rows.length} of {total}
								</span>
							) : null}
						</div>
						{rows.map(option)}
					</div>
				))}
				{deeper ? <div className="border-t border-line pt-2">{option(deeper)}</div> : null}
			</div>
			<footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface2 px-4 py-2 text-xs text-muted">
				<output>
					{text
						? `${matches} ${matches === 1 ? "match" : "matches"}`
						: "Type to search datasets, jobs, contracts and terms"}
					{loading.length ? ` · still loading ${loading.join(", ")}` : ""}
					{failed.length ? ` · could not search ${failed.join(", ")}` : ""}
					{partial ? " · the catalog is partial" : ""}
				</output>
				<span aria-hidden="true" className="ml-auto max-[900px]:hidden">
					↑ ↓ to move · Enter to open · Esc to close
				</span>
			</footer>
		</>
	);
}

/** Ctrl+K from anywhere. Nothing is fetched until it is opened, and searches are not stored. */
export function GlobalSearch() {
	const dialog = useRef<HTMLDialogElement>(null);
	const [open, setOpen] = useState(false);
	const opened = useRef(false);
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
			if (event.shiftKey || event.altKey) return;
			event.preventDefault();
			setOpen((old) => !old);
		};
		window.addEventListener("keydown", onKey);
		const stop = onOpenSearch(() => setOpen(true));
		return () => {
			window.removeEventListener("keydown", onKey);
			stop();
		};
	}, []);
	useEffect(() => {
		const node = dialog.current;
		if (open && !node?.open) node?.showModal();
		if (!open && node?.open) {
			// Closing gives focus back to where it was; after opening a result that page is gone.
			node.close();
			if (opened.current)
				document.getElementById("main-content")?.focus({ preventScroll: true });
		}
		opened.current = false;
	}, [open]);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a native dialog.
		<dialog
			ref={dialog}
			aria-label="Search Antasena"
			onClose={() => setOpen(false)}
			onClick={(event) => {
				if (event.target === event.currentTarget) setOpen(false);
			}}
			className="mx-auto mt-[12dvh] mb-auto w-[min(680px,94vw)] max-w-none overflow-hidden rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
		>
			{open ? (
				<div className="flex max-h-[70dvh] flex-col">
					<SearchPanel
						close={(result = false) => {
							opened.current = result;
							setOpen(false);
						}}
					/>
				</div>
			) : null}
		</dialog>
	);
}
