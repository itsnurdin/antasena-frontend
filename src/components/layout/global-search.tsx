"use client";

import { useQueries } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ico, type IconName } from "@/components/portal/ico";
import { Tag } from "@/components/portal/tag";
import { describeCron } from "@/lib/cron";
import { contractsQuery, glossaryQuery, inventoryQuery, jobsQuery } from "@/lib/queries";
import { SAMPLE_CHANGES } from "@/lib/sample/changes";
import { SAMPLE_STREAMS } from "@/lib/sample/streams";
import { type SearchGroup, type SearchItem, searchSections } from "@/lib/search-index";
import { useShowExamples } from "@/lib/show-examples";
import { NAV_GROUPS } from "./nav-config";
import { onOpenSearch } from "./open-search";

/** Results per group while every scope is shown; a chosen scope lists all of its matches. */
const PER_GROUP = 3;

const ICONS: Record<SearchGroup, IconName> = {
	Pages: "home",
	Tables: "cols",
	Jobs: "jobs",
	Streams: "streams",
	"Change requests": "reviews",
	Terms: "glossary",
	Contracts: "contracts",
};

const PAGES: SearchItem[] = NAV_GROUPS.flatMap(({ label: group, items }) =>
	items.map((item) => ({
		key: `page:${item.href}`,
		group: "Pages" as const,
		label: item.label,
		detail: `Page · ${group}`,
		keywords: "",
		icon: item.icon,
		badges: item.data === "sample" ? [["Sample", "info"]] : [],
		href: item.href,
	})),
);

/** Groups that hold only example records. */
const EXAMPLE_GROUPS: SearchGroup[] = ["Streams", "Change requests"];

/** Example records of pages that are not connected yet. Each one says so. */
const EXAMPLES: SearchItem[] = [
	...SAMPLE_STREAMS.map((stream) => ({
		key: `stream:${stream.id}`,
		group: "Streams" as const,
		label: stream.id,
		detail: `Stream · ${stream.topic} to ${stream.dest}`,
		keywords: "",
		badges: [["Sample", "info"]] satisfies SearchItem["badges"],
		href: `/streams?stream=${encodeURIComponent(stream.id)}`,
	})),
	...SAMPLE_CHANGES.map((change) => ({
		key: `change:${change.id}`,
		group: "Change requests" as const,
		label: `${change.id} ${change.title}`,
		detail: "Example change request",
		keywords: "",
		badges: [["Sample", "info"]] satisfies SearchItem["badges"],
		href: "/changes",
	})),
];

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
				group: "Tables",
				label: row.id,
				detail: facts("Table", row.owner, row.description),
				badges: [
					...(row.tier ? ([[row.tier, "acc"]] as const) : []),
					...(row.has_pii ? ([["PII", "warn"]] as const) : []),
				].map(([text, tone]) => [text, tone]),
				keywords: `${row.namespace} ${row.kind.replaceAll("_", " ")}`,
				href: `/catalog?table=${encodeURIComponent(row.id)}`,
			});
		for (const job of jobs.data ?? [])
			found.push({
				key: `job:${job.id}`,
				group: "Jobs",
				label: job.id,
				detail: facts(
					`Job ${job.task}`,
					describeCron(job.interval) ?? job.interval ?? "Manual",
					job.owner,
				),
				keywords: `${job.namespace} ${job.output ?? ""}`,
				href: `/jobs/${encodeURIComponent(job.id)}`,
			});
		for (const contract of contracts.data ?? []) {
			if (contract.example && !includeExample) continue;
			found.push({
				key: `contract:${contract.dataset}`,
				group: "Contracts",
				label: contract.dataset,
				detail: facts(
					"Data contract",
					contract.version && `v${contract.version}`,
					contract.status,
				),
				keywords: `contract ${contract.description}`,
				href: `/contracts/${encodeURIComponent(contract.dataset)}`,
			});
		}
		for (const term of glossary.data?.terms ?? [])
			found.push({
				key: `term:${term.id}`,
				group: "Terms",
				label: term.name,
				detail: facts("Term", term.definition),
				badges: term.domain ? [[term.domain, "acc"]] : [],
				keywords: `${term.definition ?? ""} ${(term.synonyms ?? []).join(" ")}`,
				href: `/glossary?term=${encodeURIComponent(term.id)}`,
			});
		found.push(...EXAMPLES);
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

type Scope = SearchGroup | "All";

/** The part of a text that matched, underlined. */
function Lit({ text, query }: { text: string; query: string }) {
	const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
	if (at < 0) return text;
	return (
		<>
			{text.slice(0, at)}
			<mark>{text.slice(at, at + query.length)}</mark>
			{text.slice(at + query.length)}
		</>
	);
}

