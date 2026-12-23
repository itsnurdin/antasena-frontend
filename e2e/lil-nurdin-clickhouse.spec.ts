import { expect, test } from "@playwright/test";

// Explicit fixture server: actual BFF/session/ClickHouse, isolated identity and model transport.
for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
	test(`selected ClickHouse context with fixture identity/model at ${viewport.width}px`, async ({ page, baseURL }, info) => {
		test.skip(
			process.env.ANTASENA_LIL_NURDIN_FIXTURE_E2E !== "1" || baseURL !== "http://localhost:3002",
			"Requires the explicit loopback fixture demo; never run against a shared service",
		);
		test.setTimeout(120_000);
		await page.setViewportSize(viewport);
		await page.goto("http://localhost:18001/__fixture__/signin");
		await expect(page).toHaveURL(/localhost:3002\/catalog/);
		// Narrow windows start with the pet hidden; the top bar brings it back.
		if (viewport.width < 640) await page.getByRole("button", { name: "Show Lil Nurdin" }).click();
		const pet = page.getByRole("button", { name: /^Ask Lil Nurdin\./ });
		await pet.click();
		await page.getByRole("button", { name: "AI chat", exact: true }).click();
		await page.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }).check();
		const dataset = "example_gold.summary_widget__daily";
		const selector = page.getByLabel("ClickHouse dataset");
		await expect(selector.getByRole("option", { name: dataset, exact: true })).toHaveCount(1);
		await selector.selectOption(dataset);
		await page.getByLabel("Ask Lil Nurdin", { exact: true }).fill("What columns and estimated size does this table have?");
		await page.getByRole("button", { name: "Send question" }).click();
		const conversation = page.getByRole("log", { name: "Conversation" });
		await expect(conversation).toContainText("[Fixture model]");
		await expect(conversation).toContainText("Live local ClickHouse reports");
		await expect(conversation).toContainText("estimated rows");
		await expect(conversation.getByRole("link", { name: dataset })).toHaveAttribute(
			"href", `/catalog?table=${encodeURIComponent(dataset)}`,
		);
		await expect(conversation.locator("time")).toHaveAttribute("datetime", /T.*\+00:00$/);
		await page.screenshot({ path: info.outputPath("clickhouse-context.png") });
		await selector.selectOption({ index: 1 });
		await expect(conversation).toBeEmpty();
		await page.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }).uncheck();
		await expect(conversation).toBeEmpty();
		await expect(selector).toHaveCount(0);
		await page.getByRole("button", { name: "Close Lil Nurdin chat" }).click();
		await pet.click();
		await page.getByRole("button", { name: "AI chat", exact: true }).click();
		await expect(page.getByRole("log", { name: "Conversation" })).toBeEmpty();
		const storage = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
		expect(storage).not.toContain(dataset);
		expect(storage).not.toContain("What columns");
	});
}
