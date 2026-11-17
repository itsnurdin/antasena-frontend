import { expect, test } from "@playwright/test";

// Read-only Morax declaration pages against a real BFF and the real Morax checkout. No route mocks.
test.beforeEach(async ({ baseURL }) => {
	test.skip(process.env.ANTASENA_LOCAL_STACK_E2E !== "1", "Opt-in local integration suite");
	expect(baseURL && new URL(baseURL).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
});

const PUE = "facility_silver.federated_pue_weekly";

test("table definitions list opens a spec with its contract", async ({ page }) => {
	await page.goto("/tables");
	const table = page.getByRole("table", { name: "Table definitions" });
	await page.getByRole("textbox", { name: "Search definitions" }).fill("federated_pue_weekly");
	await table.getByRole("link", { name: PUE }).click();
	await expect(page.getByRole("heading", { name: PUE })).toBeVisible();
	await expect(page.getByRole("figure", { name: "Specification source" })).toContainText(
		`name: ${PUE}`,
	);
	await page.getByRole("link", { name: "View data contract" }).click();
	await expect(page.getByText(/Declared rules only/)).toBeVisible();
	await expect(page.getByRole("table", { name: "Declared checks" })).toContainText("grain_unique");
});

test("quality and privacy show declarations, never results", async ({ page }) => {
	await page.goto("/quality");
	await expect(page.getByRole("note")).toContainText("not connected to check results");
	await expect(page.getByRole("table", { name: "Declared checks" })).toContainText("sla_freshness");
	await page.goto("/privacy");
	await page.getByRole("button", { name: /^bronze_cleartext/ }).click();
	await expect(page.getByRole("table", { name: "PII declarations" })).toContainText(
		"odoo_pii_reader",
	);
});

test("streams and settings stay disabled in the navigation", async ({ page }) => {
	await page.goto("/home");
	await expect(page.getByRole("link", { name: "Streams" })).toHaveCount(0);
	await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
	await expect(page.getByRole("link", { name: "Data quality" }).first()).toBeVisible();
});
