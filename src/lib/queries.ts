import { queryOptions } from "@tanstack/react-query";
import { ApiError, catalogApi, jobsApi, metadataApi, specsApi } from "./api";
import type { CatalogFilters } from "./types";

/**
 * One definition per shared read, so every page and the global search use the same cache entry.
 * Specs change by merge request, so a minute-old answer is still a fair one; Refresh and Retry
 * always ask again.
 */
const SPEC_STALE_MS = 60_000;

export const inventoryQuery = (filters: CatalogFilters) =>
	queryOptions({
		queryKey: ["catalog-inventory", filters],
		queryFn: () => catalogApi.inventory(filters),
		staleTime: SPEC_STALE_MS,
		retry: false,
	});

export const jobsQuery = (includeExample: boolean) =>
	queryOptions({
		queryKey: ["jobs", { includeExample }],
		queryFn: () => jobsApi.list({ includeExample }),
		staleTime: SPEC_STALE_MS,
	});

export const definitionsQuery = (includeExample: boolean) =>
	queryOptions({
		queryKey: ["definitions", { includeExample }],
		queryFn: () => specsApi.definitions({ includeExample }),
		staleTime: SPEC_STALE_MS,
	});

export const contractsQuery = () =>
	queryOptions({
		queryKey: ["contracts"],
		queryFn: () => specsApi.contracts(),
		staleTime: SPEC_STALE_MS,
	});

export const glossaryQuery = () =>
	queryOptions({
		queryKey: ["glossary"],
		queryFn: () => metadataApi.glossary(),
		staleTime: SPEC_STALE_MS,
	});

/** One retry for a passing fault. A 4xx answer is an answer: asking again only delays it. */
export function shouldRetry(failures: number, error: unknown): boolean {
	if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
	return failures < 1;
}
