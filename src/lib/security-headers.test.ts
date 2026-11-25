import { expect, it } from "vitest";
import nextConfig from "../../next.config";
import { buildCsp, buildSecurityHeaders } from "./security-headers";

function directives(csp: string): Record<string, string[]> {
	const out: Record<string, string[]> = {};
	for (const part of csp.split(";")) {
		const [name, ...values] = part.trim().split(/\s+/);
		if (name) out[name] = values;
	}
	return out;
}
const asMap = (headers: { key: string; value: string }[]) =>
	Object.fromEntries(headers.map((h) => [h.key, h.value]));

it("sends app-level security headers plus the staged report-only policy (decision D-OPEN-16)", () => {
	const h = asMap(buildSecurityHeaders({ apiUrl: "", dev: false }));
	expect(Object.keys(h).sort()).toEqual([
		"Content-Security-Policy",
		"Content-Security-Policy-Report-Only",
		"Permissions-Policy",
		"Referrer-Policy",
		"X-Content-Type-Options",
		"X-Frame-Options",
	]);
	expect(h["X-Content-Type-Options"]).toBe("nosniff");
	expect(h["X-Frame-Options"]).toBe("DENY");
	expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
	expect(h["Permissions-Policy"]).toContain("camera=()");
	expect(h["Permissions-Policy"]).toContain("geolocation=()");
});

it("does not set HSTS: the Ingress owns it", () => {
	const keys = buildSecurityHeaders({ apiUrl: "", dev: false }).map((h) => h.key.toLowerCase());
	expect(keys).not.toContain("strict-transport-security");
});

it("builds a same-origin only policy for the release build", () => {
	const csp = buildCsp({ apiUrl: "", dev: false });
	const d = directives(csp);
	expect(d["default-src"]).toEqual(["'self'"]);
	expect(d["connect-src"]).toEqual(["'self'"]);
	expect(d["object-src"]).toEqual(["'none'"]);
	expect(d["frame-ancestors"]).toEqual(["'none'"]);
	expect(d["base-uri"]).toEqual(["'self'"]);
	expect(d["form-action"]).toEqual(["'self'"]);
	expect(d["script-src"]).not.toContain("'unsafe-eval'");
	expect(d["script-src"]).not.toContain("*");
	expect(csp).not.toMatch(/https?:/);
	expect(csp).not.toMatch(/\*/);
});

it("allows the configured absolute API origin only, and eval only in development", () => {
	const prod = directives(buildCsp({ apiUrl: "http://localhost:18000/", dev: false }));
	expect(prod["connect-src"]).toEqual(["'self'", "http://localhost:18000"]);
	expect(prod["script-src"]).not.toContain("'unsafe-eval'");
	const dev = directives(buildCsp({ apiUrl: "", dev: true }));
	expect(dev["script-src"]).toContain("'unsafe-eval'");
});

it("ignores an API value that is not an http(s) origin instead of widening the policy", () => {
	const d = directives(buildCsp({ apiUrl: "javascript:alert(1)", dev: false }));
	expect(d["connect-src"]).toEqual(["'self'"]);
});

it("applies the headers to every route through next.config", async () => {
	expect(typeof nextConfig.headers).toBe("function");
	const rules = (await nextConfig.headers?.()) ?? [];
	expect(rules).toHaveLength(1);
	expect(rules[0].source).toBe("/:path*");
	expect(asMap(rules[0].headers)).toHaveProperty("Content-Security-Policy");
});

it("keeps the unused image optimizer off: it would write to the read-only root", () => {
	expect(nextConfig.images?.unoptimized).toBe(true);
	expect(nextConfig.images?.maximumDiskCacheSize).toBe(0);
});
