import { type RefObject, useCallback, useEffect, useRef } from "react";

interface Place {
	box: number;
	/** The link that was opened, which gets the focus back. */
	link: string | null;
}

/** Where each list was left, by address and list. In memory only: a reload forgets it. */
const places = new Map<string, Place>();
/** The address being returned to by Back or Forward; null for a new visit. */
let returning: string | null = null;
/** The lists on screen. Each puts itself back if it is the one being returned to. */
const shown = new Set<() => void>();
/** How long after a list appears a Back event can still arrive for it. */
const SETTLE_MS = 300;

const address = () => window.location.pathname + window.location.search;

if (typeof window !== "undefined") {
	window.addEventListener("popstate", () => {
		returning = address();
		// The router may have drawn the list already, or may still have to: see useListPlace.
		for (const restore of [...shown]) restore();
	});
	// Going somewhere else ends a return that found no list. Other input does not, since a slow
	// list may still be loading.
	window.addEventListener(
		"click",
		(event) => {
			const target = event.target instanceof Element ? event.target : null;
			if (target?.closest("a[href], [role=option]")) returning = null;
		},
		true,
	);
	window.addEventListener(
		"keydown",
		(event) => {
			// Enter in the search box opens a result without a click.
			if (event.key === "Enter" && event.target instanceof HTMLInputElement) returning = null;
		},
		true,
	);
}

/** A return holds the place this long, since parts around the box can still arrive. */
const HOLD_MS = 300;
/** After this long the content is taken to be shorter than it was. */
const GIVE_UP_MS = 2000;
const INPUTS = ["wheel", "pointerdown", "touchstart", "keydown"];

/** Puts a box back where it was, until the page has settled or the reader moves on. */
function hold(node: HTMLElement, top: number, onEnd: () => void): () => void {
	const start = performance.now();
	let frame = 0;
	const stop = () => {
		cancelAnimationFrame(frame);
		for (const input of INPUTS) window.removeEventListener(input, stop, true);
		onEnd();
	};
	const step = () => {
		node.scrollTop = top;
		const spent = performance.now() - start;
		const there = Math.abs(node.scrollTop - top) <= 1;
		if (spent < HOLD_MS || (!there && spent < GIVE_UP_MS)) frame = requestAnimationFrame(step);
		else stop();
	};
	for (const input of INPUTS)
		window.addEventListener(input, stop, { capture: true, passive: true });
	step();
	return stop;
}

/**
 * Keeps the place in a list that scrolls in its own box, which browsers do not restore. Only a
 * return gets it back: opening the list from the menu starts at the top.
 */
export function useListPlace(box: RefObject<HTMLElement | null>, label: string) {
	useEffect(() => {
		const node = box.current;
		if (!node) return;
		const key = () => `${address()} ${label}`;
		/** Ends a return that is under way. */
		let release: (() => void) | null = null;
		const remember = (link: string | null) => places.set(key(), { box: node.scrollTop, link });
		const restore = () => {
			const place = places.get(key());
			if (returning !== address() || !place) return;
			returning = null;
			clearTimeout(fresh);
			release = hold(node, place.box, () => {
				release = null;
			});
			requestAnimationFrame(() => {
				if (!place.link || document.activeElement !== document.body) return;
				[...node.querySelectorAll<HTMLElement>("a[href]")]
					.find((link) => link.getAttribute("href") === place.link)
					?.focus({ preventScroll: true });
			});
		};
		// A new visit replaces the place of an earlier one.
		const fresh = setTimeout(() => remember(null), SETTLE_MS);
		restore();
		shown.add(restore);
		const onScroll = () => {
			// On its way back the box can still be too tall to scroll that far.
			if (!release) remember(places.get(key())?.link ?? null);
		};
		// Any click can lead away, also one in the menu.
		const onClick = (event: MouseEvent) => {
			const target = event.target instanceof Element ? event.target : null;
			const link = target && node.contains(target) ? target.closest("a[href]") : null;
			remember(link?.getAttribute("href") ?? null);
		};
		node.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("click", onClick, true);
		return () => {
			clearTimeout(fresh);
			release?.();
			shown.delete(restore);
			node.removeEventListener("scroll", onScroll);
			window.removeEventListener("click", onClick, true);
		};
	}, [box, label]);
}

/** How far down each page was, by address. In memory only, as above. */
const pages = new Map<string, number>();

/** The same for the page as a whole: it scrolls in the app's own box, not in the window. */
export function usePagePlace(box: RefObject<HTMLElement | null>, path: string) {
	/** `goal`: the address being returned to. `release`: ends the return that is under way. */
	const page = useRef({ path, goal: null as string | null, release: () => {} });
	const go = useCallback(() => {
		const now = page.current;
		const top = now.goal === null ? undefined : pages.get(now.goal);
		if (top === undefined || !box.current) {
			now.goal = null;
			return;
		}
		now.release = hold(box.current, top, () => {
			now.goal = null;
		});
	}, [box]);

	useEffect(() => {
		const node = box.current;
		if (!node) return;
		const now = page.current;
		const onScroll = () => {
			if (now.goal === null) pages.set(address(), node.scrollTop);
		};
		const onReturn = (event: PopStateEvent) => {
			// Without a state it is a jump to an anchor, which the browser scrolls to itself.
			if (!event.state) return;
			now.release();
			now.goal = address();
			// Another page is not drawn yet: the effect below goes on when it is.
			if (window.location.pathname === now.path) go();
		};
		// Also while the page of the return is not drawn yet.
		const onInput = () => {
			now.goal = null;
		};
		node.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("popstate", onReturn);
		for (const input of INPUTS)
			window.addEventListener(input, onInput, { capture: true, passive: true });
		return () => {
			now.release();
			node.removeEventListener("scroll", onScroll);
			window.removeEventListener("popstate", onReturn);
			for (const input of INPUTS) window.removeEventListener(input, onInput, true);
		};
	}, [box, go]);

	useEffect(() => {
		const now = page.current;
		now.path = path;
		if (now.goal === address()) return go();
		now.release();
		const node = box.current;
		if (!node) return;
		// A new visit replaces the place of an earlier one; the router already scrolled it. Not at
		// once: it can draw the page of a Back event before onReturn hears of that event.
		const fresh = setTimeout(() => {
			if (now.goal === null) pages.set(address(), node.scrollTop);
		});
		return () => clearTimeout(fresh);
	}, [box, path, go]);
}
