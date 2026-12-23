import { expect, test } from "@playwright/test";
import inventory from "./fixtures/tables.json";
import lineage from "./fixtures/lineage.json";
import table from "./fixtures/table.json";
import me from "../src/test/contract/me.json";

// The policy is sent by next.config.ts. A page that breaks it fails silently for the reader (a
// missing style, a dead script), so the browser's own report is what is checked here.
test.beforeEach(async ({ page, baseURL }) => {
	test.skip(!baseURL, "Authorized UI base URL/runner not supplied; no server is started automatically");
	await page.route("**/api/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/api/v1/me") return route.fulfill({ json: me });
		if (path === "/api/v1/catalog/inventory")
			return route.fulfill({ json: { items: inventory, coverage: "complete", source: "metadata_service" } });
		if (path.endsWith("/lineage")) return route.fulfill({ json: lineage });
		if (path.startsWith("/api/v1/catalog/tables/") && !path.endsWith("/metadata"))
			return route.fulfill({ json: table });
		return route.fulfill({ status: 404, json: { detail: "Fixture route not configured" } });
	});
});

const ID = encodeURIComponent(table.id);
for (const path of [
	"/home",
	"/catalog",
	`/catalog?table=${ID}&tab=lineage`,
	"/ontology",
	"/jobs",
	"/quality",
	"/settings",
	"/login",
]) {
	test(`${path} stays within the content security policy`, async ({ page }) => {
		const refused: string[] = [];
		page.on("console", (message) => {
			if (/Refused to|Content Security Policy/i.test(message.text())) refused.push(message.text());
		});
		const response = await page.goto(path);
		expect(response?.headers()["content-security-policy"]).toContain("default-src");
		await expect(page.getByRole("heading").first()).toBeVisible();
		if (path.includes("lineage"))
			await expect(page.getByLabel("Lineage graph", { exact: true })).toBeVisible();
		expect(refused).toEqual([]);
	});
}
