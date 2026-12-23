import { Tag } from "@/components/catalog/badges";
import { JobLink } from "@/components/jobs/job-link";
import { Breakable } from "@/components/ui/breakable";
import { DataTable } from "@/components/ui/data-table";
import type { CheckOrigin, DeclaredCheck } from "@/lib/spec-types";
import { jsonText } from "./shared";

export const ORIGIN_LABEL: Record<CheckOrigin, string> = {
	contract: "contract check",
	column: "contract column rule",
	sla: "contract SLA",
	asset: "job expectations asset",
};

function rule(check: DeclaredCheck): string {
	if (check.tolerance)
		return `${jsonText(check.tolerance.op)} ${jsonText(check.tolerance.value)}`;
	if (check.query) return check.expect_empty ? "query returns no rows" : "query";
	return jsonText(check.params);
}

export function ChecksTable({
	checks,
	showTable,
}: {
	checks: DeclaredCheck[];
	showTable: boolean;
}) {
	return (
		<DataTable label="Declared checks">
			<thead>
				<tr>
					<th scope="col">Check</th>
					{showTable ? <th scope="col">Dataset</th> : null}
					<th scope="col">Severity</th>
					<th scope="col">Rule</th>
					<th scope="col">Run by</th>
				</tr>
			</thead>
			<tbody>
				{checks.map((check) => (
					<tr key={`${check.source_path}:${check.name}:${check.column ?? ""}`}>
						<td>
							<div className="font-mono text-ink">{check.name}</div>
							{check.description ? (
								<div className="mt-1 max-w-md text-xs text-muted">
									{check.description}
								</div>
							) : null}
							<div className="mt-1 text-xs text-muted break-words">
								<span className="font-mono">{check.type}</span> ·{" "}
								<span>{ORIGIN_LABEL[check.origin]}</span> ·{" "}
								<span className="font-mono">
									<Breakable text={check.source_path} />
								</span>
							</div>
						</td>
						{showTable ? (
							<td className="font-mono text-xs break-words">
								<Breakable text={check.table ?? "—"} />
								{check.column ? `.${check.column}` : ""}
							</td>
						) : null}
						<td>
							{/* A declared level, not a result, so no alarm colours. */}
							{check.severity === "error" ? (
								<Tag>error</Tag>
							) : (
								<span className="text-xs text-muted">
									{check.severity ?? "not stated"}
								</span>
							)}
						</td>
						<td className="font-mono text-xs text-muted">
							{rule(check) || "—"}
							{check.query ? (
								<details className="mt-1">
									<summary className="cursor-pointer">SQL</summary>
									<code className="block whitespace-pre-wrap">{check.query}</code>
								</details>
							) : null}
						</td>
						<td className="text-xs">
							{check.enforced_by.length ? (
								check.enforced_by.map((job) => (
									<JobLink key={job} id={job} className="block" />
								))
							) : (
								<span className="text-muted">no visible hook</span>
							)}
						</td>
					</tr>
				))}
			</tbody>
		</DataTable>
	);
}
