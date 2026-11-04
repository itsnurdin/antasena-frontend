import { API_URL, ApiError } from "./api";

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

async function read<T>(path: string, init: RequestInit = {}): Promise<T> {
	const response = await fetch(`${API_URL}${path}`, {
		...init,
		credentials: "include",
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
		throw new ApiError(response.status, detail);
	}
	return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}
const pendingKeys = new Map<string, string>();

async function mutate<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
	const session = await operationsApi.session();
	const fingerprint = JSON.stringify([session.subject, path, method, body]);
	const key = pendingKeys.get(fingerprint) ?? crypto.randomUUID();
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
export interface GitPlan {
	request_id: string;
	head_branch: string;
	base_branch: string | null;
	repository: string | null;
	diff: string;
	body_hash: string;
	files: { path: string; content: string; sha256: string }[];
	proposed_file_deletions: string[];
	requirements: string[];
	live_creation_enabled: false;
}
export interface GitReview {
	status?: string;
	plan?: GitPlan;
	provider?: {
		status: string;
		message: string;
		base_sha?: string;
		base_protected?: boolean;
		review?: {
			url: string;
			number: number;
			state: string;
			draft: boolean;
			merged: boolean;
		} | null;
	};
	live_creation_enabled: false;
}
export interface Notification {
	id: number;
	request_id: string;
	title: string;
	action: string;
	status: string;
	read: boolean;
	at: number;
}
export const operationsApi = {
	prepareGit: (id: string) =>
		mutate<GitPlan>(`/api/v1/workflows/requests/${encodeURIComponent(id)}/git-prepare`),
	gitReview: (id: string) =>
		read<GitReview>(`/api/v1/workflows/requests/${encodeURIComponent(id)}/git-review`),
	notifications: () =>
		read<{ items: Notification[]; has_more: boolean; next: number }>(
			"/api/v1/workflows/notifications",
		),
	readNotification: (id: number) => mutate<void>(`/api/v1/workflows/notifications/${id}/read`),
	session: () => read<Session>("/auth/session"),
	logout: () => mutate<void>("/auth/logout"),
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
	transition: (item: WorkflowRequest, action: "submit" | "approve" | "reject", reason: string) =>
		mutate<WorkflowRequest>(
			`/api/v1/workflows/requests/${encodeURIComponent(item.id)}/${action}`,
			{ revision: item.revision, reason },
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
