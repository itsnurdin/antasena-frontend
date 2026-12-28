import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { metadataApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
import { None } from "./facts";

/** Domain, steward, ontology, terms and contract of a table. One cache entry for every tab. */
export function useDatasetMetadata(id: string, enabled = true) {
	const query = useQuery({
		queryKey: ["dataset-metadata", id],
		queryFn: () => metadataApi.dataset(id),
		enabled,
	});
	const data: DatasetMetadata | undefined = query.isError ? undefined : query.data;
	/** A value of the metadata, or the reason there is none: only a complete answer says "not declared". */
	const fact = (value: ReactNode, none = "Not declared") => {
		if (value) return value;
		if (query.isPending) return <None>Loading…</None>;
		if (query.isError) return <None>Could not load</None>;
		return <None>{data?.status === "available" ? none : "Not available"}</None>;
	};
	return { query, data, fact };
}
