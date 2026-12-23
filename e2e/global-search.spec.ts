import { expect, test } from "@playwright/test";
import me from "../src/test/contract/me.json";
import lineage from "./fixtures/lineage.json";
import metadata from "./fixtures/metadata.json";
import table from "./fixtures/table.json";
import tables from "./fixtures/tables.json";

// Fixture session and catalog only; jobs, contracts and terms are refused on purpose.
test.beforeEach(async ({ page, baseURL }) => {
	test.skip(!baseURL, "Authorized UI base URL/runner not supplied; no server is started automatically");
	await page.route("**/api/**", async (route) => {
		const path = new URL(route.request().url()).pathname;
		if (route.request().method() !== "GET") return route.fulfill({ status: 405 });
		if (path === "/api/v1/me") return route.fulfill({ json: me });
		if (path === "/api/v1/catalog/inventory")
			return route.fulfill({
				json: { items: tables, coverage: "complete", source: "metadata_service" },
			});
		if (path.endsWith("/lineage")) return route.fulfill({ json: lineage });
		if (path.endsWith("/metadata")) return route.fulfill({ json: metadata });
		if (path.startsWith("/api/v1/catalog/tables/")) return route.fulfill({ json: table });
		return route.fulfill({ status: 403, json: { detail: "Forbidden" } });
	});
});

test("Ctrl+K opens a dataset by keyboard and its tab survives a reload", async ({ page }) => {
	const refused: string[] = [];
	page.on("console", (message) => {
		if (/Refused to/.test(message.text())) refused.push(message.text());
	});
	await page.goto("/settings");
	await expect(page.getByRole("button", { name: /Search datasets, jobs and pages/ })).toBeVisible();
	await page.keyboard.press("Control+k");
	const box = page.getByRole("combobox", { name: "Search everything" });
	await expect(box).toBeFocused();
	await box.fill(table.id);
	await expect(page.getByText(/could not search jobs, data contracts, business terms/)).toBeVisible();
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(new RegExp(`table=${table.id}`));
	await expect(box).toHaveCount(0);
	// The next Tab continues in the page that was opened, not at the top of the sidebar.
	await expect(page.locator("#main-content")).toBeFocused();

	await page.getByRole("tab", { name: "Overview" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	const tab = page.getByRole("tab", { name: "Lineage" });
	await expect(tab).toBeFocused();
	await expect(page).toHaveURL(/tab=lineage/);
	await page.reload();
	await expect(tab).toHaveAttribute("aria-selected", "true");
	expect(refused).toEqual([]);
});

test("Escape closes the search and returns focus to its button", async ({ page }) => {
	await page.goto("/settings");
	const open = page.getByRole("button", { name: /Search datasets, jobs and pages/ });
	await open.click();
	await expect(page.getByRole("dialog", { name: "Search Antasena" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog", { name: "Search Antasena" })).toBeHidden();
	await expect(open).toBeFocused();
});