function SearchPanel({ close }: { close: (opened?: boolean) => void }) {
	const router = useRouter();
	const id = useId();
	const [query, setQuery] = useState("");
	const [scope, setScope] = useState<Scope>("All");
	// The chosen option by key: its position moves when a slow source arrives. Null is the first.
	const [active, setActive] = useState<string | null>(null);
	const shown = useRef<{ text: string; groups: SearchGroup[] }>({ text: "", groups: [] });
	const list = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const { items, loading, failed, partial } = useSearchItems();
	const text = query.trim();
	const found = useMemo(() => {
		if (!text) return searchSections(items, "", Number.POSITIVE_INFINITY, ["Pages"]);
		// Groups already on screen for these words keep their place; late ones go below them.
		if (shown.current.text !== text) shown.current = { text, groups: [] };
		const next = searchSections(items, text, Number.POSITIVE_INFINITY, shown.current.groups);
		shown.current.groups = next.map((section) => section.group);
		return next;
	}, [items, text]);
	const chosen: Scope = found.some((section) => section.group === scope) ? scope : "All";
	const sections = found
		.filter((section) => chosen === "All" || section.group === chosen)
		.map((section) =>
			chosen === "All" ? { ...section, items: section.items.slice(0, PER_GROUP) } : section,
		);
	// The catalog searches column names on the server, which this list cannot.
	const deeper: SearchItem | null = text
		? {
				key: "catalog-search",
				group: "Tables",
				label: `Search columns and descriptions for “${text}”`,
				detail: "Data catalog",
				keywords: "",
				icon: "colm",
				href: `/catalog?q=${encodeURIComponent(text)}`,
			}
		: null;
	const options = [...sections.flatMap((section) => section.items), ...(deeper ? [deeper] : [])];
	const current = Math.max(
		0,
		options.findIndex((item) => item.key === active),
	);
	const matches = found.reduce((sum, section) => sum + section.total, 0);
	const examples = found
		.filter((section) => EXAMPLE_GROUPS.includes(section.group))
		.reduce((sum, section) => sum + section.total, 0);
	const scopes: [Scope, string][] = [
		["All", examples ? `${matches - examples} · ${examples} sample` : `${matches}`],
		...found.map((section): [Scope, string] => [
			section.group,
			EXAMPLE_GROUPS.includes(section.group) ? `${section.total} sample` : `${section.total}`,
		]),
	];

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new active option is the signal.
	useEffect(() => {
		list.current?.querySelector("[aria-selected=true]")?.scrollIntoView?.({ block: "nearest" });
	}, [current, text]);

	const go = (item: SearchItem | undefined) => {
		if (!item) return;
		close(true);
		router.push(item.href);
	};
	const pick = (next: Scope) => {
		setScope(next);
		setActive(null);
		if (list.current) list.current.scrollTop = 0;
		input.current?.focus();
	};
	const option = (item: SearchItem) => {
		const index = options.indexOf(item);
		return (
			// biome-ignore lint/a11y/useKeyWithClickEvents: the search box handles the keys.
			<div
				key={item.key}
				role="option"
				id={`${id}-${index}`}
				aria-selected={index === current}
				tabIndex={-1}
				onClick={() => go(item)}
				onMouseMove={() => setActive(item.key)}
			>
				<span className="tile">
					<Ico name={(item.icon as IconName | undefined) ?? ICONS[item.group]} />
				</span>
				<span className="tx">
					<b>
						<Lit text={item.label} query={text} />
					</b>
					{item.badges?.map(([badge, tone]) => (
						<Fragment key={badge}>
							<Tag tone={tone}>{badge}</Tag>{" "}
						</Fragment>
					))}
					<small>
						<Lit text={item.detail} query={text} />
					</small>
				</span>
				{/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a key hint is not focusable. */}
				<kbd className="go" aria-hidden="true">
					↵
				</kbd>
			</div>
		);
	};
	const state = [
		loading.length ? `still loading ${loading.join(", ")}` : "",
		failed.length ? `could not search ${failed.join(", ")}` : "",
		partial ? "the catalog is partial" : "",
	].filter(Boolean);
	return (
		<>
			<div className="sq">
				<Ico name="find" />
				<input
					ref={input}
					// biome-ignore lint/a11y/noAutofocus: the reader just asked for this box.
					autoFocus
					role="combobox"
					aria-label="Search everything"
					aria-description="Tab goes to the next scope"
					aria-expanded="true"
					aria-controls={`${id}-list`}
					aria-activedescendant={`${id}-${current}`}
					aria-autocomplete="list"
					autoComplete="off"
					spellCheck={false}
					placeholder="Search tables, jobs, streams, change requests, terms, or pages"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setActive(null);
					}}
					onKeyDown={(event) => {
						if (event.nativeEvent.isComposing) return;
						const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
						if (step && options.length) {
							event.preventDefault();
							setActive(
								options[(current + step + options.length) % options.length].key,
							);
						} else if (event.key === "Tab" && !event.shiftKey) {
							event.preventDefault();
							const at = scopes.findIndex(([name]) => name === chosen);
							pick(scopes[(at + 1) % scopes.length][0]);
						} else if (event.key === "Enter") {
							event.preventDefault();
							go(options[current]);
						}
					}}
				/>
				{query ? (
					<button
						type="button"
						className="clr"
						onClick={() => {
							setQuery("");
							pick("All");
						}}
					>
						Clear
					</button>
				) : null}
				<button
					type="button"
					className="ib"
					aria-label="Close search"
					onClick={() => close()}
				>
					<Ico name="close" />
				</button>
			</div>
			<ScopeBar scopes={scopes} chosen={chosen} pick={pick} />
			<div
				ref={list}
				id={`${id}-list`}
				role="listbox"
				aria-label="Search results"
				className="sl"
			>
				{state.length ? (
					<p className="note m-1">Results so far: {state.join(" · ")}</p>
				) : null}
				{sections.map(({ group, items: rows, total }) => (
					// biome-ignore lint/a11y/useSemanticElements: a group of options, not form fields.
					<div key={group} role="group" aria-label={group}>
						<div className="sg" role="presentation">
							{group}
							{total > rows.length ? (
								<span aria-hidden="true" onClick={() => pick(group)}>
									See all {total}
								</span>
							) : null}
						</div>
						{rows.map(option)}
					</div>
				))}
				{text && !matches ? (
					<div className="none">
						<b>Nothing matches</b>
						<span>Try another word, such as a table name, a column or a domain.</span>
					</div>
				) : null}
				{deeper ? option(deeper) : null}
			</div>
			<div className="sf" aria-hidden="true">
				<span>
					Select <kbd>↑</kbd>
					<kbd>↓</kbd>
				</span>
				<span>
					Open <kbd>↵</kbd>
				</span>
				<span>
					Close <kbd>esc</kbd>
				</span>
			</div>
			<output className="vh">
				{text ? `${matches} ${matches === 1 ? "match" : "matches"}` : ""}
				{text && chosen !== "All" ? `, showing ${chosen}` : ""}
				{text && state.length ? `. Results so far: ${state.join(", ")}` : ""}
			</output>
		</>
	);
}

