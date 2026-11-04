import type { DatasetMetadata, GlossaryResponse, OntologyResponse } from "./metadata-types";
import type {
	CatalogEntry,
	CatalogFilters,
	CatalogSummary,
	JobDetail,
	JobFilters,
	JobRunsResponse,
	JobSummary,
	Lineage,
} from "./types";

/**
 * API base for browser calls. Empty (the default) means the same origin: the UI and the BFF sit
 * behind one Ingress host, `/api` goes to the BFF, no CORS (decision A8). A build may still set an
 * absolute origin for local development. A trailing slash is removed so "/" also means same origin.
 * NOTE: keep `process.env.NEXT_PUBLIC_API_URL` literal below, Next inlines it at build time.
 */
export function normalizeApiUrl(raw: string | undefined): string {
	return (raw ?? "").trim().replace(/\/+$/, "");
}

export const API_URL = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL);

/** Cookies go only to the same origin; an absolute API origin is the dev topology and needs CORS. */
export function requestCredentials(apiUrl: string = API_URL): RequestCredentials {
	return apiUrl ? "include" : "same-origin";
}

let unauthorizedHandler: (() => void) | null = null;

/** The session layer registers here so a 401 from ANY call revalidates the session at once. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
	unauthorizedHandler = handler;
}

export function notifyUnauthorized() {
	unauthorizedHandler?.();
}
export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
		this.name = "ApiError";
	}
}

type Params = Record<string, string | boolean | undefined>;

export function buildQuery(params: Params): string {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === "") continue;
		search.set(key, String(value));
	}
	const text = search.toString();
	return text ? `?${text}` : "";
}

async function get<T>(path: string, params: Params = {}): Promise<T> {
	const response = await fetch(`${API_URL}${path}${buildQuery(params)}`, {
		headers: { Accept: "application/json" },
		credentials: requestCredentials(),
		cache: "no-store",
	});
	if (!response.ok) {
		let detail = response.statusText;
		try {
			const body = (await response.json()) as { detail?: unknown };
			if (typeof body.detail === "string") detail = body.detail;
		} catch {
			// keep the status text
		}
		if (response.status === 401) notifyUnauthorized();
		throw new ApiError(response.status, detail);
	}
	return (await response.json()) as T;
}

export const catalogApi = {
	list: (filters: CatalogFilters) =>
		get<CatalogSummary[]>("/api/v1/catalog/tables", {
			q: filters.q,
			namespace: filters.namespace,
			tier: filters.tier,
			kind: filters.kind,
			pii: filters.pii,
			federated: filters.federated,
			include_example: filters.includeExample,
		}),
	table: (id: string) => get<CatalogEntry>(`/api/v1/catalog/tables/${encodeURIComponent(id)}`),
	lineage: (id: string, depth = 3) =>
		get<Lineage>(`/api/v1/catalog/tables/${encodeURIComponent(id)}/lineage`, {
			depth: String(depth),
		}),
};

export const jobsApi = {
	list: (filters: JobFilters = {}) =>
		get<JobSummary[]>("/api/v1/jobs", {
			q: filters.q,
			namespace: filters.namespace,
			include_example: filters.includeExample,
		}),

	detail: (id: string) => get<JobDetail>(`/api/v1/jobs/${encodeURIComponent(id)}`),
	runs: (id: string, limit = 20) =>
		get<JobRunsResponse>(`/api/v1/jobs/${encodeURIComponent(id)}/runs`, {
			limit: String(limit),
		}),
};

export const metadataApi = {
	ontology: (domain?: string) => get<OntologyResponse>("/api/v1/metadata/ontology", { domain }),
	dataset: (id: string) =>
		get<DatasetMetadata>(`/api/v1/catalog/tables/${encodeURIComponent(id)}/metadata`),
	glossary: () => get<GlossaryResponse>("/api/v1/metadata/glossary"),
};
