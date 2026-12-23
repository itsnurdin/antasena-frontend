import { AUTH_ROUTES } from "./auth-routes";
import type { DatasetMetadata, GlossaryResponse, OntologyResponse } from "./metadata-types";
import type {
	ContractDetail,
	ContractSummary,
	DefinitionDetail,
	DefinitionFilters,
	DefinitionSummary,
	PrivacyResponse,
	QualityResponse,
} from "./spec-types";
import type {
	CatalogEntry,
	CatalogFilters,
	CatalogInventory,
	CatalogSummary,
	JobDetail,
	JobFilters,
	JobRunsResponse,
	JobSummary,
	Lineage,
	WorkspaceRunsResponse,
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

/**
 * FastAPI validation errors (422) are an array of {loc, msg}. Show one `field: message` line each
 * instead of raw JSON; the leading "body" of the location is not a field.
 */
export function formatDetail(detail: unknown): string {
	if (!Array.isArray(detail)) return JSON.stringify(detail);
	const lines = detail.map((item) => {
		if (!item || typeof item !== "object") return String(item);
		const { loc, msg } = item as { loc?: unknown; msg?: unknown };
		const field = (Array.isArray(loc) ? loc : []).filter((p) => p !== "body").join(".");
		const text = typeof msg === "string" ? msg : JSON.stringify(item);
		return field ? `${field}: ${text}` : text;
	});
	return lines.join("\n");
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Renews the access cookie with the refresh cookie (POST /api/auth/refresh). SINGLE FLIGHT: while one
 * refresh is running every caller shares it, because the refresh token rotates and reusing it
 * revokes the whole session family. Never throws; false means "could not renew".
 */
export function refreshSession(): Promise<boolean> {
	if (refreshInFlight) return refreshInFlight;
	const run = (async () => {
		try {
			const response = await fetch(`${API_URL}${AUTH_ROUTES.refresh}`, {
				method: "POST",
				credentials: requestCredentials(),
				cache: "no-store",
				headers: { Accept: "application/json" },
			});
			return response.ok;
		} catch {
			return false;
		}
	})();
	refreshInFlight = run;
	void run.finally(() => {
		if (refreshInFlight === run) refreshInFlight = null;
	});
	return run;
}

export interface RequestOptions {
	/** Try one refresh and one retry on a 401 (default true). Off for logout. */
	refresh?: boolean;
	/** Tell the session layer about a final 401 (default true). Off for the session read itself. */
	reportUnauthorized?: boolean;
}

function send(path: string, init: RequestInit): Promise<Response> {
	return fetch(`${API_URL}${path}`, {
		...init,
		credentials: requestCredentials(),
		cache: "no-store",
		headers: { Accept: "application/json", ...init.headers },
	});
}

/**
 * The one request core of the UI. On a 401 it refreshes the session once (shared by concurrent
 * callers) and retries the call once. The retry also happens when OUR refresh failed, because
 * another tab may have won the rotation and set fresh cookies (backend grace window); a retry that
 * is still 401 is final and is reported to the session layer, which shows the sign-in banner.
 */
export async function apiRequest(
	path: string,
	init: RequestInit = {},
	{ refresh = true, reportUnauthorized = true }: RequestOptions = {},
): Promise<Response> {
	let response = await send(path, init);
	if (response.status === 401 && refresh) {
		await refreshSession();
		response = await send(path, init);
	}
	if (!response.ok) {
		let detail = response.statusText || `Request failed (HTTP ${response.status})`;
		try {
			const body = (await response.json()) as { detail?: unknown };
			if (typeof body.detail === "string") detail = body.detail;
			else if (body.detail !== undefined) detail = formatDetail(body.detail);
		} catch {
			// keep the status text
		}
		if (response.status === 401 && reportUnauthorized) notifyUnauthorized();
		throw new ApiError(response.status, detail);
	}
	return response;
}

async function get<T>(path: string, params: Params = {}): Promise<T> {
	const response = await apiRequest(`${path}${buildQuery(params)}`);
	return (await response.json()) as T;
}
function catalogParams(filters: CatalogFilters): Params {
	return {
		q: filters.q,
		namespace: filters.namespace,
		tier: filters.tier,
		kind: filters.kind,
		pii: filters.pii,
		federated: filters.federated,
		include_example: filters.includeExample,
	};
}

export const catalogApi = {
	list: (filters: CatalogFilters) =>
		get<CatalogSummary[]>("/api/v1/catalog/tables", catalogParams(filters)),
	inventory: async (filters: CatalogFilters) => {
		const data = await get<CatalogInventory>(
			"/api/v1/catalog/inventory",
			catalogParams(filters),
		);
		if (
			!Array.isArray(data?.items) ||
			!["complete", "partial"].includes(data.coverage) ||
			!["metadata_service", "morax_preview", "morax_clickhouse_preview"].includes(data.source)
		) {
			throw new Error("Catalog source or coverage is unknown");
		}
		return data;
	},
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

export const runsApi = {
	/** `limit` is 1-100; it counts Airflow runs before those you may not read are left out. */
	list: (offset = 0, limit = 20) =>
		get<WorkspaceRunsResponse>("/api/v1/runs", {
			offset: String(offset),
			limit: String(limit),
		}),
};

export const metadataApi = {
	ontology: (domain?: string) => get<OntologyResponse>("/api/v1/metadata/ontology", { domain }),
	dataset: (id: string) =>
		get<DatasetMetadata>(`/api/v1/catalog/tables/${encodeURIComponent(id)}/metadata`),
	glossary: () => get<GlossaryResponse>("/api/v1/metadata/glossary"),
};

export const specsApi = {
	definitions: (filters: DefinitionFilters = {}) =>
		get<DefinitionSummary[]>("/api/v1/definitions/tables", {
			q: filters.q,
			namespace: filters.namespace,
			kind: filters.kind,
			include_example: filters.includeExample,
		}),
	definition: (id: string) =>
		get<DefinitionDetail>(`/api/v1/definitions/tables/${encodeURIComponent(id)}`),
	contracts: () => get<ContractSummary[]>("/api/v1/governance/contracts"),
	contract: (dataset: string) =>
		get<ContractDetail>(`/api/v1/governance/contracts/${encodeURIComponent(dataset)}`),
	quality: () => get<QualityResponse>("/api/v1/governance/quality"),
	privacy: () => get<PrivacyResponse>("/api/v1/governance/privacy"),
};
