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
	await page.getByRole("searchbox", { name: "Search definitions" }).fill("federated_pue_weekly");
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

// Streams stay disabled (Morax declares no stream spec). Settings is the read-only
// Profile & session page, so it is an enabled link (nav-config.ts, governance-views.test.tsx).
test("streams stay disabled and settings opens the profile page", async ({ page }) => {
	await page.goto("/home");
	await page.getByText(/^Not built yet \(/).click();
	for (const name of ["Streams", "Create stream"]) {
		await expect(page.getByRole("link", { name })).toHaveCount(0);
		await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
	}
	await expect(page.getByRole("link", { name: "Data quality" }).first()).toBeVisible();
	await page.getByRole("link", { name: "Settings" }).first().click();
	await expect(page).toHaveURL(/\/settings$/);
	await expect(page.getByRole("heading", { level: 1, name: "Profile & session" })).toBeVisible();
});
