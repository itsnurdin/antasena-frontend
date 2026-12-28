import type { CheckLine } from "./governance";
import { SAMPLE_SCHEMAS } from "./streams";

/**
 * The simulated release of a stream data contract, from the shared design. The rules mirror the
 * euis repository; nothing is sent, opened or published.
 */

export interface DraftField {
	key: number;
	name: string;
	type: string;
	pii: boolean;
	/** Already released: its number is on the wire. */
	locked: boolean;
}

export interface DraftContract {
	mode: "new" | "version";
	domain: string;
	owner: string;
	description: string;
	message: string;
	fields: DraftField[];
}

export const FIELD_TYPES = [
	"string",
	"int32",
	"int64",
	"bool",
	"double",
	"bytes",
	"google.protobuf.Timestamp",
];

export const STEPS = ["Domain", "Fields", "Preview & checks", "Repo changes", "Release"];

const field = (key: number, name: string, pii = false, locked = false): DraftField => ({
	key,
	name,
	type: "string",
	pii,
	locked,
});

export const NEW_CONTRACT: DraftContract = {
	mode: "new",
	domain: "robot-alerts",
	owner: "platform",
	description: "Alert events from robot monitoring",
	message: "RobotAlertEvent",
	fields: [field(1, "alert_time"), field(2, "source"), field(3, "message", true)],
};

export const schemaOf = (domain: string) => SAMPLE_SCHEMAS.find((item) => item.domain === domain);

/** The one domain whose fields the design knows, so the only one that can get a new version. */
export function newVersion(domain: string | null): DraftContract | null {
	if (domain !== "mail-alert") return null;
	return {
		mode: "version",
		domain,
		owner: schemaOf(domain)?.by ?? "",
		description: "Mail alert events",
		message: "MailAlertEvent",
		fields: ["email_date", "email_from", "email_to", "email_subject", "content"].map(
			(name, index) => field(index + 1, name, false, true),
		),
	};
}

export const snake = (domain: string) => domain.replace(/-/g, "_");
export const protoPath = (domain: string) => `proto/dci/${snake(domain)}/v1/${snake(domain)}.proto`;

const released = (domain: string) =>
	Number(/-proto-v(\d+)$/.exec(schemaOf(domain)?.tag ?? "")?.[1] ?? 0);

export function protoText(draft: DraftContract): string {
	const name = snake(draft.domain);
	const next = released(draft.domain) + 1;
	const version = draft.mode === "version";
	const fields = draft.fields.map((item, index) => {
		const added = version && !item.locked ? `  // new in v${next}` : "";
		return `  ${item.type} ${item.name} = ${index + 1};${added}${item.pii ? "  // pii" : ""}`;
	});
	return `// ${draft.description || "(description)"}
// owner: ${draft.owner}. Field numbers are locked when ${draft.domain}-proto-v${version ? next : 1} is tagged.

syntax = "proto3";

package dci.${name}.v1;

option java_package = "com.dci.${name.replace(/_/g, "")}.v1";

message ${draft.message} {
${fields.join("\n")}
}`;
}

const SNAKE = /^[a-z][a-z0-9_]*$/;

function versionChecks(draft: DraftContract): CheckLine[] {
	const added = draft.fields.filter((item) => !item.locked);
	const names = draft.fields.map((item) => item.name);
	const locked = draft.fields.length - added.length;
	const last = released(draft.domain);
	const pii = added.filter((item) => item.pii).map((item) => item.name);
	const numbers =
		added.length > 1 ? `s ${locked + 1} to ${draft.fields.length}` : ` ${draft.fields.length}`;
	return [
		[
			"ok",
			"Existing fields unchanged",
			`names, types and numbers of the ${locked} existing fields are locked`,
		],
		[
			added.length ? "ok" : "bad",
			"New fields",
			added.length ? `${added.length} added, field number${numbers}` : "nothing to change",
		],
		[
			added.every((item) => SNAKE.test(item.name)) && new Set(names).size === names.length
				? "ok"
				: "bad",
			"Field names (buf STANDARD)",
			"snake_case and unique",
		],
		[
			added.length ? "ok" : "idle",
			`buf breaking (WIRE_JSON) vs ${draft.domain}-proto-v${last}`,
			added.length ? "compatible: only additions (TAG-PASS)" : "-",
		],
		["ok", "Next tag", `${draft.domain}-proto-v${last + 1} (operator GO)`],
		[
			"ok",
			"Existing streams",
			`streams on v${last} keep working, upgrading them is a separate change`,
		],
		[
			pii.length ? "warn" : "ok",
			"PII fields",
			pii.length
				? `${pii.join(", ")}: decide tokenize or drop at the sink`
				: "none marked in the new fields",
		],
	];
}

