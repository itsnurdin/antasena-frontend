import { expect, test } from "@playwright/test";

// Read-only Morax declaration pages against a real BFF and the real Morax checkout. No route mocks.
test.beforeEach(async ({ baseURL }) => {
	test.skip(process.env.ANTASENA_LOCAL_STACK_E2E !== "1", "Opt-in local integration suite");
	expect(baseURL && new URL(baseURL).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
});

const PUE = "facility_silver.federated_pue_weekly";

test("table definitions list opens a spec with its contract", async ({ page }) => {
	await page.goto("/tables?view=declared");
	await page.getByRole("button", { name: "Filter", exact: true }).click();
	const table = page.getByRole("table", { name: "Table definitions" });
	await page.getByRole("searchbox", { name: "Search definitions" }).fill("federated_pue_weekly");
	await table.getByRole("link", { name: PUE }).click();
	await expect(page.getByRole("heading", { name: PUE })).toBeVisible();
	await expect(page.getByRole("figure", { name: "Specification source" })).toContainText(
		`name: ${PUE}`,
	);
	await page.getByRole("link", { name: "View data contract" }).click();
	await expect(page.getByRole("main")).toContainText("grain_unique");
});

test("quality and privacy show declarations, never results", async ({ page }) => {
	await page.goto("/quality");
	await expect(page.getByText(/results are not connected yet/)).toBeVisible();
	await page.goto(`/quality?dataset=${PUE}`);
	await expect(page.getByRole("main")).toContainText("sla_freshness");
	await page.goto("/privacy");
	await page.getByRole("button", { name: "Filter", exact: true }).click();
	await page.getByLabel("Filter classification").selectOption("bronze_cleartext");
	await expect(page.getByRole("table", { name: "PII declarations" })).toContainText(
		"odoo_pii_reader",
	);
});

// Morax declares no stream spec, so Streams shows the examples of the design and says so.
test("streams is marked as an example page and settings shows the session", async ({ page }) => {
	await page.goto("/streams");
	await expect(page.getByRole("note")).toContainText("made-up example data");
	await page.goto("/settings");
	await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
	await expect(page.getByRole("main")).toContainText("Session");
});
