"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Ico, type IconName } from "./ico";
import { ListHandle } from "./list-width";

export interface RailItem {
	id: string;
	label: string;
	icon: IconName;
	badge?: ReactNode;
	badgeTone?: "" | "warn" | "bad";
}

function RailButton({ item }: { item: RailItem }) {
	const badge = item.badge !== undefined && item.badge !== null && item.badge !== "";
	return (
		<>
			<Ico name={item.icon} />
			<span>{item.label}</span>
			{badge ? (
				// Only a short badge fits on the corner of the icon; a word goes under the label.
				<span
					className={`bdg ${typeof item.badge === "string" && item.badge.length > 3 ? "" : "s"} ${item.badgeTone ?? ""}`}
				>
					{item.badge}
				</span>
			) : null}
		</>
	);
}

/** The strip of tabs to the right of a record. Arrow keys, Home and End open them. */
export function TabRail({
	label,
	items,
	value,
	onChange,
	panelId,
}: {
	label: string;
	items: RailItem[];
	value: string;
	onChange: (id: string) => void;
	/** The element the tabs switch. Its `role` is `tabpanel`. */
	panelId?: string;
}) {
	const move = (event: KeyboardEvent<HTMLDivElement>) => {
		const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")];
		const at = tabs.indexOf(document.activeElement as HTMLElement);
		const next = {
			ArrowDown: at + 1,
			ArrowRight: at + 1,
			ArrowUp: at - 1,
			ArrowLeft: at - 1,
			Home: 0,
			End: tabs.length - 1,
		}[event.key];
		if (at < 0 || next === undefined) return;
		event.preventDefault();
		const tab = tabs[(next + tabs.length) % tabs.length];
		tab.focus();
		tab.click();
	};
	return (
		<div
			className="tabs rl"
			role="tablist"
			aria-label={label}
			aria-orientation="vertical"
			onKeyDown={move}
		>
			{items.map((item) => (
				<button
					key={item.id}
					type="button"
					role="tab"
					id={panelId ? `${panelId}-tab-${item.id}` : undefined}
					aria-selected={item.id === value}
					aria-controls={panelId}
					tabIndex={item.id === value ? 0 : -1}
					onClick={() => onChange(item.id)}
				>
					<RailButton item={item} />
				</button>
			))}
		</div>
	);
}

/**
 * The strip of sections to the right of a record that is one long page. A section is found by
 * `id` on an element inside the scrolling body.
 */
export function SectionRail({ items }: { items: RailItem[] }) {
	const [current, setCurrent] = useState(0);
	const nav = useRef<HTMLElement>(null);
	const hold = useRef(0);
	const key = items.map((item) => item.id).join(" ");
	// biome-ignore lint/correctness/useExhaustiveDependencies: other sections are watched again.
	useEffect(() => {
		const body = nav.current?.parentElement?.querySelector<HTMLElement>(".det>.db");
		if (!body) return;
		const onScroll = () => {
			if (Date.now() < hold.current) return;
			const line = body.getBoundingClientRect().top + 48;
			let at = 0;
			items.forEach((item, index) => {
				const node = document.getElementById(item.id);
				if (node && node.getBoundingClientRect().top < line) at = index;
			});
			const end = body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
			setCurrent(end && body.scrollTop > 0 ? items.length - 1 : at);
		};
		body.addEventListener("scroll", onScroll, { passive: true });
		return () => body.removeEventListener("scroll", onScroll);
	}, [key]);
	if (items.length < 2) return null;
	return (
		<nav ref={nav} className="rl" aria-label="Sections of this record">
			{items.map((item, index) => (
				<button
					key={item.id}
					type="button"
					aria-current={index === current ? "true" : undefined}
					onClick={() => {
						const node = document.getElementById(item.id);
						if (!node) return;
						hold.current = Date.now() + 700;
						setCurrent(index);
						const calm = window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
						node.scrollIntoView({
							block: "start",
							behavior: calm ? "auto" : "smooth",
						});
						node.classList.remove("jumped");
						void node.offsetWidth;
						node.classList.add("jumped");
					}}
				>
					<RailButton item={item} />
				</button>
			))}
		</nav>
	);
}

/** The page fills the window and the list and the record scroll on their own. */
export function useFit(on = true) {
	useEffect(() => {
		if (!on) return;
		const view = document.getElementById("main-content");
		view?.classList.add("fit");
		return () => view?.classList.remove("fit");
	}, [on]);
}

/** The open record: a strip with its name, an optional action row, and a body that scrolls. */
export function Detail({
	icon,
	title,
	tags,
	actions,
	head,
	children,
	sections = false,
	panelId,
	label,
}: {
	icon: IconName;
	title: ReactNode;
	/** Tags inside the name strip. */
	tags?: ReactNode;
	/** The row under the strip: tags and buttons. */
	actions?: ReactNode;
	/** Fixed between the action row and the body, such as a warning. */
	head?: ReactNode;
	children: ReactNode;
	/** Rules between the blocks of the body (`<section>` or `<div>` children with an h3). */
	sections?: boolean;
	/** Set together with `TabRail`: the body is the panel of the chosen tab. */
	panelId?: string;
	/** Names the scrolling body for a screen reader. */
	label?: string;
}) {
	return (
		<div className="panel det">
			<div className="dt">
				<Ico name={icon} />
				<h3 aria-level={2}>{title}</h3>
				{tags}
			</div>
			{actions ? <header className="da">{actions}</header> : null}
			{head}
			{/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is always set, to one of two that take a name. */}
			<div
				className={sections ? "pb db secs" : "pb db"}
				id={panelId}
				role={panelId ? "tabpanel" : "region"}
				aria-label={label ?? (typeof title === "string" ? title : "Record")}
				tabIndex={0}
			>
				{children}
			</div>
		</div>
	);
}

/** List, width handle, record and its rail, side by side. */
export function Split({
	list,
	rail,
	detail,
	fit = true,
}: {
	/** A `.panel.lb`: a header, filters and a `.tw` table or `.list`. */
	list: ReactNode;
	rail?: ReactNode;
	detail: ReactNode;
	/** False when something follows the split on the page. */
	fit?: boolean;
}) {
	useFit(fit);
	return (
		<div className="split x3">
			{list}
			<ListHandle />
			{rail}
			{detail}
		</div>
	);
}

/** One record with its rail, for a page without a list. */
export function Duo({ rail, detail }: { rail: ReactNode; detail: ReactNode }) {
	return (
		<div className="duo">
			{rail}
			{detail}
		</div>
	);
}
