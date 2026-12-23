import { expect, test } from "@playwright/test";

// Real Compose services and the real Morax checkout. No browser route mocks.
test.beforeEach(async ({ baseURL }) => {
	test.skip(process.env.ANTASENA_LOCAL_STACK_E2E !== "1", "Opt-in local integration suite");
	expect(baseURL && new URL(baseURL).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
});

test("pet uses directional looks and expression sprites while honoring motion controls", async ({ page }, info) => {
	await page.goto("/home");
	const pet = page.getByRole("button", { name: /^Ask Lil Nurdin\./ });
	await expect(pet).toBeVisible();
	const box = await pet.boundingBox();
	if (!box) throw new Error("Pet is not positioned");
	const sprite = pet.getByTestId("pet-sprite");
	await page.mouse.move(box.x + box.width / 2, box.y - 70);
	await expect(sprite).toHaveAttribute("data-frame", "look:0");
	await page.mouse.move(box.x - 70, box.y + box.height / 2);
	await expect(sprite).toHaveAttribute("data-frame", "look:12");
	await pet.click();
	const dialog = page.getByRole("dialog", { name: "Lil Nurdin" });
	await dialog.getByText("Explain catalog fields", { exact: true }).click();
	await expect(dialog.getByTestId("pet-sprite")).toHaveAttribute("data-frame", /^curious:/);
	await page.screenshot({ path: info.outputPath("curious-local-help.png") });
	await dialog.getByRole("button", { name: "Pause all Lil Nurdin animations" }).click();
	await dialog.getByRole("button", { name: "Close Lil Nurdin chat" }).click();
	await page.mouse.move(box.x - 80, box.y + box.height / 2);
	await expect(sprite).toHaveAttribute("data-frame", "idle:0");
	await pet.click();
	await dialog.getByRole("button", { name: "Resume all Lil Nurdin animations" }).click();
	await dialog.getByRole("button", { name: "Close Lil Nurdin chat" }).click();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.mouse.move(box.x + box.width / 2, box.y - 80);
	await expect(sprite).toHaveAttribute("data-frame", "idle:0");
});

for (const width of [1280, 390]) {
	test(`Lil Nurdin offers local page help without assistant requests at ${width}px`, async ({ page }, info) => {
		test.setTimeout(120_000);
		await page.setViewportSize({ width, height: 900 });
		const assistantRequests: string[] = [];
		page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/v1/assistant")) assistantRequests.push(request.url()); });
		const table = "example_gold.summary_widget__daily";
		await page.goto(`/catalog?table=${table}`);
		// Narrow windows start with the pet hidden; the top bar brings it back.
		if (width < 640) await page.getByRole("button", { name: "Show Lil Nurdin" }).click();
		await page.getByRole("button", { name: /^Ask Lil Nurdin\./ }).click();
		const dialog = page.getByRole("dialog", { name: "Lil Nurdin" });
		await expect(dialog).toContainText("Built-in local help");
		await expect(dialog).toContainText(`Selected dataset: ${table}`);
		await dialog.getByText("Explain catalog fields", { exact: true }).click();
		await expect(dialog.getByText(/Drift compares declared/)).toBeVisible();
		await dialog.getByRole("link", { name: "Inspect these columns" }).click();
		await expect(page).toHaveURL(/tab=columns/);
		await expect(page.getByRole("tab", { name: "Columns", exact: true })).toHaveAttribute("aria-selected", "true", { timeout: 60_000 });
		await page.screenshot({ path: info.outputPath(`local-help-${width}.png`) });
		await dialog.getByRole("link", { name: "Runs", exact: true }).click();
		await expect(page).toHaveURL(/\/runs$/);
		await expect(dialog.getByRole("region", { name: "Help for this page" })).toContainText("Some history windows");
		await expect(dialog.getByRole("link", { name: "Inspect these columns" })).toHaveCount(0);
		expect(assistantRequests).toEqual([]);
		await dialog.getByRole("button", { name: "AI chat", exact: true }).click();
		await expect(dialog).toContainText("An active organizational session is required.");
		await expect(dialog.getByRole("button", { name: "Send question", exact: true })).toBeDisabled();
		await dialog.getByRole("button", { name: "Local help", exact: true }).click();
		await expect(dialog).toContainText("Built-in local help");
		await dialog.press("Escape");
		await expect(dialog).toHaveCount(0);
	});
}

test("workspace Runs reads real Airflow history without execution controls", async ({ page }) => {
	test.setTimeout(120_000);
	await page.goto("/runs");
	await expect(page.getByRole("heading", { name: "Runs", exact: true })).toBeVisible();
	await expect(page.getByRole("table", { name: "Workspace runs" })).toBeVisible({ timeout: 60_000 });
	await expect(page.getByRole("link", { name: "example_gold.summary_widget__daily", exact: true }).first()).toHaveAttribute("href", "/jobs/example_gold.summary_widget__daily");
	await expect(page.getByRole("main").getByRole("button", { name: /trigger|execute|approve/i })).toHaveCount(0);
});

test("workspace pages use real inventory and explain local boundaries", async ({ page }) => {
	test.setTimeout(120_000);
	await page.goto("/home");
	await expect(page.getByRole("heading", { name: "Welcome to Antasena" })).toBeVisible();
	await expect(page.getByText("Datasets", { exact: true })).toBeVisible({ timeout: 60_000 });
	await expect(page.getByText("Job definitions", { exact: true })).toBeVisible({ timeout: 60_000 });
	await page.getByRole("checkbox", { name: "Include example definitions" }).check();
	const catalog = await page.request.get("/api/v1/catalog/tables?include_example=true");
	const jobs = await page.request.get("/api/v1/jobs?include_example=true");
	expect(catalog.ok()).toBeTruthy();
	expect(jobs.ok()).toBeTruthy();
	await expect(page.getByRole("region", { name: "Catalog summary" }).locator("dd").first()).toHaveText(String((await catalog.json()).length), { timeout: 60_000 });
	await expect(page.getByRole("region", { name: "Job summary" }).locator("dd").first()).toHaveText(String((await jobs.json()).length), { timeout: 60_000 });
	await page.goto("/guidelines");
	await expect(page.getByRole("heading", { name: "Requests are records" })).toBeVisible();
});

for (const width of [1280, 390]) {
	test(`real catalog, columns and lineage at ${width}px`, async ({ page }, info) => {
		test.setTimeout(120_000);
		await page.setViewportSize({ width, height: 900 });
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		// Example datasets are off by default.
		await page.goto("/catalog?examples=true");
		const table = page.getByRole("table", { name: "Catalog tables" });
		await expect(table).toBeVisible({ timeout: 60_000 });
		const dataset = "example_gold.summary_widget__daily";
		await page.getByRole("searchbox", { name: "Search the catalog" }).fill(dataset);
		await expect(table.getByRole("button", { name: dataset, exact: true })).toBeVisible();
		await table.getByRole("button", { name: dataset, exact: true }).click();
		await expect(page.getByRole("heading", { name: dataset, exact: true })).toBeVisible({ timeout: 60_000 });
		await expect(page.getByText(/^Development preview · local Morax compilation/)).toBeVisible();
		await page.getByRole("tab", { name: "Columns", exact: true }).click();
		await expect(page.getByRole("tabpanel")).toContainText("widget_id");
		await page.getByRole("tab", { name: "Lineage", exact: true }).click();
		await expect(page.getByLabel("Lineage graph", { exact: true })).toBeVisible();
		await page.screenshot({ path: info.outputPath(`catalog-${width}.png`), fullPage: true });
		expect(errors).toEqual([]);
	});
}

test("real job definitions and existing Airflow execution history", async ({ page }) => {
	test.setTimeout(120_000);
	await page.goto("/jobs/example_gold.summary_widget__daily");
	await expect(page.getByRole("heading", { name: "example_gold.summary_widget__daily" })).toBeVisible({ timeout: 60_000 });
	await expect(page.getByRole("heading", { name: "Execution history" })).toBeVisible();
	await expect(page.getByRole("cell", { name: /^success$/i }).first()).toBeVisible({ timeout: 60_000 });
});

test("local preview serves metadata and explains unavailable workflows and AI", async ({ page }) => {
	for (const route of ["/ontology", "/glossary", "/products"]) {
		await page.goto(route);
		await expect(page.getByText(/^Development preview · local Morax compilation/)).toBeVisible();
		await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
		await expect(page.getByRole("main")).not.toContainText("Could not reach");
	}
	await page.goto("/jobs/new");
	await expect(page.getByText("Workflow records are disabled by the operator.")).toBeVisible();
	await expect(page.getByRole("button", { name: "Save record", exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: /^Ask Lil Nurdin\./ }).click();
	await page.getByRole("button", { name: "AI chat", exact: true }).click();
	await expect(page.getByRole("dialog", { name: "Lil Nurdin" })).toContainText("An active organizational session is required.");
	await expect(page.getByRole("button", { name: "Send question", exact: true })).toBeDisabled();
});
