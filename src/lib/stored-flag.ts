import { useSyncExternalStore } from "react";

/** A yes/no choice of the reader that every component on the page shares, kept in this browser. */
export function storedFlag(key: string) {
	const listeners = new Set<() => void>();
	/** Set only while storage refuses writes. */
	let override: boolean | null = null;

	function read(): boolean {
		if (override !== null) return override;
		try {
			return localStorage.getItem(key) === "true";
		} catch {
			return false;
		}
	}

	function subscribe(listener: () => void) {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	}

	function set(value: boolean) {
		try {
			localStorage.setItem(key, String(value));
			override = null;
		} catch {
			/* Blocked storage keeps the choice until reload. */
			override = value;
		}
		for (const listener of listeners) listener();
	}

	return { set, use: () => useSyncExternalStore(subscribe, read, () => false) };
}
