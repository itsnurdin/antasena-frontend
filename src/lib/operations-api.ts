import { apiRequest } from "./api";
import { AUTH_ROUTES } from "./auth-routes";

/**
 * Shapes of GET /api/v1/me and of the record-only workflow API. They mirror the pinned backend
 * fixtures (antasena-backend commit 8174524, copies in src/test/contract/) and
 * `src/lib/contract.test.ts` fails when they drift. There is no CSRF token, no `subject`, no
 * `grants`, no `mode`: the subject is `person_id`, the mode is `auth_mode`, the browser's Fetch
 * Metadata is the CSRF defence.
 */
export interface Session {
	person_id: string;
	email: string;
	display_name: string;
	permissions: string[];
	namespaces: string[];
	/** Epoch seconds, null with auth disabled. */
	access_expires_at: number | null;
	auth_mode: "oidc" | "disabled";
	workflows_enabled: boolean;
}

const strings = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/**
 * Reads a /me answer without trusting it: absent or wrong fields get safe values instead of
 * crashing the UI. An unknown auth mode counts as "oidc" so a sign-out stays available.
 */
export function parseSession(raw: unknown): Session {
	const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
	const text = (v: unknown) => (typeof v === "string" ? v : "");
	return {
		person_id: text(r.person_id),
		email: text(r.email),
		display_name: text(r.display_name),
		permissions: strings(r.permissions),
		namespaces: strings(r.namespaces),
		access_expires_at: typeof r.access_expires_at === "number" ? r.access_expires_at : null,
		auth_mode: r.auth_mode === "disabled" ? "disabled" : "oidc",
		workflows_enabled: r.workflows_enabled === true,
	};
}

export type Kind = "job" | "access" | "metadata";

/** Exactly the keys the backend accepts in a draft; any other key is a 422. */
export const DRAFT_KEYS = [
	"kind",
	"namespace",
	"title",
	"justification",
	"spec",
	"assets",
	"dataset",
	"scope",
	"proposed_change",
	"intent",
	"placement_database",
] as const;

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
	placement_database?: string | null;
}

/** Copies only the accepted keys, so a stray field can never reach the backend. */
export function toDraftPayload(draft: Draft): Draft {
	const source = draft as unknown as Record<string, unknown>;
	const out: Record<string, unknown> = {};
	for (const key of DRAFT_KEYS) {
		if (key in source) out[key] = source[key];
	}
	out.dataset = source.dataset ?? null;
	out.placement_database = source.placement_database || null;
	return out as unknown as Draft;
}

export interface Validation {
	path?: string;
	source_hash?: string;
	diff?: string;
	valid: boolean;
	errors: string[];
	yaml: string;
	warnings: string[];
}

/** A saved workflow record. Record only: never approved, never applied, nothing executes. */
export interface WorkflowRequest {
	id: string;
	kind: Kind;
	namespace: string;
	actor: string;
	status: "recorded";
	revision: number;
	created_at: number;
	body: Draft & { validation: Validation | null };
	applied: boolean;
	execution: string;
	note: string;
}
export interface RecordList {
	items: WorkflowRequest[];
	total: number;
	execution: string;
}
export interface JobSchemas {
	job?: Record<string, unknown>;
	databases: Record<string, string[]>;
	namespaces: string[];
	tasks: Record<string, { properties?: Record<string, unknown>; required?: string[] }>;
	source: string;
}

export interface JobSource {
	namespace: string;
	spec: Record<string, unknown>;
	assets: Record<string, string>;
	placement_database: string;
	intent: "create" | "modify";
}
export interface AuditList {
	items: {
		seq: number;
		at: number;
		actor: string;
		action: string;
		namespace: string;
		resource: string;
	}[];
	next?: number | null;
}
/** One newest-first page of `GET /workflows/audit?order=desc`; `before` is the older-page cursor. */
export interface AuditPage {
	items: AuditList["items"];
	order: "desc";
	before: number | null;
}

/** Page sizes for the paged lists (the backend accepts 1-100). */
export const RECORD_PAGE_SIZE = 50;
export const AUDIT_PAGE_SIZE = 50;

async function read<T>(
	path: string,
	init: RequestInit = {},
	options?: Parameters<typeof apiRequest>[2],
): Promise<T> {
	const response = await apiRequest(path, init, options);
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

/**
 * POST with an Idempotency-Key. No session read and no CSRF header: the cookie authenticates and
 * the browser's Fetch Metadata (same-origin) is the CSRF defence. The key is kept after a failure
 * so an identical retry (also the one after a refresh) reuses it.
 */
async function mutate<T>(path: string, body: unknown): Promise<T> {
	const fingerprint = JSON.stringify([path, body]);
	const key = pendingKeys.get(fingerprint) ?? newIdempotencyKey();
	if (pendingKeys.size > 100) pendingKeys.clear();
	pendingKeys.set(fingerprint, key);
	const result = await read<T>(path, {
		method: "POST",
		headers: { "Content-Type": "application/json", "Idempotency-Key": key },
		body: JSON.stringify(body),
	});
	pendingKeys.delete(fingerprint);
	return result;
}
export const operationsApi = {
	/** The poll refreshes on a 401 like any call, but reports nothing: its 401 IS the session state. */
	session: async () =>
		parseSession(await read<unknown>(AUTH_ROUTES.me, {}, { reportUnauthorized: false })),
	/**
	 * One direct POST. No /me read first, no refresh: it must work with an expired access token (the
	 * backend answers 204 whatever the cookies), and a 401 here is not a reason to refresh.
	 */
	logout: () =>
		read<void>(
			AUTH_ROUTES.logout,
			{ method: "POST" },
			{ refresh: false, reportUnauthorized: false },
		),
	jobSource: (id: string) =>
		read<JobSource>(`/api/v1/workflows/job-source/${encodeURIComponent(id)}`),
	schemas: () => read<JobSchemas>("/api/v1/workflows/job-schemas"),
	validateJob: (draft: Draft) =>
		mutate<Validation>("/api/v1/workflows/validate-job", toDraftPayload(draft)),
	/** Newest first; `offset` reaches older records (`total` says how many are visible). */
	list: (offset = 0) =>
		read<RecordList>(
			`/api/v1/workflows/requests?limit=${RECORD_PAGE_SIZE}&offset=${Math.max(0, Math.trunc(offset))}`,
		),
	detail: (id: string) =>
		read<WorkflowRequest>(`/api/v1/workflows/requests/${encodeURIComponent(id)}`),
	/** Creates a new record. There is no edit: a corrected request is a new record. */
	save: (draft: Draft) =>
		mutate<WorkflowRequest>("/api/v1/workflows/requests", toDraftPayload(draft)),
	/**
	 * Newest-first audit page below `before`. A backend without `order=desc` would answer oldest
	 * first; that is refused here rather than shown as the latest activity.
	 */
	audit: async (before?: number) => {
		const cursor = before === undefined ? "" : `&before=${Math.trunc(before)}`;
		const page = await read<AuditPage>(
			`/api/v1/workflows/audit?order=desc&limit=${AUDIT_PAGE_SIZE}${cursor}`,
		);
		if (
			page?.order !== "desc" ||
			!Array.isArray(page.items) ||
			!(page.before === null || Number.isSafeInteger(page.before))
		) {
			throw new Error("Newest-first audit paging is not supported by this backend");
		}
		return page;
	},
};
