import { afterEach, expect, it, vi } from "vitest";
import { type Draft, operationsApi } from "./operations-api";

afterEach(() => vi.unstubAllGlobals());
it("uses session cookies and CSRF, retaining the idempotency key after a failed response", async () => {
	const requests: RequestInit[] = [];
	let fail = true;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			if (url.endsWith("/auth/session"))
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
	expect(requests[0].credentials).toBe("include");
	expect(requests[0].headers).toMatchObject({ "X-CSRF-Token": "fixture-csrf" });
	expect(requests[0].headers).toEqual(requests[1].headers);
	expect(JSON.stringify(requests[0].headers)).not.toContain("Authorization");
});
