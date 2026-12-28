import { expect, test } from "@playwright/test";
import jobSchemas from "../src/test/contract/job-schemas.json";
import me from "../src/test/contract/me.json";
import record from "../src/test/contract/record.json";
import records from "../src/test/contract/records-list.json";
import validation from "../src/test/contract/validate-job.json";
import ontology from "./fixtures/ontology.json";

test.beforeEach(async ({ page, baseURL }) => {
	test.skip(!baseURL, "Authorized UI base URL/runner not supplied");
	await page.route("**/api/**", async (route) => {
		const request = route.request();
		const path = new URL(request.url()).pathname;
		if (request.method() !== "GET") return route.fulfill({ status: 405 });
		if (path === "/api/v1/me") return route.fulfill({ json: me });
		if (path === "/api/v1/catalog/inventory")
			return route.fulfill({
				json: { items: [], coverage: "complete", source: "metadata_service" },
			});
		if (path === "/api/v1/metadata/ontology") return route.fulfill({ json: ontology });
		if (path === "/api/v1/workflows/job-schemas") return route.fulfill({ json: jobSchemas });
		if (path === "/api/v1/workflows/requests") return route.fulfill({ json: records });
		if (path === `/api/v1/workflows/requests/${record.id}`)
			return route.fulfill({ json: record });
		return route.fulfill({ status: 404 });
	});
});

test("expired cookie refreshes once and resumes an empty catalog", async ({ page }) => {
	let refreshed = false;
	let attempts = 0;
	await page.route("**/api/v1/me", (route) =>
		route.fulfill(
			refreshed ? { json: me } : { status: 401, json: { detail: "Session required" } },
		),
	);
	await page.route("**/api/auth/refresh", (route) => {
		expect(route.request().method()).toBe("POST");
		attempts++;
		refreshed = true;
		return route.fulfill({ status: 204 });
	});
	await page.goto("/catalog");
	await page.getByRole("button", { name: /^Account/ }).click();
	await expect(page.getByRole("group", { name: "Account" })).toContainText("Signed in");
	await expect(page.getByText("There is no table to show for these filters.")).toBeVisible();
	expect(attempts).toBe(1);
});

test("ontology deep link displays declared relationship evidence", async ({ page }) => {
	await page.goto("/ontology?domain=facility&entity=facility.PueWeekly");
	await expect(page.getByRole("heading", { name: "Entity graph: facility" })).toBeVisible();
	await expect(page.getByRole("heading", { name: "PueWeekly", exact: true })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Relations" })).toBeVisible();
	const table = page.getByRole("table", { name: "Declared ontology relationships" });
	await expect(table.getByText("in_building", { exact: true })).toBeVisible();
	const entities = page.getByRole("navigation", { name: "Entities" });
	await expect(entities.getByRole("link", { name: "PueWeekly", exact: true })).toHaveAttribute(
		"aria-current",
		"true",
	);
});

test("job draft validates in an authorized source-defined namespace", async ({ page }) => {
	await page.route("**/api/v1/workflows/validate-job", (route) => {
		const request = route.request();
		expect(request.method()).toBe("POST");
		expect(request.postDataJSON()).toMatchObject({
			namespace: "operations",
			placement_database: "facility_silver",
		});
		expect(request.headers()["idempotency-key"]).toBeTruthy();
		return route.fulfill({ json: validation });
	});
	await page.goto("/jobs/new");
	await expect(page.getByRole("button", { name: /^Namespace operations/ })).toBeVisible();
	await page.getByRole("button", { name: /^python/ }).click();
	await page.getByRole("button", { name: "Next", exact: true }).click();
	for (const [label, value] of [
		["Job name", "facility_silver.phase_two_fixture"],
		["Owner", "fixture-team"],
		["Cron interval", "0 22 * * *"],
		["Start date", "2026-01-01"],
		["Task version", "1"],
		["Window size", "1d"],
		["PYTHON_VERSION", "3.12"],
		["RUN_COMMAND", "python main.py"],
		["MAIN_ASSET", "main.py"],
		["REQUIREMENTS_ASSET", "requirements.txt"],
	])
		await page.getByLabel(label, { exact: true }).fill(value);
	await page.getByLabel("Database folder").selectOption("facility_silver");
	await page.getByRole("button", { name: "Generate spec" }).click();
	await page.getByRole("button", { name: "Verify", exact: true }).click();
	await page.getByRole("button", { name: "Go to the record" }).click();
	await page.getByLabel("Justification").fill("Browser test of the wizard");
	await page.getByRole("button", { name: "Validate and preview YAML" }).click();
	await expect(page.getByText(/name: operations\.phase_two_fixture/).first()).toBeVisible();
});

test("request status exposes a record and no approval or execution", async ({ page }) => {
	await page.goto("/changes");
	await page.getByRole("button", { name: /Read fixture dataset/ }).click();
	const detail = page.getByRole("region", { name: "Request record" });
	await expect(detail).toContainText("Applied: no");
	await expect(detail).toContainText("Execution: disabled");
	await expect(detail.getByRole("button", { name: /approve|reject|execute|apply/i })).toHaveCount(
		0,
	);
});

test("namespace denial hides request detail", async ({ page }) => {
	await page.route(`**/api/v1/workflows/requests/${record.id}`, (route) =>
		route.fulfill({ status: 403, json: { detail: "Forbidden" } }),
	);
	await page.goto("/changes");
	await page.getByRole("button", { name: /Read fixture dataset/ }).click();
	await expect(page.getByText("Request detail unavailable or unauthorized")).toBeVisible();
	await expect(page.getByRole("region", { name: "Request record" })).toHaveCount(0);
});

test("login page replaces a cross-origin return target", async ({ page }) => {
	await page.goto("/login?return=%2F%2Foutside.invalid");
	await expect(
		page.getByRole("link", { name: "Sign in with organizational SSO" }),
	).toHaveAttribute("href", /\/api\/auth\/google\/login\?next=%2Fcatalog$/);
});

test("login page blocks a normalized API return and preserves a catalog deep link", async ({
	page,
}) => {
	const signIn = page.getByRole("link", { name: "Sign in with organizational SSO" });
	await page.goto("/login?return=%2Fjobs%2F..%2Fapi%23frag");
	await expect(signIn).toHaveAttribute("href", "/api/auth/google/login?next=%2Fcatalog");

	const catalogReturn = "/catalog?table=a.b&tab=columns#details";
	await page.goto(`/login?return=${encodeURIComponent(catalogReturn)}`);
	await expect(signIn).toHaveAttribute(
		"href",
		`/api/auth/google/login?next=${encodeURIComponent(catalogReturn)}`,
	);
});

test("follows a declared ontology product to its referenced datasets", async ({ page }) => {
	await page.goto("/ontology?domain=facility");
	await page.getByRole("link", { name: "Facility energy", exact: true }).click();
	await expect(page).toHaveURL(/\/products#product-facility_energy$/);
	const product = page.locator("#product-facility_energy");
	await expect(product.getByRole("heading", { name: "Facility energy" })).toBeVisible();
	await expect(
		product.getByRole("link", { name: "facility_silver.federated_pue_data" }),
	).toHaveAttribute("href", "/catalog?table=facility_silver.federated_pue_data");
});
