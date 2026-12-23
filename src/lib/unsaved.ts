import { useEffect } from "react";

/** Forms on screen that hold input no record has yet. */
const unsaved = new Set<symbol>();
const QUESTION = "Your request is not saved. Leave and lose it?";

/** True when nothing would be lost, or the person agrees to lose it. */
export function mayLeave(): boolean {
	return unsaved.size === 0 || window.confirm(QUESTION);
}

/** The person has agreed (or the session is gone), so the browser need not ask again. */
export function forgetUnsaved(): void {
	unsaved.clear();
}

/**
 * Asks before unsaved input is lost: on closing or reloading the tab, and on a link to another
 * page. The browser's Back button and the search dialog are not covered.
 */
export function useUnsavedGuard(dirty: boolean): void {
	useEffect(() => {
		if (!dirty) return;
		const form = Symbol("unsaved form");
		unsaved.add(form);
		const beforeUnload = (event: BeforeUnloadEvent) => {
			if (unsaved.size) event.preventDefault();
		};
		// Capture, so the answer comes before the router handles the click.
		const click = (event: MouseEvent) => {
			const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
			if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
			if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
				return;
			const to = new URL(link.href, window.location.href);
			// Another origin or a full page load is asked about by the browser itself.
			if (to.origin !== window.location.origin || to.pathname === window.location.pathname)
				return;
			if (mayLeave()) return forgetUnsaved();
			event.preventDefault();
			event.stopPropagation();
		};
		window.addEventListener("beforeunload", beforeUnload);
		document.addEventListener("click", click, true);
		return () => {
			unsaved.delete(form);
			window.removeEventListener("beforeunload", beforeUnload);
			document.removeEventListener("click", click, true);
		};
	}, [dirty]);
}
