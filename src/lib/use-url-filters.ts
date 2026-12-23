import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

function live(key: string): string {
	return new URLSearchParams(window.location.search).get(key) ?? "";
}

/** The filters each list was last left with. In memory only: a reload forgets them. */
const lastSearch = new Map<string, string>();

/** The address of a list as the reader left it, for a "Back to …" link. */
export function listHref(path: string): string {
	return path + (lastSearch.get(path) ?? "");
}

/**
 * Filters kept in the address, so a link or reload restores them. Writes replace the history
 * entry; Next.js passes `replaceState` on to `useSearchParams`. A component using this needs a
 * Suspense boundary above it.
 */
export function useUrlFilters() {
	const params = useSearchParams();
	// biome-ignore lint/correctness/useExhaustiveDependencies: params is the signal to re-read.
	useEffect(() => {
		lastSearch.set(window.location.pathname, window.location.search);
	}, [params]);
	const get = useCallback((key: string) => params.get(key) ?? "", [params]);
	/** Applies every change at once. An empty value removes its key. */
	const set = useCallback((changes: Record<string, string>) => {
		const next = new URLSearchParams(window.location.search);
		for (const [key, value] of Object.entries(changes)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		const query = next.toString();
		window.history.replaceState(
			null,
			"",
			query ? `${window.location.pathname}?${query}` : window.location.pathname,
		);
	}, []);
	return { get, set };
}

/** A search box kept in the address. The typed text is local, so typing never waits for it. */
export function useUrlSearch(key = "q"): [string, (value: string) => void] {
	const { get, set } = useUrlFilters();
	const fromUrl = get(key);
	const [text, setText] = useState(fromUrl);
	const written = useRef(fromUrl);
	// biome-ignore lint/correctness/useExhaustiveDependencies: fromUrl is the signal to re-read.
	useEffect(() => {
		// The address itself, since fromUrl can lag behind fast typing.
		const current = live(key);
		if (current === written.current) return;
		written.current = current;
		setText(current);
	}, [fromUrl, key]);
	const search = (value: string) => {
		setText(value);
		written.current = value;
		set({ [key]: value });
	};
	return [text, search];
}
