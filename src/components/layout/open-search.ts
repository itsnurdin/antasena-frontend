const OPEN_EVENT = "antasena:open-search";

/** Any page can open the global search; the shell owns the dialog. */
export function openSearch() {
	window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenSearch(handler: () => void): () => void {
	window.addEventListener(OPEN_EVENT, handler);
	return () => window.removeEventListener(OPEN_EVENT, handler);
}
