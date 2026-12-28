import { useSyncExternalStore } from "react";

/** A small choice of the reader, shared by every component on the page and kept in this browser. */
export function storedValue(key: string, accept: (value: string) => boolean = () => true) {
	const listeners = new Set<() => void>();
	/** Set only while storage refuses writes. */
	let override: string | null = null;

	function read(): string | null {
		if (override !== null) return override;
		try {
			const value = localStorage.getItem(key);
			return value !== null && accept(value) ? value : null;
		} catch {
			return null;
		}
	}

	function subscribe(listener: () => void) {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	}

	function set(value: string) {
		try {
			localStorage.setItem(key, value);
			override = null;
		} catch {
			/* Blocked storage keeps the choice until reload. */
			override = value;
		}
		for (const listener of listeners) listener();
	}

	/** Null on the server, before the first paint in the browser, and when nothing was chosen. */
	return { set, read, use: () => useSyncExternalStore(subscribe, read, () => null) };
}
