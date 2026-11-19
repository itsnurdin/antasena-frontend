import { afterEach, expect, it, vi } from "vitest";
import { setUnauthorizedHandler } from "./api";
import { type Draft, newIdempotencyKey, operationsApi } from "./operations-api";

afterEach(() => {
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const draft = {
	kind: "access",
	namespace: "fixture",
	title: "Fixture transport",
	justification: "j",
	spec: {},
	assets: {},
	dataset: "fixture.table",
	scope: "read",
	proposed_change: "",
	intent: "create",
	placement_database: null,
} as Draft;

it("reads the session from /api/v1/me", async () => {
	const calls: string[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			calls.push(url);
			return json({
				person_id: "alice",
				auth_mode: "oidc",
				permissions: ["a"],
				namespaces: ["n"],
			});
		}),
	);
	const s = await operationsApi.session();
	expect(calls).toEqual(["/api/v1/me"]);
	expect(s.person_id).toBe("alice");
	expect(s.workflows_enabled).toBe(false);
});

it("saves a record with one POST: cookies, an Idempotency-Key, no CSRF header, no session read first", async () => {
	const calls: [string, RequestInit][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push([url, init]);
			return json({ id: "fixture-request" }, 201);
		}),
	);
	await operationsApi.save(draft);
	expect(calls).toHaveLength(1);
	const [url, init] = calls[0];
	expect(url).toBe("/api/v1/workflows/requests");
	expect(init.method).toBe("POST");
	expect(init.credentials).toBe("same-origin");
	const headers = init.headers as Record<string, string>;
	expect(headers["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
	expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain("x-csrf-token");
	expect(JSON.stringify(headers)).not.toMatch(/authorization/i);
});

it("sends only the draft keys the backend accepts", async () => {
	let sent: Record<string, unknown> = {};
	vi.stubGlobal(
		"fetch",
		vi.fn(async (_url: string, init: RequestInit) => {
			sent = JSON.parse(String(init.body));
			return json({ id: "x" }, 201);
		}),
	);
	await operationsApi.save({ ...draft, valid_for_days: 7, revision: 2 } as unknown as Draft);
	expect(Object.keys(sent).sort()).toEqual(
		[
			"assets",
			"dataset",
			"intent",
			"justification",
			"kind",
			"namespace",
			"placement_database",
			"proposed_change",
			"scope",
			"spec",
			"title",
		].sort(),
	);
});

it("retains the idempotency key after a failed response and reuses it for the identical retry", async () => {
	const keys: string[] = [];
	let fail = true;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (_url: string, init: RequestInit) => {
			keys.push((init.headers as Record<string, string>)["Idempotency-Key"]);
			if (fail) {
				fail = false;
				return json({ detail: "store unavailable" }, 503);
			}
			return json({ id: "ok" }, 201);
		}),
	);
	await expect(operationsApi.save(draft)).rejects.toThrow("store unavailable");
	await operationsApi.save(draft);
	expect(keys).toHaveLength(2);
	expect(keys[0]).toBe(keys[1]);
});

it("has no edit, no PUT and no state-transition call: workflows are record-only", () => {
	expect(Object.keys(operationsApi).sort()).toEqual(
		[
			"audit",
			"detail",
			"jobSource",
			"list",
			"logout",
			"save",
			"schemas",
			"session",
			"validateJob",
		].sort(),
	);
	expect(operationsApi.save.length).toBeLessThanOrEqual(1);
});

it("logout is ONE direct POST /api/auth/logout: no /me read, no refresh, works with an expired access token", async () => {
	const calls: [string, string | undefined][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push([url, init.method]);
			return url === "/api/auth/logout" ? new Response(null, { status: 204 }) : json({}, 401);
		}),
	);
	await expect(operationsApi.logout()).resolves.toBeUndefined();
	expect(calls).toEqual([["/api/auth/logout", "POST"]]);
});

it("logout does not try to refresh or report a 401 (the session is going away anyway)", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	const calls: string[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			calls.push(url);
			return json({ detail: "no" }, 401);
		}),
	);
	await expect(operationsApi.logout()).rejects.toMatchObject({ status: 401 });
	expect(calls).toEqual(["/api/auth/logout"]);
	expect(handler).not.toHaveBeenCalled();
});

it("a mutation that gets a 401 refreshes once and retries with the SAME idempotency key", async () => {
	const keys: string[] = [];
	const calls: string[] = [];
	let fresh = false;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push(url);
			if (url === "/api/auth/refresh") {
				fresh = true;
				return json({});
			}
			keys.push((init.headers as Record<string, string>)["Idempotency-Key"]);
			return fresh ? json({ id: "ok" }, 201) : json({}, 401);
		}),
	);
	await expect(operationsApi.save(draft)).resolves.toEqual({ id: "ok" });
	expect(calls).toEqual([
		"/api/v1/workflows/requests",
		"/api/auth/refresh",
		"/api/v1/workflows/requests",
	]);
	expect(keys[0]).toBe(keys[1]);
});

it("reports a final 401 of a mutation to the session layer", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json({ detail: "expired" }, 401)),
	);
	await expect(operationsApi.save(draft)).rejects.toMatchObject({ status: 401 });
	expect(handler).toHaveBeenCalledTimes(1);
});

it("does not report the session query's own 401 (that would loop)", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json({ detail: "expired" }, 401)),
	);
	await expect(operationsApi.session()).rejects.toMatchObject({ status: 401 });
	expect(handler).not.toHaveBeenCalled();
});

it("makes an idempotency key without crypto.randomUUID (plain HTTP outside localhost)", () => {
	vi.stubGlobal("crypto", {
		getRandomValues: (a: Uint8Array) => {
			for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 0xff;
			return a;
		},
	});
	expect(newIdempotencyKey()).toMatch(
		/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
	);
});

it("prefers crypto.randomUUID when the browser has it", () => {
	vi.stubGlobal("crypto", {
		randomUUID: () => "11111111-2222-4333-8444-555555555555",
		getRandomValues: () => {
			throw new Error("not needed");
		},
	});
	expect(newIdempotencyKey()).toBe("11111111-2222-4333-8444-555555555555");
});

it("fails closed when the browser has no secure random source at all", () => {
	vi.stubGlobal("crypto", {});
	expect(() => newIdempotencyKey()).toThrow(/random/i);
});

it("pages records by offset and audit events newest first by cursor", async () => {
	const calls: string[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) => {
			calls.push(url);
			return url.includes("/audit")
				? json({ items: [], order: "desc", before: null })
				: json({ items: [], total: 0, execution: "disabled" });
		}),
	);
	await operationsApi.list();
	await operationsApi.list(50);
	await operationsApi.audit();
	await operationsApi.audit(41);
	expect(calls).toEqual([
		"/api/v1/workflows/requests?limit=50&offset=0",
		"/api/v1/workflows/requests?limit=50&offset=50",
		"/api/v1/workflows/audit?order=desc&limit=50",
		"/api/v1/workflows/audit?order=desc&limit=50&before=41",
	]);
});

it("refuses an audit page that is not newest first instead of showing old events as recent", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json({ items: [{ seq: 1 }], next: 1 })),
	);
	await expect(operationsApi.audit()).rejects.toThrow(/Newest-first audit paging/);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => json({ items: [], order: "desc", before: "7" })),
	);
	await expect(operationsApi.audit()).rejects.toThrow(/Newest-first audit paging/);
});
