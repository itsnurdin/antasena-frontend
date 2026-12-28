"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { metadataApi } from "@/lib/api";
import type { OntologyResponse } from "@/lib/metadata-types";
import { useNamespace } from "@/lib/namespace";
import { inventoryQuery } from "@/lib/queries";

/** The one read behind the ontology, the products and the domains of the glossary. */
export const ontologyQuery = {
	queryKey: ["ontology"],
	queryFn: () => metadataApi.ontology(),
};

/** Every table a domain describes, to find its namespace. */
export function domainTables(data: OntologyResponse | undefined, domain: string): string[] {
	if (!data) return [];
	return [
		...data.entities
			.filter((entity) => entity.domain === domain)
			.flatMap((entity) => [
				...(entity.canonical_table ? [entity.canonical_table] : []),
				...entity.representations.map((r) => r.table_id),
			]),
		...data.products.filter((p) => p.domain === domain).flatMap((p) => p.tables),
	];
}

/**
 * The chosen namespace, for metadata that names none itself: its tables do, in the catalog.
 * What the catalog cannot place stays visible, rather than being hidden without a reason.
 */
export function useMetadataScope() {
	const { current, all, choose } = useNamespace();
	const { data } = useQuery({
		...inventoryQuery({ includeExample: true }),
		// With one namespace there is nothing to choose between.
		enabled: all.length > 1,
	});
	const places = useMemo(
		() => new Map(data?.items.map((item) => [item.id, item.namespace])),
		[data],
	);
	const inNamespace = (tables: string[], namespace = current) => {
		if (!namespace) return true;
		const known = tables.flatMap((id) => {
			const place = places.get(id);
			return place && all.includes(place) ? [place] : [];
		});
		return !known.length || known.includes(namespace);
	};
	return { current, all, choose, inNamespace };
}

/** The page has something, but not in the namespace the reader works in. */
export function OtherNamespace({
	what,
	complete,
	scope,
	elsewhere,
}: {
	/** "entity", "domain" or "term". */
	what: string;
	/** Only a complete response can show that nothing is declared. */
	complete: boolean;
	scope: ReturnType<typeof useMetadataScope>;
	/** The tables of everything the page could show. */
	elsewhere: string[][];
}) {
	const other = scope.all.find(
		(name) =>
			name !== scope.current && elsewhere.some((tables) => scope.inNamespace(tables, name)),
	);
	return (
		<section className="panel">
			<div className="empty">
				<h2>{complete ? "No data yet" : "Nothing to show"}</h2>
				<p>
					{complete
						? `No ${what} is declared for the ${scope.current} namespace yet.`
						: `No ${what} of the ${scope.current} namespace is in this response, which is incomplete.`}
				</p>
				{other ? (
					<div>
						<button type="button" className="btn" onClick={() => scope.choose(other)}>
							View {other}
						</button>
					</div>
				) : null}
			</div>
		</section>
	);
}
