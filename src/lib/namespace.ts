import { useQuery } from "@tanstack/react-query";
import { operationsApi } from "./operations-api";
import { storedValue } from "./stored-value";

const chosen = storedValue("antasena:namespace");

/** The session that SessionBoundary keeps fresh. Reading it here never asks the server. */
export function useSession() {
	return useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		enabled: false,
	}).data;
}

/**
 * The namespace the reader works in: one of the namespaces of the session. It is a view choice,
 * not a permission; the server decides what may be read.
 */
export function useNamespace(): {
	current: string | null;
	all: string[];
	choose: (name: string) => void;
} {
	const all = useSession()?.namespaces ?? [];
	const value = chosen.use();
	return {
		current: value && all.includes(value) ? value : (all[0] ?? null),
		all,
		choose: chosen.set,
	};
}
