import { afterEach, expect, it, vi } from "vitest";
import {
	API_URL,
	ApiError,
	catalogApi,
	normalizeApiUrl,
	requestCredentials,
	setUnauthorizedHandler,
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
