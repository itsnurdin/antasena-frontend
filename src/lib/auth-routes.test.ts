import { expect, it } from "vitest";
import { AUTH_ROUTES, loginUrl, safeReturnPath } from "./auth-routes";

it("uses exactly the route names of the deployment guide phase-P-07", () => {
	expect(AUTH_ROUTES).toEqual({
		login: "/api/auth/google/login",
		callback: "/api/auth/google/callback",
		refresh: "/api/auth/refresh",
		logout: "/api/auth/logout",
		me: "/api/v1/me",
	});
});

it("accepts only an internal absolute path as a return path", () => {
	expect(safeReturnPath("/jobs/new#draft")).toBe("/jobs/new#draft");
	expect(safeReturnPath("/catalog?table=a.b&tab=columns")).toBe("/catalog?table=a.b&tab=columns");
	for (const bad of [
		"",
		undefined,
		null,
		"jobs",
		"//evil.example/x",
		"/\\evil.example",
		"https://evil.example",
		"javascript:alert(1)",
		"/ok\nLocation: x",
		"/api/auth/logout",
		"/api/v1/me",
		"/api/",
		"/api",
		"/api#anchor",
		"/jobs/../api#frag",
		"/%2e/api/auth/logout",
		"/%61pi/v1/me",
		"/%2fexternal.example",
		"/%5cexternal.example",
		"/api?next=/jobs",
		`/${"a".repeat(512)}`,
	]) {
		expect(safeReturnPath(bad)).toBe("/catalog");
	}
});

it("allows a return path of exactly 512 characters (the backend cap) and not one more", () => {
	const ok = `/${"a".repeat(511)}`;
	expect(ok).toHaveLength(512);
	expect(safeReturnPath(ok)).toBe(ok);
	expect(safeReturnPath(`${ok}a`)).toBe("/catalog");
});

it("builds the login URL with an encoded internal return path", () => {
	expect(loginUrl("", "/jobs/new")).toBe("/api/auth/google/login?next=%2Fjobs%2Fnew");
	expect(loginUrl("http://localhost:18000", "//evil.example")).toBe(
		"http://localhost:18000/api/auth/google/login?next=%2Fcatalog",
	);
});
