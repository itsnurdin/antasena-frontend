"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Split } from "@/components/portal/split";
import { Breakable } from "@/components/ui/breakable";
import { useListPlace } from "@/lib/list-place";

/** The record named by the part of the address after `base`, or nothing on the list itself. */
export function useRecordId(base: string): string | undefined {
	const part = (usePathname() ?? "").slice(base.length + 1);
	if (!part) return undefined;
	try {
		return decodeURIComponent(part);
	} catch {
		return part;
	}
}

/** The filters of the address, to carry along to the next record. */
export function useKeptSearch(...drop: string[]): string {
	const params = new URLSearchParams(useSearchParams());
	for (const key of drop) params.delete(key);
	const text = params.toString();
	return text ? `?${text}` : "";
}

/** The list beside a record. The filters stay folded until they are used. */
export function RecordList({
	title,
	label,
	count,
	filters,
	filtered,
	onClear,
	empty = false,
	selected,
	children,
}: {
	title: string;
	/** Names the table for a screen reader. */
	label: string;
	count?: ReactNode;
	filters?: ReactNode;
	/** A filter is set, so the reader has to see it. */
	filtered: boolean;
	onClear: () => void;
	/** Nothing is declared here, with or without filters: a short panel that says so. */
	empty?: boolean;
	selected?: string;
	children: ReactNode;
}) {
	const box = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(filtered);
	const shown = open || filtered;
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new record brings its row into view.
	useEffect(() => {
		// A frame later, because `Split` limits the height of the list after this effect.
		const frame = requestAnimationFrame(() => {
			const list = box.current;
			const row = list?.querySelector<HTMLElement>("tr.sel");
			if (!list || !row) return;
			const view = list.getBoundingClientRect();
			const place = row.getBoundingClientRect();
			// The column names stay on top of the first 42 pixels.
			if (place.top < view.top + 42 || place.bottom > view.bottom)
				list.scrollTop += place.top - view.top - view.height / 3;
		});
		return () => cancelAnimationFrame(frame);
	}, [selected]);
	// After the row above, so a return wins.
	useListPlace(box, label);
	return (
		<section className={empty ? "panel" : "panel lb"}>
			<header>
				<h3 aria-level={2}>{title}</h3>
				{filters && !empty ? (
					<button
						type="button"
						className="btn sm"
						aria-expanded={shown}
						onClick={() => {
							if (filtered) onClear();
							setOpen(!shown);
						}}
					>
						{filtered ? "Clear filters" : "Filter"}
					</button>
				) : null}
				{count === undefined ? null : <span className="muted">{count}</span>}
			</header>
			{filters && shown ? (
				<search className="pb form border-b border-line">{filters}</search>
			) : null}
			<div className="tw" ref={box}>
				<table aria-label={label}>{children}</table>
			</div>
		</section>
	);
}

/** The list beside the open record, or only the list when nothing is declared. */
export function ListWithRecord({
	empty,
	list,
	detail,
}: {
	empty: boolean;
	list: ReactNode;
	detail: ReactNode;
}) {
	return empty ? <div className="split">{list}</div> : <Split list={list} detail={detail} />;
}

/** The way out of a namespace that has nothing here, for as long as another one has. */
export function OtherNamespaces({
	names,
	onChoose,
}: {
	names: string[];
	onChoose: (name: string) => void;
}) {
	return names.map((name) => (
		<button
			key={name}
			type="button"
			className="btn sm mt-2 mr-2 block"
			onClick={() => onChoose(name)}
		>
			View {name}
		</button>
	));
}

/** One record of the list. The link in its first cell covers the whole row. */
export function RecordRow({ selected, children }: { selected: boolean; children: ReactNode }) {
	return (
		<tr data-act="open" className={`relative ${selected ? "sel" : ""}`}>
			{children}
		</tr>
	);
}

export function RecordLink({
	href,
	id,
	selected = false,
}: {
	href: string;
	id: string;
	selected?: boolean;
}) {
	return (
		<Link
			href={href}
			scroll={false}
			aria-label={id}
			aria-current={selected ? "page" : undefined}
			className="after:absolute after:inset-0 after:content-['']"
		>
			<Breakable text={id} />
		</Link>
	);
}

/** One line in the place of the rows. */
export function RowNote({ span, children }: { span: number; children: ReactNode }) {
	return (
		<tr>
			<td colSpan={span} className="muted">
				{children}
			</td>
		</tr>
	);
}

export function Find({
	label,
	placeholder,
	value,
	onChange,
}: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<div className="field full">
			<input
				type="search"
				aria-label={label}
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
		</div>
	);
}

type Option = string | { value: string; label: string };

export function Choose({
	label,
	none,
	value,
	options,
	onChange,
}: {
	label: string;
	/** The option for "no choice". */
	none: string;
	value: string;
	options: Option[];
	onChange: (value: string) => void;
}) {
	return (
		<div className="field">
			<select
				aria-label={label}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			>
				<option value="">{none}</option>
				{options.map((option) => {
					const item =
						typeof option === "string" ? { value: option, label: option } : option;
					return (
						<option key={item.value} value={item.value}>
							{item.label}
						</option>
					);
				})}
			</select>
		</div>
	);
}

export type KeyValue = [label: string, value: ReactNode];

/** Names and values of a record, one under the other. */
export function KeyValues({ rows }: { rows: KeyValue[] }) {
	return (
		<dl className="list">
			{rows.map(([label, value]) => (
				<div key={label}>
					<dt className="muted w-[150px] flex-none">{label}</dt>
					<dd className="grow wrap-anywhere">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** The bar of tabs above the panels of a page. Arrow keys move between them. */
export function PageTabs({
	label,
	items,
	value,
	onChange,
}: {
	label: string;
	items: { id: string; label: string; badge?: ReactNode }[];
	value: string;
	onChange: (id: string) => void;
}) {
	const move = (event: KeyboardEvent<HTMLDivElement>) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
		const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")];
		const at = tabs.indexOf(document.activeElement as HTMLElement);
		if (!step || at < 0) return;
		event.preventDefault();
		tabs[(at + step + tabs.length) % tabs.length].focus();
	};
	return (
		<div className="tabs" role="tablist" aria-label={label} onKeyDown={move}>
			{items.map((item) => (
				<button
					key={item.id}
					type="button"
					role="tab"
					aria-selected={item.id === value}
					tabIndex={item.id === value ? 0 : -1}
					onClick={() => onChange(item.id)}
				>
					{item.label}
					{item.badge === undefined ? null : <span className="bdg">{item.badge}</span>}
				</button>
			))}
		</div>
	);
}
