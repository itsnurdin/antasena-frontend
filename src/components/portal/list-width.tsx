"use client";

import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { storedValue } from "@/lib/stored-value";

const MIN = 260;
const MAX = 620;
const stored = storedValue("antasena:list-width", (value) => {
	const width = Number(value);
	return width >= MIN && width <= MAX;
});

/** The width the reader gave the list beside a record, in pixels, or null for the default. */
export function useListWidth(): number | null {
	const value = stored.use();
	return value ? Number(value) : null;
}

const setWidth = (width: number) =>
	stored.set(String(Math.max(MIN, Math.min(MAX, Math.round(width)))));

/** The handle between a list and the open record: drag it, or use the arrow keys. */
export function ListHandle() {
	const width = useListWidth();
	// Without a chosen width the page decides it, so it is measured when a reader gets here.
	const [measured, setMeasured] = useState(400);
	const start = useRef<{ x: number; width: number } | null>(null);
	const listWidth = (handle: HTMLElement) =>
		(handle.previousElementSibling as HTMLElement | null)?.offsetWidth ?? 400;
	return (
		// biome-ignore lint/a11y/useSemanticElements: a separator that can be moved is not an <hr>.
		<div
			className="lsz"
			role="separator"
			tabIndex={0}
			aria-orientation="vertical"
			aria-label="List width"
			aria-valuemin={MIN}
			aria-valuemax={MAX}
			aria-valuenow={width ?? measured}
			onFocus={(event) => setMeasured(listWidth(event.currentTarget))}
			onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				start.current = { x: event.clientX, width: listWidth(event.currentTarget) };
			}}
			onPointerMove={(event) => {
				if (start.current) setWidth(start.current.width + event.clientX - start.current.x);
			}}
			onPointerUp={() => {
				start.current = null;
			}}
			onPointerCancel={() => {
				start.current = null;
			}}
			onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
				const now = listWidth(event.currentTarget);
				const next = {
					ArrowLeft: now - 16,
					ArrowRight: now + 16,
					Home: MIN,
					End: MAX,
				}[event.key];
				if (!next) return;
				event.preventDefault();
				setWidth(next);
			}}
		/>
	);
}
