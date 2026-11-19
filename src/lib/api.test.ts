import { afterEach, expect, it, vi } from "vitest";
import {
	API_URL,
	ApiError,
	apiRequest,
	catalogApi,
	normalizeApiUrl,
	requestCredentials,
	setUnauthorizedHandler,
	specsApi,
} from "./api";

afterEach(() => {
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
});

it("defaults to the same origin when NEXT_PUBLIC_API_URL is not set", () => {
	expect(normalizeApiUrl(undefined)).toBe("");
	expect(API_URL).toBe("");
});

it("normalizes the configured API base", () => {
	expect(normalizeApiUrl("")).toBe("");
	expect(normalizeApiUrl("   ")).toBe("");
	expect(normalizeApiUrl("/")).toBe("");
	expect(normalizeApiUrl("http://localhost:18000/")).toBe("http://localhost:18000");
	expect(normalizeApiUrl("https://api.example.test///")).toBe("https://api.example.test");
});

it("sends cookies to the same origin only, unless an absolute API origin is configured", () => {
	expect(requestCredentials("")).toBe("same-origin");
	expect(requestCredentials("http://localhost:18000")).toBe("include");
});

it("tells the session layer about a 401 from any API call, and only a 401", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(JSON.stringify({ detail: "expired" }), { status: 401 })),
	);
	await expect(catalogApi.table("a.b")).rejects.toMatchObject({ status: 401 });
	expect(handler).toHaveBeenCalledTimes(1);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(JSON.stringify({ detail: "down" }), { status: 503 })),
	);
	await expect(catalogApi.table("a.b")).rejects.toBeInstanceOf(ApiError);
	expect(handler).toHaveBeenCalledTimes(1);
});

it("uses a relative URL and same-origin credentials for a default build", async () => {
	const calls: [string, RequestInit][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push([url, init]);
			return new Response("[]", { status: 200 });
		}),
	);
	await catalogApi.list({});
	expect(calls[0][0]).toBe("/api/v1/catalog/tables");
	expect(calls[0][1].credentials).toBe("same-origin");
});

type Route = (url: string, init: RequestInit) => Response | Promise<Response>;
function stubRoutes(routes: Record<string, Route>) {
	const calls: [string, string][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit = {}) => {
			calls.push([init.method ?? "GET", url]);
			const route = routes[url];
			if (!route) throw new Error(`unexpected request ${url}`);
			return route(url, init);
		}),
	);
	return calls;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

it("on a 401 it refreshes ONCE, then retries the call once and returns its answer", async () => {
	let fresh = false;
	const calls = stubRoutes({
		"/api/v1/catalog/tables/a.b": () => (fresh ? json({ id: "a.b" }) : json({}, 401)),
		"/api/auth/refresh": () => {
			fresh = true;
			return json({ expires_in: 900 });
		},
	});
	await expect(catalogApi.table("a.b")).resolves.toEqual({ id: "a.b" });
	expect(calls).toEqual([
		["GET", "/api/v1/catalog/tables/a.b"],
		["POST", "/api/auth/refresh"],
		["GET", "/api/v1/catalog/tables/a.b"],
	]);
});

it("concurrent 401s share ONE refresh (single flight), and each call is retried once", async () => {
	let fresh = false;
	let release: () => void = () => {};
	const gate = new Promise<void>((r) => {
		release = r;
	});
	const calls = stubRoutes({
		"/api/v1/catalog/tables/a": () => (fresh ? json({ id: "a" }) : json({}, 401)),
		"/api/v1/catalog/tables/b": () => (fresh ? json({ id: "b" }) : json({}, 401)),
		"/api/v1/catalog/tables/c": () => (fresh ? json({ id: "c" }) : json({}, 401)),
		"/api/auth/refresh": async () => {
			await gate;
			fresh = true;
			return json({ expires_in: 900 });
		},
	});
	const all = Promise.all([catalogApi.table("a"), catalogApi.table("b"), catalogApi.table("c")]);
	await vi.waitFor(() => expect(calls.filter(([, u]) => u.endsWith("/refresh"))).toHaveLength(1));
	release();
	await expect(all).resolves.toEqual([{ id: "a" }, { id: "b" }, { id: "c" }]);
	expect(calls.filter(([, u]) => u === "/api/auth/refresh")).toHaveLength(1);
	expect(calls).toHaveLength(7);
});

it("a later 401 starts a new refresh once the first one is finished", async () => {
	let fresh = false;
	const calls = stubRoutes({
		"/api/v1/catalog/tables/a": () => (fresh ? json({ id: "a" }) : json({}, 401)),
		"/api/auth/refresh": () => {
			fresh = true;
			return json({});
		},
	});
	await catalogApi.table("a");
	fresh = false;
	await catalogApi.table("a");
	expect(calls.filter(([, u]) => u === "/api/auth/refresh")).toHaveLength(2);
});

it("when the refresh fails the call is retried once, then the 401 is reported to the session layer", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	const calls = stubRoutes({
		"/api/v1/catalog/tables/a": () => json({ detail: "expired" }, 401),
		"/api/auth/refresh": () => json({ detail: "gone" }, 401),
	});
	await expect(catalogApi.table("a")).rejects.toMatchObject({ status: 401 });
	expect(calls).toHaveLength(3);
	expect(handler).toHaveBeenCalledTimes(1);
});

it("keeps working when another tab won the refresh (our refresh answers 401, the retry is fine)", async () => {
	let retried = false;
	const calls = stubRoutes({
		"/api/v1/catalog/tables/a": () => {
			if (calls.filter(([, u]) => u.endsWith("/a")).length === 1) return json({}, 401);
			retried = true;
			return json({ id: "a" });
		},
		"/api/auth/refresh": () => json({}, 401),
	});
	await expect(catalogApi.table("a")).resolves.toEqual({ id: "a" });
	expect(retried).toBe(true);
});

