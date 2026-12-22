import { useMemo, useSyncExternalStore } from "react";

// Stands in for next/navigation: like Next.js, replaceState updates useSearchParams.
const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...args: Parameters<History["replaceState"]>) => {
	replaceState(...args);
	for (const listener of listeners) listener();
};

export function useSearchParams() {
	const search = useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => window.location.search,
	);
	return useMemo(() => new URLSearchParams(search), [search]);
}
