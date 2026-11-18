import { expect, it } from "vitest";
import { describePermission, PERMISSIONS } from "./permissions";

// antasena-backend src/core/permissions.py ACTIONS (docs/IDENTITY.md "Permissions").
const BACKEND_ACTIONS = [
	"metadata:read",
	"jobs:read",
	"jobs:read:all",
	"job:submit",
	"access:submit",
	"metadata:submit",
	"audit:read",
];

it("documents exactly the permissions the backend knows, no more and no less", () => {
	expect(Object.keys(PERMISSIONS).sort()).toEqual([...BACKEND_ACTIONS].sort());
});

it("never describes a permission as approving, applying or executing anything", () => {
	for (const permission of BACKEND_ACTIONS) {
		const { meaning } = describePermission(permission);
		expect(meaning.length).toBeGreaterThan(20);
		expect(meaning).not.toMatch(/\b(approve|apply|applies|execute|grant)s?\b/i);
	}
});

it("states which permissions only save records and that records are not applied", () => {
	for (const permission of ["job:submit", "access:submit", "metadata:submit"]) {
		expect(describePermission(permission).meaning).toMatch(/record/i);
	}
});

it("labels an unknown permission honestly instead of inventing a meaning", () => {
	const unknown = describePermission("billing:admin");
	expect(unknown.known).toBe(false);
	expect(unknown.meaning).toBe("Not documented in this version of Antasena.");
	expect(describePermission("metadata:read").known).toBe(true);
});
