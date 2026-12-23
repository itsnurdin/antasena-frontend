import { expect, type Page, test } from "@playwright/test";

// Runs only against the loopback local chat launcher (antasena-backend tools/start_local_chat.ps1):
//   ANTASENA_LOCAL_CHAT_E2E=fake   with -Provider fake    (canned scenarios, no model)
//   ANTASENA_LOCAL_CHAT_E2E=ollama with -Provider ollama  (one real local reply)
const mode = process.env.ANTASENA_LOCAL_CHAT_E2E;

async function openChat(page: Page, baseURL: string | undefined) {
	await page.goto(`${baseURL}/api/local-chat`);
	await page.getByRole("button", { name: "Start local chat test" }).click();
	// Narrow windows start with the pet hidden; the top bar brings it back.
	if ((page.viewportSize()?.width ?? 1280) < 640)
		await page.getByRole("button", { name: "Show Lil Nurdin" }).click();
	await page.getByRole("button", { name: /^Ask Lil Nurdin\./ }).click();
	await page.getByRole("button", { name: "AI chat", exact: true }).click();
	await expect(page.getByLabel("Ask Lil Nurdin", { exact: true })).toBeEnabled();
}

async function ask(page: Page, question: string) {
	await page.getByLabel("Ask Lil Nurdin", { exact: true }).fill(question);
	await page.getByRole("button", { name: "Send question" }).click();
}

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 390, height: 844 },
]) {
	test(`fake provider scenarios at ${viewport.width}px`, async ({ page, baseURL }, info) => {
		test.skip(mode !== "fake" || !baseURL?.startsWith("http://localhost:"), "fake only");
		test.setTimeout(90_000);
		await page.setViewportSize(viewport);
		await openChat(page, baseURL);
		const dialog = page.getByRole("dialog", { name: "Lil Nurdin" });
		await expect(dialog.getByText("Canned development replies · canned-v1").first()).toBeVisible();
		const box = await dialog.boundingBox();
		expect(box?.width ?? 0).toBeLessThanOrEqual(viewport.width);
		if (viewport.width < 640) expect(box?.width).toBe(viewport.width);

		await ask(page, "#slow please");
		await expect(page.getByText("You · sending")).toBeVisible();
		await expect(page.getByText(/Lil Nurdin is thinking/)).toBeVisible();
		const log = page.getByRole("log", { name: "Conversation" });
		await expect(log.getByText(/canned reply from the local fake provider/)).toBeVisible({
			timeout: 15_000,
		});
		await expect(log.getByText("Answered by Canned development replies · canned-v1")).toBeVisible();

		await ask(page, "#long");
		await expect(log.getByText(/bronze_landing_customer_transactions/)).toBeVisible();
		const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(scroll).toBeLessThanOrEqual(viewport.width);
		await page.screenshot({ path: info.outputPath(`long-${viewport.width}.png`) });

		await ask(page, "#error");
		await expect(dialog.getByRole("alert")).toContainText("not answered");
		await expect(page.getByLabel("Ask Lil Nurdin", { exact: true })).toHaveValue("#error");
		await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
		await page.screenshot({ path: info.outputPath(`error-${viewport.width}.png`) });
		await page.getByRole("button", { name: "Dismiss" }).click();

		await ask(page, "#ratelimit");
		await expect(dialog.getByRole("alert")).toContainText("Wait a minute");
	});
}

test("knowledge question: citation and the What-was-shared panel through the real BFF", async ({
	page,
	baseURL,
}, info) => {
	test.skip(mode !== "fake" || !baseURL?.startsWith("http://localhost:"), "fake only");
	test.setTimeout(90_000);
	await openChat(page, baseURL);
	await ask(page, "Who decides whether I get access to a dataset?");
	const log = page.getByRole("log", { name: "Conversation" });
	// The fake provider cites [1] whenever reference material was attached by the BFF.
	await expect(log.getByText(/reference material was attached/)).toBeVisible({ timeout: 15_000 });
	await expect(log.getByTitle(/How access is decided/).first()).toBeVisible();
	const shared = log.getByText(/^What was shared \(\d+ sources, 1 cited\)/);
	await expect(shared).toBeVisible();
	await shared.click();
	const list = page.getByRole("list", { name: "Sources sent with this question" });
	await expect(list).toContainText("How access is decided");
	await expect(log.getByText(/Context fingerprint/)).toBeVisible();
	await page.screenshot({ path: info.outputPath("knowledge-citation.png") });
});

test("one real self-hosted Ollama reply", async ({ page, baseURL }) => {
	test.skip(mode !== "ollama" || !baseURL?.startsWith("http://localhost:"), "ollama only");
	test.setTimeout(240_000);
	await openChat(page, baseURL);
	await ask(page, "In one sentence, what is the Gold tier?");
	const log = page.getByRole("log", { name: "Conversation" });
	await expect(log.getByText(/^Answered by Ollama \(self-hosted\) · /)).toBeVisible({
		timeout: 200_000,
	});
});
