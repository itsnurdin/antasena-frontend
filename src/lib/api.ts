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

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:18000").replace(
	/\/+$/,
	"",
);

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
		credentials: "include",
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
		throw new ApiError(response.status, detail);
	}
	return (await response.json()) as T;
}

export interface ObservationEvidence {
	status: string;
	source: string;
	message: string;
	rows: Record<string, unknown>[];
	observed_at: number;
	limitations: string[];
}
export const catalogApi = {
	observations: (id: string, kind: "quality" | "usage" | "access") =>
		get<ObservationEvidence>(
			`/api/v1/catalog/tables/${encodeURIComponent(id)}/observations/${kind}`,
		),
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
