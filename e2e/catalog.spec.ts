import { expect, test } from "@playwright/test";
import me from "../src/test/contract/me.json";
import tables from "./fixtures/tables.json";
import table from "./fixtures/table.json";
import lineage from "./fixtures/lineage.json";
import metadata from "./fixtures/metadata.json";
import ontology from "./fixtures/ontology.json";

test.beforeEach(async ({ page, baseURL }) => {
	test.skip(!baseURL, "Authorized UI base URL/runner not supplied; no server is started automatically");
	await page.route("**/api/**", async route => {
		const request = route.request();
		const url = new URL(request.url());
		let json: unknown;
		if (request.method() !== "GET") return route.fulfill({status: 403, json: {detail: "Fixture is GET-only"}});
		if (url.pathname === "/api/v1/me") json = me;
		else if (url.pathname === "/api/v1/catalog/inventory") {
			const q = url.searchParams.get("q")?.toLowerCase();
			const tier = url.searchParams.get("tier");
			const items = tables.filter(
				(t) => (!q || JSON.stringify(t).toLowerCase().includes(q)) && (!tier || t.tier === tier),
			);
			json = { items, coverage: "complete", source: "metadata_service" };
		} else if (url.pathname.endsWith("/lineage")) json = lineage;
		else if (url.pathname.endsWith("/metadata")) json = metadata;
		else if (url.pathname.startsWith("/api/v1/catalog/tables/")) json = table;
		else if (url.pathname === "/api/v1/metadata/ontology") json = ontology;
		else return route.fulfill({status: 404, json: {detail: "Fixture route not configured"}});
		return route.fulfill({json});
	});
});

test("catalog list", async ({ page }) => {
	await page.goto("/catalog");
	await expect(page.getByRole("table", {name: "Catalog tables"})).toBeVisible();
});
test("catalog filter", async ({ page }) => {
	await page.goto("/catalog");
	const filtered = page.waitForResponse(response => new URL(response.url()).searchParams.get("q") === "federated_pue_data");
	await page.getByRole("searchbox", {name: "Search the catalog"}).fill("federated_pue_data");
	await filtered;
	await expect(page.getByRole("table", {name: "Catalog tables"})).toContainText("federated_pue_data");
});
test("table detail URL", async ({ page }) => {
	await page.goto(`/catalog?table=${encodeURIComponent(table.id)}&tab=columns`);
	await expect(page.getByRole("tab", {name: "Columns", exact: true})).toHaveAttribute("aria-selected", "true");
});
test("lineage graph", async ({ page }) => {
	await page.goto(`/catalog?table=${encodeURIComponent(table.id)}&tab=lineage`);
	await expect(page.getByLabel("Lineage graph", {exact: true})).toBeVisible();
});
test("unauthenticated visit offers sign-in without rendering catalog", async ({ page }) => {
	await page.route("**/api/v1/me", route => route.fulfill({status: 401, json: {detail: "Session required"}}));
	await page.goto("/catalog");
	await expect(page.getByRole("heading", {name: "Sign in to Antasena"})).toBeVisible();
	await expect(page.getByRole("table", {name: "Catalog tables"})).toHaveCount(0);
});
