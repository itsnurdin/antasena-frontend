import { useSyncExternalStore } from "react";

/** One "include examples" choice for every list. Off unless the reader turns it on. */
export const SHOW_EXAMPLES_KEY = "antasena:show-examples";
const listeners = new Set<() => void>();
/** Set only while storage refuses writes. */
let override: boolean | null = null;

function read(): boolean {
	if (override !== null) return override;
	try {
		return localStorage.getItem(SHOW_EXAMPLES_KEY) === "true";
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

export function setShowExamples(value: boolean) {
	try {
		localStorage.setItem(SHOW_EXAMPLES_KEY, String(value));
		override = null;
	} catch {
		/* Blocked storage keeps the choice until reload. */
		override = value;
	}
	for (const listener of listeners) listener();
}

export function useShowExamples() {
	return [useSyncExternalStore(subscribe, read, () => false), setShowExamples] as const;
}
