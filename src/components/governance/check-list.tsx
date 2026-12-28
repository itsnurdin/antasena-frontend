import type { ReactNode } from "react";
import { JobLink } from "@/components/jobs/job-link";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import type { CheckLine, CheckState } from "@/lib/sample/governance";
import type { DeclaredCheck } from "@/lib/spec-types";
import { ORIGIN_LABEL, ruleText } from "./checks-table";
import { KeyValues } from "./record-list";

const MARK: Record<CheckState, string> = { ok: "✓", warn: "!", bad: "×", idle: "-", run: "…" };
const SAID: Record<CheckState, string> = {
	ok: "Passed",
	warn: "Attention",
	bad: "Problem",
	idle: "No result",
	run: "Running",
};

export function Dot({ state, children }: { state: CheckState; children?: ReactNode }) {
	return (
		<span className={`dot ${state}`} role="img" aria-label={SAID[state]}>
			{children ?? MARK[state]}
		</span>
	);
}

/** Example checks with a result. Never used for a real record. */
export function CheckLines({ lines }: { lines: CheckLine[] }) {
	return (
		<div className="chk">
			{lines.map(([state, title, text]) => (
				<div key={title}>
					<Dot state={state} />
					<div>
						<b>{title}</b>
						<div className="muted">{text}</div>
					</div>
				</div>
			))}
		</div>
	);
}

/**
 * The rules Morax declares. The platform is not connected to their results, so a rule never looks
 * passed: its mark is a dash and, where results are expected, it says so.
 */
export function DeclaredRules({
	checks,
	results = false,
}: {
	checks: DeclaredCheck[];
	/** The page is about results, so each rule states that it has none. */
	results?: boolean;
}) {
	if (!checks.length) return <p className="muted">No checks declared.</p>;
	return (
		<div className="chk">
			{checks.map((check) => (
				<RuleRow
					key={`${check.source_path}:${check.name}:${check.column ?? ""}`}
					check={check}
					results={results}
				/>
			))}
		</div>
	);
}

function RuleRow({ check, results }: { check: DeclaredCheck; results: boolean }) {
	const rule = ruleText(check);
	return (
		<div>
			<Dot state="idle" />
			<div className="min-w-0 flex-1">
				<b className="mono wrap-anywhere">{check.name}</b>
				<details>
					<summary className="muted cursor-pointer wrap-anywhere">
						{check.description || rule || check.type}
					</summary>
					<KeyValues
						rows={[
							["Type", check.type],
							["Rule", rule || "Not declared"],
							["Column", check.column ?? "The whole table"],
							["Severity", check.severity ?? "Not stated"],
							["Declared as", ORIGIN_LABEL[check.origin]],
							[
								"Run by",
								check.enforced_by.length
									? check.enforced_by.map((job) => (
											<JobLink key={job} id={job} className="block" />
										))
									: "No visible hook",
							],
							[
								"Specification path",
								<Breakable key="path" text={check.source_path} />,
							],
						]}
					/>
					{check.query ? (
						<pre className="code mt-2 whitespace-pre-wrap">{check.query}</pre>
					) : null}
				</details>
			</div>
			{results ? <Tag>No result</Tag> : null}
		</div>
	);
}
