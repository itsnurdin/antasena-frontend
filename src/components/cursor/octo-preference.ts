import { useSyncExternalStore } from "react";
import { storedFlag } from "@/lib/stored-flag";

/** Off until the reader turns it on; kept in this browser. */
export const octoCursor = storedFlag("antasena:octo-cursor");
/** Mint green instead of coral. */
export const octoMint = storedFlag("antasena:octo-mint");

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
	return useSyncExternalStore(
		(listener) => {
			const query = window.matchMedia(REDUCED_MOTION);
			query.addEventListener("change", listener);
			return () => query.removeEventListener("change", listener);
		},
		() => window.matchMedia(REDUCED_MOTION).matches,
		() => false,
	);
}

/** Whether Delta could not be drawn here, so Settings can say why nothing changed. */
let failed = false;
const listeners = new Set<() => void>();

export function setOctoFailed(value: boolean) {
	failed = value;
	for (const listener of listeners) listener();
}

export function useOctoFailed(): boolean {
	return useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		() => failed,
		() => false,
	);
}
