import { type RefObject, useEffect } from "react";

/** Where each list was scrolled to, by address and list. In memory only: a reload forgets it. */
const places = new Map<string, { box: number; page: number }>();
/** The address being returned to by Back, Forward or a "Back to …" link; null for a new visit. */
let returning: string | null = null;
/** The lists on screen. Each puts itself back if it is the one being returned to. */
const shown = new Set<() => void>();

const address = () => window.location.pathname + window.location.search;

if (typeof window !== "undefined") {
	window.addEventListener("popstate", () => {
		returning = address();
		// The router may have drawn the list already, or may still have to: see useListPlace.
		for (const restore of [...shown]) restore();
	});
	// Whatever the reader does next is a new visit. Captured, so a Back link can still say
	// otherwise in its own click.
	const forget = () => {
		returning = null;
	};
	window.addEventListener("click", forget, true);
	window.addEventListener("keydown", forget, true);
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
		const restore = () => {
			const here = address();
			const place = places.get(`${here} ${label}`);
			if (returning !== here || !place) return;
			returning = null;
			node.scrollTop = place.box;
			// Once the page has its full height again.
			requestAnimationFrame(() => window.scrollTo(0, place.page));
		};
		restore();
		shown.add(restore);
		const remember = () =>
			places.set(`${address()} ${label}`, { box: node.scrollTop, page: window.scrollY });
		node.addEventListener("scroll", remember, { passive: true });
		// Opening a row is the moment that counts, and also covers a list that was not scrolled.
		node.addEventListener("click", remember, true);
		return () => {
			shown.delete(restore);
			node.removeEventListener("scroll", remember);
			node.removeEventListener("click", remember, true);
		};
	}, [box, label]);
}
