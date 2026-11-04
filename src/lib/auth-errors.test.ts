import { expect, it } from "vitest";
import { AUTH_ERROR_CODES, describeAuthError, firstParam } from "./auth-errors";

it("knows exactly the codes of the backend (docs/IDENTITY.md, commit 8174524)", () => {
	expect([...AUTH_ERROR_CODES].sort()).toEqual(
		["cancelled", "invalid", "not_permitted", "rate_limited", "state", "unavailable"].sort(),
	);
});

it("has a distinct human message for every code, and no raw code in the text", () => {
	const messages = new Set<string>();
	for (const code of AUTH_ERROR_CODES) {
		const d = describeAuthError(code);
		expect(d).not.toBeNull();
		expect(d?.title.length).toBeGreaterThan(5);
		expect(d?.message.length).toBeGreaterThan(20);
		expect(`${d?.title} ${d?.message}`).not.toContain(code);
		messages.add(d?.message ?? "");
	}
	expect(messages.size).toBe(AUTH_ERROR_CODES.length);
});

it("gives the Retry-After hint for rate_limited only", () => {
	expect(describeAuthError("rate_limited")?.hint).toMatch(/minute/i);
	for (const code of AUTH_ERROR_CODES.filter((c) => c !== "rate_limited"))
		expect(describeAuthError(code)?.hint).toBeUndefined();
});

it("explains what to do per code", () => {
	expect(describeAuthError("not_permitted")?.message).toMatch(/not permitted|not allowed/i);
	expect(describeAuthError("cancelled")?.message).toMatch(/cancel/i);
	expect(describeAuthError("state")?.message).toMatch(/expired|cookies|another tab/i);
	expect(describeAuthError("unavailable")?.message).toMatch(/could not be reached/i);
});

it("returns null when there is no code, and a generic message for an unknown code (never echoed)", () => {
	expect(describeAuthError(undefined)).toBeNull();
	expect(describeAuthError(null)).toBeNull();
	const d = describeAuthError("<script>alert(1)</script>");
	expect(d).not.toBeNull();
	expect(JSON.stringify(d)).not.toContain("script");
	expect(d?.message.length).toBeGreaterThan(20);
});

it("reads the first value of a query parameter", () => {
	expect(firstParam("a")).toBe("a");
	expect(firstParam(["a", "b"])).toBe("a");
	expect(firstParam([])).toBeUndefined();
	expect(firstParam(undefined)).toBeUndefined();
});

it("treats names inherited from Object.prototype as unknown codes (generic message)", () => {
	const generic = describeAuthError("definitely-unknown");
	for (const code of ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"]) {
		expect(describeAuthError(code)).toEqual(generic);
	}
});
