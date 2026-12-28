import { expect, test } from "@playwright/test";
import me from "../src/test/contract/me.json";

// Fixture session only; every other API call is refused. No assistant request is made.
test.beforeEach(async ({ page, baseURL }) => {
	test.skip(
		!baseURL,
		"Authorized UI base URL/runner not supplied; no server is started automatically",
	);
	await page.route("**/api/**", async (route) => {
		const url = new URL(route.request().url());
		if (route.request().method() === "GET" && url.pathname === "/api/v1/me")
			return route.fulfill({ json: me });
		return route.fulfill({ status: 404, json: { detail: "Fixture route not configured" } });
	});
});

for (const width of [1280, 390]) {
	test(`Lil Nurdin settings work by keyboard at ${width}px`, async ({ page }, info) => {
		await page.setViewportSize({ width, height: 800 });
		// Home has its own conversation, so the pet is not shown there.
		await page.goto("/overview");
		// Narrow windows start with the pet hidden; a button in its corner brings it back.
		if (width < 640) await page.getByRole("button", { name: "Show Lil Nurdin" }).click();
		const pet = page.getByRole("button", { name: /^Ask Lil Nurdin/ });
		await expect(pet).toBeVisible();
		const settings = page.getByRole("button", { name: "Lil Nurdin settings" });
		await settings.focus();
		await page.keyboard.press("Enter");
		const dialog = page.getByRole("dialog", { name: "Lil Nurdin settings" });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole("radio", { name: "Small" })).toBeFocused();
		const box = await dialog.boundingBox();
		expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
		await page.keyboard.press("ArrowRight");
		await page.keyboard.press("ArrowRight");
		await expect(page.getByTestId("pet-container")).toHaveAttribute("data-size", "large");
		await page.screenshot({ path: info.outputPath(`settings-${width}.png`) });
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
		await expect(settings).toBeFocused();

		await page.reload();
		await expect(page.getByTestId("pet-container")).toHaveAttribute("data-size", "large");
		await settings.click();
		await dialog.getByRole("checkbox", { name: /Quiet mode/ }).check();
		await page.keyboard.press("Escape");
		const sprite = pet.getByTestId("pet-sprite");
		const petBox = await pet.boundingBox();
		if (!petBox) throw new Error("Pet is not positioned");
		await page.mouse.move(petBox.x + petBox.width / 2, petBox.y - 80);
		await page.mouse.move(petBox.x + petBox.width / 2, petBox.y + petBox.height / 2);
		await expect(sprite).toHaveAttribute("data-frame", /^idle:/);

		await settings.click();
		await dialog.getByRole("button", { name: "Hide pet" }).click();
		await expect(pet).toBeHidden();
		const show = page.getByRole("button", { name: "Show Lil Nurdin" });
		await expect(show).toBeFocused();
		await show.click();
		await expect(pet).toBeVisible();
		const stored = await page.evaluate(() =>
			localStorage.getItem("antasena:lil-nurdin:preferences:v1"),
		);
		expect(Object.keys(JSON.parse(stored || "{}")).sort()).toEqual([
			"bottom",
			"paused",
			"quiet",
			"reduceMotion",
			"right",
			"size",
			"visible",
		]);
	});
}
