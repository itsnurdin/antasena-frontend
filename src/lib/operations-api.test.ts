import { afterEach, expect, it, vi } from "vitest";
import { setUnauthorizedHandler } from "./api";
import { type Draft, newIdempotencyKey, operationsApi } from "./operations-api";

afterEach(() => {
	vi.unstubAllGlobals();
	setUnauthorizedHandler(null);
});
it("uses session cookies and CSRF, retaining the idempotency key after a failed response", async () => {
	const requests: RequestInit[] = [];
	let fail = true;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			if (url === "/api/v1/me")
				return new Response(
					JSON.stringify({ subject: "fixture-transport", csrf: "fixture-csrf" }),
					{ status: 200 },
				);
			requests.push(init);
			if (fail) {
				fail = false;
				return new Response(JSON.stringify({ detail: "store unavailable" }), {
					status: 503,
				});
			}
			return new Response(JSON.stringify({ id: "fixture-request" }), { status: 201 });
		}),
	);
	const body = { kind: "access", namespace: "fixture", title: "Fixture transport" } as Draft;
	await expect(operationsApi.save(body)).rejects.toThrow("store unavailable");
	await operationsApi.save(body);
	expect(requests).toHaveLength(2);
	expect(requests[0].credentials).toBe("same-origin");
	expect(requests[0].headers).toMatchObject({ "X-CSRF-Token": "fixture-csrf" });
	expect(requests[0].headers).toEqual(requests[1].headers);
	expect(JSON.stringify(requests[0].headers)).not.toContain("Authorization");
});

it("calls the session and logout routes of the auth guide", async () => {
	const calls: [string, string | undefined][] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			calls.push([url, init.method]);
			if (url === "/api/v1/me")
				return new Response(JSON.stringify({ subject: "s", csrf: "c" }), { status: 200 });
			return new Response(null, { status: 204 });
		}),
	);
	await operationsApi.logout();
	expect(calls).toEqual([
		["/api/v1/me", undefined],
		["/api/auth/logout", "POST"],
	]);
});

it("reports a 401 from a mutation, and from the session read inside it, to the session layer", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string) =>
			url === "/api/v1/me"
				? new Response(JSON.stringify({ subject: "s", csrf: "c" }), { status: 200 })
				: new Response(JSON.stringify({ detail: "expired" }), { status: 401 }),
		),
	);
	await expect(operationsApi.save({ kind: "access" } as Draft)).rejects.toMatchObject({
		status: 401,
	});
	expect(handler).toHaveBeenCalledTimes(1);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(JSON.stringify({ detail: "expired" }), { status: 401 })),
	);
	await expect(operationsApi.save({ kind: "access" } as Draft)).rejects.toMatchObject({
		status: 401,
	});
	expect(handler).toHaveBeenCalledTimes(2);
});

it("does not report the session query's own 401 (that would loop)", async () => {
	const handler = vi.fn();
	setUnauthorizedHandler(handler);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(JSON.stringify({ detail: "expired" }), { status: 401 })),
	);
	await expect(operationsApi.session()).rejects.toMatchObject({ status: 401 });
	expect(handler).not.toHaveBeenCalled();
});

it("has no state-transition call: workflows are record-only", () => {
	expect("transition" in operationsApi).toBe(false);
});

it("makes an idempotency key without crypto.randomUUID (plain HTTP outside localhost)", () => {
	vi.stubGlobal("crypto", {
		getRandomValues: (a: Uint8Array) => {
			for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 0xff;
			return a;
		},
	});
	const key = newIdempotencyKey();
	expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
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
