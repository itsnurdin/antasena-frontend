import { defineConfig, devices } from "@playwright/test";

// No invented host and no implicit local server/build. Operator supplies an authorized UI process.
const baseURL = process.env.ANTASENA_E2E_BASE_URL;
if (baseURL) {
	const url = new URL(baseURL);
	if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash)
		throw new Error("ANTASENA_E2E_BASE_URL must be an approved credential-free HTTP(S) origin");
}
export default defineConfig({
	testDir: "./e2e",
	workers: 1,
	forbidOnly: true,
	retries: 0,
	use: { baseURL, trace: "retain-on-failure" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
