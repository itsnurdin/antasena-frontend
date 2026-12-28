import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

function live(key: string): string {
	return new URLSearchParams(window.location.search).get(key) ?? "";
}

/**
 * Filters kept in the address, so a link or reload restores them. Writes replace the history
 * entry; Next.js passes `replaceState` on to `useSearchParams`. A component using this needs a
 * Suspense boundary above it.
 */
export function useUrlFilters() {
	const params = useSearchParams();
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
