import type { Tone } from "@/components/portal/tag";
import type { PrivacyEntry } from "@/lib/spec-types";

export const UNDECLARED = "not declared";

/** The methods Morax can declare (backend src/modules/operations/pii.py, STRICTNESS). */
const METHODS: Record<string, { name: string; tone: Tone; preview: string }> = {
	tokenized: { name: "TOKENIZE", tone: "ok", preview: "Not connected" },
	dropped_before_promotion: { name: "DROP", tone: "info", preview: "No value is kept" },
	bronze_cleartext: { name: "CLEARTEXT", tone: "warn", preview: "Not masked" },
	none: { name: "none", tone: "", preview: "Nothing to mask" },
};

export function policyMethod(classification: string | null) {
	if (!classification) return { name: "Not declared", tone: "" as Tone, preview: "Not declared" };
	return METHODS[classification] ?? { name: classification, tone: "", preview: "Not connected" };
}

/** Said to hold no PII, or nothing said at all. */
export function withoutPii(entry: PrivacyEntry): boolean {
	return !entry.pii_columns.length && (!entry.classification || entry.classification === "none");
}

const NOTHING_HIDDEN = ["none", "bronze_cleartext", "dropped_before_promotion"];

/** Cleartext is read through its reader role and a dropped column has no value left. */
export function canReveal(entry: PrivacyEntry): boolean {
	return !NOTHING_HIDDEN.includes(entry.classification ?? "");
}

/** "event_ts + INTERVAL 400 DAY" as "400 days". The row's details hold the rule itself. */
export function ttlText(rule: string | null): string {
	if (!rule) return "Not declared";
	const found = /^\w+ \+ INTERVAL (\d+) (DAY|MONTH|YEAR)\b(.*)$/is.exec(rule.trim());
	if (!found) return rule;
	const [, digits, unit, rest] = found;
	const count = Number(digits);
	const time = `${count.toLocaleString("en-US")} ${unit.toLowerCase()}${count === 1 ? "" : "s"}`;
	return rest ? `${time}, see the full rule` : time;
}
