import { API_URL, ApiError, notifyUnauthorized, requestCredentials } from "./api";
import { AUTH_ROUTES } from "./auth-routes";

export interface Session {
	subject: string;
	permissions: string[];
	namespaces: string[];
	grants: { permissions: string[]; namespaces: string[] }[];
	policy_version: string;
	csrf: string | null;
	mode: "oidc" | "bearer" | "disabled";
	workflows_enabled: boolean;
}
export type Kind = "job" | "access" | "metadata";
export interface Draft {
	kind: Kind;
	namespace: string;
	title: string;
	justification: string;
	spec: Record<string, unknown>;
	assets: Record<string, string>;
	dataset?: string | null;
	scope: "metadata" | "read";
	proposed_change: string;
	intent: "create" | "modify";
	revision?: number;
	placement_database?: string | null;
	valid_for_days: number;
}
export interface Validation {
	diff?: string;
	valid: boolean;
	errors: string[];
	yaml: string;
	warnings: string[];
}
export interface WorkflowRequest {
	id: string;
	kind: Kind;
	namespace: string;
	actor: string;
	status: "draft" | "pending" | "approved" | "rejected";
	revision: number;
	expires: number;
	body: Draft & { validation: Validation | null; binding_hash: string };
	history?: { seq: number; at: number; actor: string; action: string; details: string }[];
}
export interface JobSchemas {
	databases: Record<string, string[]>;
	namespaces: string[];
	tasks: Record<string, { properties?: Record<string, unknown>; required?: string[] }>;
	source: string;
}

/**
 * `reportUnauthorized: false` is for the session query itself: its 401 is the state the session
 * layer already shows, and reporting it would revalidate the session in a loop.
 */
async function read<T>(
	path: string,
	init: RequestInit = {},
	{ reportUnauthorized = true }: { reportUnauthorized?: boolean } = {},
): Promise<T> {
	const response = await fetch(`${API_URL}${path}`, {
		...init,
		credentials: requestCredentials(),
		cache: "no-store",
		headers: { Accept: "application/json", ...init.headers },
	});
	if (!response.ok) {
		let detail = response.statusText;
		try {
			const body = (await response.json()) as { detail?: unknown };
			detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
		} catch {
			/* preserve safe status */
		}
		if (response.status === 401 && reportUnauthorized) notifyUnauthorized();
		throw new ApiError(response.status, detail);
	}
	return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}
const pendingKeys = new Map<string, string>();

/**
 * crypto.randomUUID exists only in secure contexts (HTTPS or localhost). Over plain HTTP to another
 * host it is undefined, which would make every mutation throw. getRandomValues has no such limit,
 * so build a v4 UUID from it. With no secure random source at all we fail closed.
 */
export function newIdempotencyKey(): string {
	const c = globalThis.crypto;
	if (typeof c?.randomUUID === "function") return c.randomUUID();
	if (typeof c?.getRandomValues !== "function")
		throw new Error("No secure random source available in this browser");
	const b = c.getRandomValues(new Uint8Array(16));
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The session read that every mutation needs for its CSRF token; its 401 is reported. */
async function currentSession(): Promise<Session> {
	try {
		return await operationsApi.session();
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) notifyUnauthorized();
		throw error;
	}
}

async function mutate<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
	const session = await currentSession();
	const fingerprint = JSON.stringify([session.subject, path, method, body]);
	const key = pendingKeys.get(fingerprint) ?? newIdempotencyKey();
	if (pendingKeys.size > 100) pendingKeys.clear();
	pendingKeys.set(fingerprint, key);
	const result = await read<T>(path, {
		method,
		headers: {
			"Content-Type": "application/json",
			"Idempotency-Key": key,
			...(session.csrf ? { "X-CSRF-Token": session.csrf } : {}),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	pendingKeys.delete(fingerprint);
	return result;
}
export const operationsApi = {
	session: () => read<Session>(AUTH_ROUTES.me, {}, { reportUnauthorized: false }),
	logout: () => mutate<void>(AUTH_ROUTES.logout),
	jobSource: (id: string) =>
		read<{
			namespace: string;
			spec: Record<string, unknown>;
			assets: Record<string, string>;
			placement_database: string;
		}>(`/api/v1/workflows/job-source/${encodeURIComponent(id)}`),
	schemas: () => read<JobSchemas>("/api/v1/workflows/job-schemas"),
	validateJob: (draft: Draft) => mutate<Validation>("/api/v1/workflows/validate-job", draft),
	list: () =>
		read<{ items: WorkflowRequest[]; total: number }>("/api/v1/workflows/requests?limit=100"),
	detail: (id: string) =>
		read<WorkflowRequest>(`/api/v1/workflows/requests/${encodeURIComponent(id)}`),
	save: (draft: Draft, id?: string) =>
		mutate<WorkflowRequest>(
			`/api/v1/workflows/requests${id ? `/${encodeURIComponent(id)}` : ""}`,
			draft,
			id ? "PUT" : "POST",
		),
	audit: () =>
		read<{
			items: {
				seq: number;
				at: number;
				actor: string;
				action: string;
				namespace: string;
				resource: string;
			}[];
		}>("/api/v1/workflows/audit?limit=100"),
};
