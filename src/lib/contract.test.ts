/**
 * Contract test against COPIES of the pinned backend fixtures.
 *
 * Source: antasena-backend commit 9e0f082 (content as of 8174524), tests/fixtures/contract/{me,record,records-list}.json
 * (generated there from the real API responses). The copies live in src/test/contract/ and are
 * byte-exact; see src/test/contract/SOURCE.md. This test fails when the copies and the frontend
 * types disagree, so a backend shape change cannot hide behind a mock that the frontend invented.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import meJson from "@/test/contract/me.json";
import recordJson from "@/test/contract/record.json";
import listJson from "@/test/contract/records-list.json";
import {
	DRAFT_KEYS,
	type Draft,
	parseSession,
	type RecordList,
	type Session,
	toDraftPayload,
	type WorkflowRequest,
} from "./operations-api";

// Exhaustive on purpose: adding or removing a field of the type breaks compilation HERE.
const SESSION_KEYS: Record<keyof Session, true> = {
	person_id: true,
	email: true,
	display_name: true,
	permissions: true,
	namespaces: true,
	access_expires_at: true,
	auth_mode: true,
	workflows_enabled: true,
};
const RECORD_KEYS: Record<keyof WorkflowRequest, true> = {
	id: true,
	kind: true,
	namespace: true,
	actor: true,
	status: true,
	revision: true,
	created_at: true,
	body: true,
	applied: true,
	execution: true,
	note: true,
};
const LIST_KEYS: Record<keyof RecordList, true> = { items: true, total: true, execution: true };
const sorted = (o: object) => Object.keys(o).sort();

it("the copies are the byte-exact files the SOURCE.md hashes name", () => {
	const dir = path.resolve(import.meta.dirname, "../test/contract");
	const source = readFileSync(path.join(dir, "SOURCE.md"), "utf8");
	for (const name of ["me.json", "record.json", "records-list.json"]) {
		const bytes = readFileSync(path.join(dir, name));
		expect(bytes.includes(13)).toBe(false);
		const hash = createHash("sha256").update(bytes).digest("hex");
		expect(source).toContain(hash);
	}
	expect(source).toContain("8174524");
});

it("GET /api/v1/me has exactly the keys of the Session type, and parses unchanged", () => {
	expect(sorted(meJson)).toEqual(sorted(SESSION_KEYS));
	expect(parseSession(meJson)).toEqual(meJson);
	const s: Session = parseSession(meJson);
	expect(s.person_id).toBe("alice");
	expect(s.auth_mode).toBe("oidc");
	expect(s.permissions).toContain("job:submit");
	expect(s.namespaces).toEqual(["operations"]);
});

it("a record has exactly the keys of the WorkflowRequest type", () => {
	expect(sorted(recordJson)).toEqual(sorted(RECORD_KEYS));
	expect(recordJson.status).toBe("recorded");
	expect(recordJson.applied).toBe(false);
	expect(recordJson.execution).toBe("disabled");
});

it("the record body is the accepted draft keys plus validation, nothing else", () => {
	expect(sorted(recordJson.body)).toEqual([...DRAFT_KEYS, "validation"].sort());
});

it("a draft is sent with exactly the keys the backend accepts (extra keys are a 422)", () => {
	const { validation: _validation, ...draftFields } = recordJson.body;
	const draft = {
		...draftFields,
		valid_for_days: 7,
		revision: 3,
		surprise: true,
	} as unknown as Draft;
	expect(sorted(toDraftPayload(draft))).toEqual([...DRAFT_KEYS].sort());
	expect(toDraftPayload(draft)).toEqual(draftFields);
});

it("the list has exactly the keys of the RecordList type and its items are records", () => {
	expect(sorted(listJson)).toEqual(sorted(LIST_KEYS));
	expect(listJson.items).toHaveLength(listJson.total);
	expect(sorted(listJson.items[0])).toEqual(sorted(RECORD_KEYS));
	expect(listJson.items[0]).toEqual(recordJson);
});

it("the Session parser does not crash when fields are absent or wrong", () => {
	for (const raw of [undefined, null, {}, "x", { permissions: "no", namespaces: null }]) {
		const s = parseSession(raw);
		expect(Array.isArray(s.permissions)).toBe(true);
		expect(Array.isArray(s.namespaces)).toBe(true);
		expect(typeof s.person_id).toBe("string");
		expect(s.workflows_enabled).toBe(false);
	}
});

it("an empty placement database is sent as null, never as an empty string", () => {
	const { validation: _v, ...fields } = recordJson.body;
	const payload = toDraftPayload({ ...fields, placement_database: "" } as unknown as Draft);
	expect(payload.placement_database).toBeNull();
	const named = toDraftPayload({ ...fields, placement_database: "db_silver" } as Draft);
	expect(named.placement_database).toBe("db_silver");
});
