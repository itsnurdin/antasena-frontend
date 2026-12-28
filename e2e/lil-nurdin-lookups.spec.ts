import { expect, test } from "@playwright/test";

// Needs the loopback launcher with lookups and a real model (antasena-backend), one of:
//   tools/start_local_chat.ps1 -Provider ollama -Model qwen2.5:3b -Lookups
//   tools/start_local_chat.ps1 -Provider bifrost -Lookups
//   ANTASENA_LOCAL_CHAT_E2E=ollama-lookups or bifrost-lookups
const answeredBy = {
	"ollama-lookups": /Answered by Ollama/,
	"bifrost-lookups": /Answered by DCI AI gateway/,
}[process.env.ANTASENA_LOCAL_CHAT_E2E ?? ""];

test("a real model answers from a lookup and shows its source", async ({ page, baseURL }, info) => {
	test.skip(
		!answeredBy || !baseURL?.startsWith("http://localhost:"),
		"needs the local launcher with -Lookups",
	);
	test.setTimeout(170_000);
	await page.goto(`${baseURL}/api/local-chat`);
	await page.getByRole("button", { name: "Start local chat test" }).click();
	await page.getByRole("button", { name: /^Ask Lil Nurdin\./ }).click({ timeout: 60_000 });
	await page.getByRole("button", { name: "AI chat", exact: true }).click();
	const box = page.getByLabel("Ask Lil Nurdin", { exact: true });
	await expect(box).toBeEnabled();
	await page.getByLabel("Let Lil Nurdin look things up for this chat").check();
	await box.fill("How many gold tables are there?");
	await page.getByRole("button", { name: "Send question" }).click();
	await expect(page.getByText(/Lil Nurdin is searching the catalog/)).toBeVisible({
		timeout: 90_000,
	});
	await page.screenshot({ path: info.outputPath("looking.png") });
	const log = page.getByRole("log", { name: "Conversation" });
	await expect(log.getByText(answeredBy as RegExp)).toBeVisible({ timeout: 90_000 });
	await log.getByText(/What was shared/).click();
	await expect(
		log.getByRole("link", { name: /Catalog search \(all tables, gold\)/ }),
	).toBeVisible();
	await page.screenshot({ path: info.outputPath("answer.png") });
});
