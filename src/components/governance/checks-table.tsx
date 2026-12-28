import type { CheckOrigin, DeclaredCheck } from "@/lib/spec-types";
import { jsonText } from "./shared";

export const ORIGIN_LABEL: Record<CheckOrigin, string> = {
	contract: "contract check",
	column: "contract column rule",
	sla: "contract SLA",
	asset: "job expectations asset",
};

export function ruleText(check: DeclaredCheck): string {
	if (check.tolerance)
		return `${jsonText(check.tolerance.op)} ${jsonText(check.tolerance.value)}`;
	if (check.query) return check.expect_empty ? "query returns no rows" : "query";
	return jsonText(check.params);
}
