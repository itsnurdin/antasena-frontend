import { type RefObject, useEffect } from "react";

interface Place {
	box: number;
	page: number;
	/** The link that was opened, which gets the focus back. */
	link: string | null;
}

/** Where each list was left, by address and list. In memory only: a reload forgets it. */
const places = new Map<string, Place>();
/** The address being returned to by Back, Forward or a "Back to …" link; null for a new visit. */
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
	// list may still be loading. Captured, so a Back link can say otherwise in its own click.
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

/** Call when a link leads back to a list as the reader left it. */
export function returnTo(href: string) {
	returning = href;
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
		const remember = (link: string | null) =>
			places.set(key(), { box: node.scrollTop, page: window.scrollY, link });
		const restore = () => {
			const place = places.get(key());
			if (returning !== address() || !place) return;
			returning = null;
			clearTimeout(fresh);
			node.scrollTop = place.box;
			// Once the page has its full height again.
			requestAnimationFrame(() => {
				window.scrollTo(0, place.page);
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
		const onScroll = () => remember(places.get(key())?.link ?? null);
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
			shown.delete(restore);
			node.removeEventListener("scroll", onScroll);
			window.removeEventListener("click", onClick, true);
		};
	}, [box, label]);
}