it("a network error during the refresh counts as a failed refresh, not a crash", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	stubRoutes({
		"/api/v1/catalog/tables/a": () => json({}, 401),
		"/api/auth/refresh": () => {
			throw new TypeError("Failed to fetch");
		},
	});
	await expect(catalogApi.table("a")).rejects.toMatchObject({ status: 401 });
	expect(handler).toHaveBeenCalledTimes(1);
});

it("never refreshes for 503 or 403, and never refreshes the refresh itself", async () => {
	const calls = stubRoutes({
		"/api/x503": () => json({}, 503),
		"/api/x403": () => json({}, 403),
		"/api/auth/refresh": () => json({}, 401),
	});
	await expect(apiRequest("/api/x503")).rejects.toMatchObject({ status: 503 });
	await expect(apiRequest("/api/x403")).rejects.toMatchObject({ status: 403 });
	expect(calls.some(([, u]) => u.endsWith("/refresh"))).toBe(false);
	await expect(apiRequest("/api/auth/refresh", {}, { refresh: false })).rejects.toMatchObject({
		status: 401,
	});
	expect(calls.filter(([, u]) => u.endsWith("/refresh"))).toHaveLength(1);
});

it("the session poll refreshes too, but does not report its own 401", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	const calls = stubRoutes({
		"/api/v1/me": () => json({}, 401),
		"/api/auth/refresh": () => json({}, 401),
	});
	await expect(apiRequest("/api/v1/me", {}, { reportUnauthorized: false })).rejects.toMatchObject(
		{ status: 401 },
	);
	expect(calls.filter(([, u]) => u.endsWith("/refresh"))).toHaveLength(1);
	expect(handler).not.toHaveBeenCalled();
});

it("sends the refresh as a same-origin POST without a body or a token", async () => {
	const seen: RequestInit[] = [];
	let fresh = false;
	stubRoutes({
		"/api/v1/catalog/tables/a": () => (fresh ? json({ id: "a" }) : json({}, 401)),
		"/api/auth/refresh": (_url, init) => {
			seen.push(init);
			fresh = true;
			return json({});
		},
	});
	await catalogApi.table("a");
	expect(seen[0].method).toBe("POST");
	expect(seen[0].credentials).toBe("same-origin");
	expect(seen[0].body).toBeUndefined();
	expect(JSON.stringify(seen[0].headers ?? {})).not.toMatch(/authorization|bearer/i);
});

it("formats a 422 array detail as readable `field: message` lines, not raw JSON", async () => {
	stubRoutes({
		"/api/v1/workflows/requests": () =>
			json(
				{
					detail: [
						{ loc: ["body", "title"], msg: "Field required", type: "missing" },
						{ loc: ["body", "spec", "name"], msg: "Invalid name", type: "value_error" },
						{ loc: [], msg: "Something general" },
					],
				},
				422,
			),
	});
	const error = await apiRequest("/api/v1/workflows/requests").catch((e: unknown) => e);
	expect(error).toBeInstanceOf(ApiError);
	expect((error as ApiError).message).toBe(
		"title: Field required\nspec.name: Invalid name\nSomething general",
	);
});

it("keeps a string detail as is and falls back to the status text for an unreadable body", async () => {
	stubRoutes({
		"/api/a": () => json({ detail: "plain" }, 409),
		"/api/b": () => new Response("<html>", { status: 502, statusText: "Bad Gateway" }),
	});
	await expect(apiRequest("/api/a")).rejects.toThrow("plain");
	await expect(apiRequest("/api/b")).rejects.toThrow("Bad Gateway");
});

it("keeps an actionable error for an empty response without status text", async () => {
	stubRoutes({ "/api/unavailable": () => new Response(null, { status: 503 }) });
	await expect(apiRequest("/api/unavailable")).rejects.toMatchObject({
		status: 503,
		message: "Request failed (HTTP 503)",
	});
});

it("reads Morax declarations with GET only and encodes dotted ids", async () => {
	const calls: [string, RequestInit][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push([url, init]);
			return new Response("{}", { status: 200 });
		}),
	);
	await specsApi.definitions({ includeExample: false, kind: "view" });
	await specsApi.definition("a.b");
	await specsApi.contracts();
	await specsApi.contract("a.b");
	await specsApi.quality();
	await specsApi.privacy();
	expect(calls.map(([url]) => url)).toEqual([
		"/api/v1/definitions/tables?kind=view&include_example=false",
		"/api/v1/definitions/tables/a.b",
		"/api/v1/governance/contracts",
		"/api/v1/governance/contracts/a.b",
		"/api/v1/governance/quality",
		"/api/v1/governance/privacy",
	]);
	expect(calls.every(([, init]) => (init.method ?? "GET") === "GET")).toBe(true);
});

it("uses the inventory route with search filters and rejects unknown coverage", async () => {
	const url = "/api/v1/catalog/inventory?q=pue&include_example=false";
	const partial = { coverage: "partial", source: "metadata_service", items: [] };
	const calls = stubRoutes({ [url]: () => json(partial) });
	await expect(catalogApi.inventory({ q: "pue", includeExample: false })).resolves.toEqual(
		partial,
	);
	expect(calls).toEqual([["GET", url]]);
	stubRoutes({ [url]: () => json([]) });
	await expect(catalogApi.inventory({ q: "pue", includeExample: false })).rejects.toThrow(
		"Catalog source or coverage is unknown",
	);
});
