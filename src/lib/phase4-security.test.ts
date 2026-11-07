import { cleanup, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import LoginPage from "@/app/login/page";
import { buildSecurityHeaders } from "./security-headers";

it("stages stricter script attributes in report-only before enforcement", () => {
	const headers = buildSecurityHeaders({ apiUrl: "", dev: false });
	const enforced = headers.find((h) => h.key === "Content-Security-Policy")?.value;
	const candidate = headers.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value;
	expect(enforced).toContain("script-src 'self' 'unsafe-inline'");
	expect(candidate).toContain("script-src-attr 'none'");
	expect(candidate).not.toContain("'unsafe-eval'");
});

it("login keeps an internal next path and rejects absolute return URLs", async () => {
	for (const [value, target] of [
		["/jobs", "%2Fjobs"],
		["//evil.example", "%2Fcatalog"],
		["https://evil.example", "%2Fcatalog"],
	]) {
		render(await LoginPage({ searchParams: Promise.resolve({ return: value }) }));
		expect(screen.getByRole("link", { name: /organizational SSO/ }).getAttribute("href")).toBe(
			`/api/auth/google/login?next=${target}`,
		);
		cleanup();
	}
});
