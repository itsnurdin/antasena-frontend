import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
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
		<div className="data-scroll rounded-lg border border-line bg-surface">
			<table aria-label="Declared checks" className="w-full text-left text-sm">
				<thead className="border-b border-line text-accent">
					<tr>
						<th className="px-4 py-3 font-medium">Check</th>
						{showTable ? <th className="px-4 py-3 font-medium">Dataset</th> : null}
						<th className="px-4 py-3 font-medium">Severity</th>
						<th className="px-4 py-3 font-medium">Rule</th>
						<th className="px-4 py-3 font-medium">Run by</th>
					</tr>
				</thead>
				<tbody>
					{checks.map((check) => (
						<tr
							key={`${check.source_path}:${check.name}:${check.column ?? ""}`}
							className="border-b border-line align-top last:border-0"
						>
							<td className="px-4 py-3">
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
								<td className="px-4 py-3 font-mono text-xs text-ink break-words">
									<Breakable text={check.table ?? "—"} />
									{check.column ? `.${check.column}` : ""}
								</td>
							) : null}
							<td className="px-4 py-3">
								{/* A declared level, not a result, so no alarm colours. */}
								{check.severity === "error" ? (
									<Tag>error</Tag>
								) : (
									<span className="text-xs text-muted">
										{check.severity ?? "not stated"}
									</span>
								)}
							</td>
							<td className="px-4 py-3 font-mono text-xs text-muted">
								{rule(check) || "—"}
								{check.query ? (
									<details className="mt-1">
										<summary className="cursor-pointer">SQL</summary>
										<code className="block whitespace-pre-wrap">
											{check.query}
										</code>
									</details>
								) : null}
							</td>
							<td className="px-4 py-3 text-xs">
								{check.enforced_by.length ? (
									check.enforced_by.map((job) => (
										<Link
											key={job}
											href={`/jobs/${encodeURIComponent(job)}`}
											aria-label={job}
											className="block font-mono text-accent break-words hover:underline"
										>
											<Breakable text={job} />
										</Link>
									))
								) : (
									<span className="text-muted">no visible hook</span>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
