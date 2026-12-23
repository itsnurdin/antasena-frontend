import { Tag } from "@/components/catalog/badges";
import { DatasetLink } from "@/components/catalog/dataset-link";
import { JobLink } from "@/components/jobs/job-link";
import { Breakable } from "@/components/ui/breakable";
import { DataTable, SortableTh } from "@/components/ui/data-table";
import type { SortState } from "@/lib/sort";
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
	sort = null,
	onSort,
}: {
	checks: DeclaredCheck[];
	showTable: boolean;
	sort?: SortState | null;
	/** With it the headers sort; the caller orders `checks`. */
	onSort?: (value: string) => void;
}) {
	const header = (column: string, label: string) =>
		onSort ? (
			<SortableTh column={column} sort={sort} onSort={onSort}>
				{label}
			</SortableTh>
		) : (
			<th scope="col">{label}</th>
		);
	return (
		<DataTable label="Declared checks">
			<thead>
				<tr>
					{header("check", "Check")}
					{showTable ? header("dataset", "Dataset") : null}
					{header("severity", "Severity")}
					<th scope="col">Rule</th>
					<th scope="col">Run by</th>
				</tr>
			</thead>
			<tbody>
				{checks.map((check) => (
					<tr key={`${check.source_path}:${check.name}:${check.column ?? ""}`}>
						<td>
							<div className="font-semibold text-ink">{check.name}</div>
							{check.description ? (
								<div className="mt-1 max-w-md text-xs text-muted">
									{check.description}
								</div>
							) : null}
							<div className="mt-1 text-xs text-muted break-words">
								<span>{check.type}</span> ·{" "}
								<span>{ORIGIN_LABEL[check.origin]}</span> ·{" "}
								<span>
									<Breakable text={check.source_path} />
								</span>
							</div>
						</td>
						{showTable ? (
							<td className="break-words">
								{check.table ? <DatasetLink id={check.table} /> : "—"}
								{check.column ? (
									<div className="text-xs text-muted">column {check.column}</div>
								) : null}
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
						<td className="text-muted">
							{rule(check) || "—"}
							{check.query ? (
								<details className="mt-1">
									<summary className="cursor-pointer">SQL</summary>
									<code className="mt-1 block whitespace-pre-wrap font-mono text-xs">
										{check.query}
									</code>
								</details>
							) : null}
						</td>
						<td>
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
