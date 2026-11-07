import { defineConfig, devices } from "@playwright/test";

import { runnerOrigin } from "./src/lib/runner-config";

// No invented host and no implicit local server/build. Operator supplies an authorized UI process.
const baseURL = runnerOrigin(process.env.ANTASENA_E2E_BASE_URL);
export default defineConfig({
	testDir: "./e2e",
	workers: 1,
	forbidOnly: true,
	retries: 0,
	use: { baseURL, trace: "retain-on-failure" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
