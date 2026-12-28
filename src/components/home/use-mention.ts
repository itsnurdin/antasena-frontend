import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { IconName } from "@/components/portal/ico";
import { assistantApi } from "@/lib/assistant-api";
import { glossaryQuery, inventoryQuery, jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import type { Assistant } from "./use-assistant";

export interface MentionOption {
	key: string;
	name: string;
	icon: IconName;
	/** What picking it does. */
	hint: string;
	/** The assistant can be given its metadata; anything else is only named in the text. */
	shares: boolean;
}

/** The word after an "@" just before the caret, or null. */
export const mentionAt = (text: string): string | null =>
	/(?:^|\s)@([\w.-]*)$/.exec(text)?.[1] ?? null;

/** The list behind "@": what the reader may see in the catalog, the job list and the glossary. */
export function useMention(assistant: Assistant) {
	const [word, setWord] = useState<string | null>(null);
	const [at, setAt] = useState(0);
	const [examples] = useShowExamples();
	const catalog = useQuery(inventoryQuery({ includeExample: examples }));
	const jobs = useQuery(jobsQuery(examples));
	const terms = useQuery({ ...glossaryQuery(), enabled: word !== null });
	const { capabilities, person } = assistant;
	const shared = useQuery({
		queryKey: ["assistant-datasets", "home", person],
		queryFn: ({ signal }) => assistantApi.datasets(signal),
		enabled: capabilities?.clickhouse_context === true,
		staleTime: 300_000,
		retry: false,
	});
	const sharable = new Set(
		capabilities?.clickhouse_context && !shared.isError
			? shared.data?.datasets.map((item) => item.id)
			: [],
	);
	const search = word?.toLowerCase() ?? "";
	const find = (names: string[], kind: string, icon: IconName): MentionOption[] =>
		names
			.filter((name) => name.toLowerCase().includes(search))
			.map((name) => {
				const shares = kind === "Table" && sharable.has(name);
				return {
					key: `${kind} ${name}`,
					name,
					icon,
					hint: shares ? `${kind}, with its metadata` : `${kind}, name only`,
					shares,
				};
			});
	const groups =
		word === null
			? []
			: [
					find(catalog.data?.items.map((item) => item.id) ?? [], "Table", "cols"),
					find(jobs.data?.map((item) => item.id) ?? [], "Job", "jobs"),
					find(terms.data?.terms.map((item) => item.name) ?? [], "Term", "glossary"),
				];
	return {
		word,
		at,
		setAt,
		options: search ? groups.flat().slice(0, 8) : groups.flatMap((group) => group.slice(0, 3)),
		/** Said when nothing matches; a list that could not be read is not an empty one. */
		nothing:
			catalog.isPending || jobs.isPending || terms.isPending
				? "Loading tables, jobs and terms…"
				: catalog.isError || jobs.isError || terms.isError
					? "Some tables, jobs or terms could not be read, and no other name matches."
					: catalog.data.coverage === "partial" || terms.data.status !== "available"
						? "No matches. The list of tables or terms is not complete."
						: "No matches among tables, jobs and terms.",
		canShare: (id: string) => sharable.has(id),
		look(next: string | null) {
			setWord(next);
			setAt(0);
		},
	};
}