/** The scopes in one line; the ones that do not fit are behind "+ N more". */
function ScopeBar({
	scopes,
	chosen,
	pick,
}: {
	scopes: [scope: Scope, count: string][];
	chosen: Scope;
	pick: (scope: Scope) => void;
}) {
	const bar = useRef<HTMLDivElement>(null);
	const [room, setRoom] = useState(scopes.length);
	const [menu, setMenu] = useState(false);
	const [width, setWidth] = useState(0);
	const key = scopes.map(([name, count]) => name + count).join();
	useEffect(() => {
		const onResize = () => setWidth(window.innerWidth);
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	// Everything is tried first, then one scope less until the line fits.
	// biome-ignore lint/correctness/useExhaustiveDependencies: other scopes or another width start over.
	useLayoutEffect(() => {
		setRoom(scopes.length);
		setMenu(false);
	}, [key, chosen, width]);
	useLayoutEffect(() => {
		const node = bar.current;
		if (node && room > 1 && node.scrollWidth > node.clientWidth + 1) setRoom(room - 1);
	}, [room]);
	let inLine = scopes.slice(0, room);
	const mine = scopes.find(([name]) => name === chosen);
	if (mine && !inLine.includes(mine)) inLine = [...inLine.slice(0, -1), mine];
	const rest = scopes.filter((item) => !inLine.includes(item));
	return (
		<div className="stw">
			{/* biome-ignore lint/a11y/useSemanticElements: a group of filters, not form fields. */}
			<div className="stb" ref={bar} role="group" aria-label="Scope">
				{inLine.map(([name, count]) => (
					<button
						key={name}
						type="button"
						aria-pressed={name === chosen}
						onClick={() => pick(name)}
					>
						{name} <small>{count}</small>
					</button>
				))}
			</div>
			{rest.length ? (
				<button
					type="button"
					className="smore"
					aria-expanded={menu}
					onClick={() => setMenu(!menu)}
				>
					<span>+ {rest.length} more</span>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M6 9l6 6 6-6" />
					</svg>
				</button>
			) : null}
			<span className="hint" aria-hidden="true">
				Switch <kbd>tab</kbd>
			</span>
			{menu && rest.length ? (
				// biome-ignore lint/a11y/useSemanticElements: a group of filters, not form fields.
				<div className="smm" role="group" aria-label="More scopes">
					{rest.map(([name, count]) => (
						<button key={name} type="button" className="ni" onClick={() => pick(name)}>
							<span className="t">{name}</span>
							<small>{count}</small>
						</button>
					))}
				</div>
			) : null}
		</div>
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
			className="sd max-w-none"
		>
			{open ? (
				<SearchPanel
					close={(result = false) => {
						opened.current = result;
						setOpen(false);
					}}
				/>
			) : null}
		</dialog>
	);
}