/** The checks of the preview step. A `bad` one keeps the later steps closed. */
export function contractChecks(draft: DraftContract): CheckLine[] {
	if (draft.mode === "version") return versionChecks(draft);
	const names = draft.fields.map((item) => item.name);
	const domainOk = /^[a-z0-9-]+$/.test(draft.domain);
	const existing = schemaOf(draft.domain);
	const messageOk = /^[A-Z][A-Za-z0-9]*$/.test(draft.message);
	const unique = new Set(names).size === names.length;
	const pii = draft.fields.filter((item) => item.pii).map((item) => item.name);
	return [
		[
			domainOk ? "ok" : "bad",
			"Domain name",
			domainOk ? `${draft.domain} (lowercase, digits, hyphen)` : "must match ^[a-z0-9-]+$",
		],
		[
			existing ? "bad" : "ok",
			"Domain is new",
			existing
				? `already exists (tag ${existing.tag}, ${existing.reg}). Propose a new version instead of a new contract`
				: "no existing domain with this name",
		],
		[
			messageOk ? "ok" : "bad",
			"Message name (buf STANDARD)",
			messageOk ? `${draft.message} is PascalCase` : "use PascalCase",
		],
		[
			names.length && names.every((name) => SNAKE.test(name)) ? "ok" : "bad",
			"Field names (buf STANDARD)",
			names.length ? "snake_case" : "at least one field is required",
		],
		[
			unique ? "ok" : "bad",
			"Field names unique",
			unique ? "no duplicates" : "duplicate field name",
		],
		["ok", "Field numbers", `assigned 1..${names.length} in order; locked at the first tag`],
		[
			pii.length ? "warn" : "ok",
			"PII fields",
			pii.length
				? `${pii.join(", ")}: decide tokenize or drop at the sink; recorded in the data contract`
				: "none marked",
		],
		[
			"warn",
			"buf breaking (WIRE_JSON)",
			`NEW-IN-HEAD without a tag counts as UNCOVERED until ${draft.domain}-proto-v1 exists`,
		],
	];
}

interface ReleaseStage {
	label: string;
	/** Done by a person outside Antasena, never by it. */
	operator?: boolean;
}

export function releaseStages(draft: DraftContract): ReleaseStage[] {
	const version = draft.mode === "version";
	const last = released(draft.domain);
	return [
		{ label: "MR opened to the euis proto repo" },
		{ label: "CI: proto-lint (buf STANDARD)" },
		{
			label: version
				? `CI: proto-breaking (TAG-PASS vs ${draft.domain}-proto-v${last})`
				: "CI: proto-breaking (NEW-IN-HEAD, uncovered)",
		},
		{ label: "CI: build-descriptor (artifact and sha256)" },
		{ label: "Platform review (owner of euis)" },
		{ label: "Merge to main" },
		{
			label: `Tag ${draft.domain}-proto-v${version ? last + 1 : 1} (operator GO)`,
			operator: true,
		},
		{ label: "Publish to the euis registry (operator, publisher client)", operator: true },
		{ label: version ? "Streams can choose the new version" : "Available in Create stream" },
	];
}

/** The files the merge request would touch. */
export function repoChanges(draft: DraftContract): ["new" | "edit", string, string][] {
	const path = protoPath(draft.domain);
	if (draft.mode === "version")
		return [
			[
				"edit",
				path,
				"add the new fields. The domain is already mapped, so no CI change is needed",
			],
		];
	return [
		["new", path, "the contract itself"],
		[
			"edit",
			"scripts/ci/proto-breaking.sh",
			`add "${draft.domain}:proto/dci/${snake(draft.domain)}" to the domain list, so buf breaking compares against the latest ${draft.domain}-proto-vN tag`,
		],
		[
			"edit",
			".gitlab-ci.yml",
			"add a build-descriptor job for the domain (descriptor artifact, sha256, --exclude-source-info)",
		],
	];
}
