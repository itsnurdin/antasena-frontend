"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { Breakable } from "@/components/ui/breakable";
import { inventoryQuery } from "@/lib/queries";

/** Every dataset id the catalog lists, examples included. Empty until it is known. */
export function useKnownDatasets(): Set<string> {
	const { data } = useQuery(inventoryQuery({ includeExample: true }));
	return useMemo(() => new Set(data?.items.map((item) => item.id)), [data]);
}

/** A dataset, linked once the catalog confirms it lists it. Until then, or if it does not, text. */
export function DatasetLink({ id, className = "" }: { id: string; className?: string }) {
	if (!useKnownDatasets().has(id))
		return (
			<span className={`break-words ${className}`}>
				<Breakable text={id} />
			</span>
		);
	return (
		<Link
			href={`/catalog?table=${encodeURIComponent(id)}`}
			aria-label={id}
			className={`link break-words ${className}`}
		>
			<Breakable text={id} />
		</Link>
	);
}
