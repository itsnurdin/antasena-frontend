"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { useShowExamples } from "@/lib/show-examples";
import { useUrlFilters } from "@/lib/use-url-filters";
import { Empty, LoadError, PageHeader } from "./shared";

const UNDECLARED = "not declared";

export function PrivacyHeader() {
	return (
		<PageHeader title="Data privacy">
			The PII posture each Morax resource declares: classification, rationale, PII columns and
			the reader role access should be narrowed to.
		</PageHeader>
	);
}

export function PrivacyView() {
	const { get, set } = useUrlFilters();
	const classification = get("classification");
	const setClassification = (value: string) => set({ classification: value });
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["privacy"],
		queryFn: () => specsApi.privacy(),
	});

	const visible = useMemo(
		() => (data?.entries ?? []).filter((entry) => includeExample || !entry.example),
		[data, includeExample],
	);
	const counts = useMemo(() => {
		const found = new Map<string, number>();
		for (const entry of visible) {
			const key = entry.classification ?? UNDECLARED;
			found.set(key, (found.get(key) ?? 0) + 1);
		}
		return [...found.entries()].sort(([a], [b]) => a.localeCompare(b));
	}, [visible]);
	const rows = visible.filter(
		(entry) => !classification || (entry.classification ?? UNDECLARED) === classification,
	);

	return (
		<div className="flex flex-col gap-5">
			<PrivacyHeader />
			{isPending ? (
				<LoadingSkeleton label="Loading PII declarations..." />
			) : isError ? (
				<LoadError
					title="Unable to load PII declarations"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : (
				<>
					<div
						role="note"
						className="rounded-md border border-line bg-surface2 p-3 text-sm"
					>
						{data.note}
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							aria-pressed={classification === ""}
							onClick={() => setClassification("")}
							className="rounded-md border border-line px-3 py-1 text-sm text-ink aria-pressed:bg-accent-soft"
						>
							All ({visible.length})
						</button>
						{counts.map(([key, count]) => (
							<button
								key={key}
								type="button"
								aria-pressed={classification === key}
								onClick={() => setClassification(key)}
								className="rounded-md border border-line px-3 py-1 text-sm text-ink aria-pressed:bg-accent-soft"
							>
								{key} ({count})
							</button>
						))}
						<label className="ml-auto flex items-center gap-2 text-sm text-muted">
							<input
								type="checkbox"
								checked={includeExample}
								onChange={(event) => {
									setStoredExample(event.target.checked);
									set({ examples: event.target.checked ? "true" : "" });
									setClassification("");
								}}
							/>
							Include examples
						</label>
					</div>
					{rows.length === 0 ? (
						<Empty title="No resources">No resource matches this classification.</Empty>
					) : (
						<div className="data-scroll rounded-lg border border-line bg-surface">
							<table
								aria-label="PII declarations"
								className="w-full text-left text-sm"
							>
								<thead className="border-b border-line text-accent">
									<tr>
										<th className="px-4 py-3 font-medium">Resource</th>
										<th className="px-4 py-3 font-medium">Classification</th>
										<th className="px-4 py-3 font-medium">PII columns</th>
										<th className="px-4 py-3 font-medium">Reader role</th>
										<th className="px-4 py-3 font-medium">Retention</th>
									</tr>
								</thead>
								<tbody>
									{rows.map((entry) => (
										<tr
											key={entry.id}
											className="border-b border-line align-top last:border-0"
										>
											<td className="min-w-80 px-4 py-3">
												<Link
													href={`/tables/${encodeURIComponent(entry.id)}`}
													aria-label={entry.id}
													className="font-mono font-medium text-accent break-words hover:underline"
												>
													<Breakable text={entry.id} />
												</Link>
												<div className="mt-1 text-xs text-muted">
													{entry.namespace} / {entry.kind}
													{entry.labeled_columns.length
														? ` / ${entry.labeled_columns.length} labeled columns`
														: ""}
												</div>
												{entry.rationale ? (
													<details className="mt-1 max-w-md text-xs text-muted">
														<summary className="cursor-pointer">
															Rationale
														</summary>
														<p className="mt-1">{entry.rationale}</p>
													</details>
												) : null}
											</td>
											<td className="px-4 py-3">
												<Tag
													tone={
														!entry.classification
															? "neutral"
															: entry.classification === "none"
																? "ok"
																: "warn"
													}
												>
													{entry.classification ?? UNDECLARED}
												</Tag>
											</td>
											<td className="px-4 py-3 font-mono text-xs text-ink">
												{entry.pii_columns.join(", ") || "—"}
											</td>
											<td className="px-4 py-3 font-mono text-xs text-ink">
												{entry.reader_role ?? "—"}
											</td>
											<td className="px-4 py-3 font-mono text-xs text-muted">
												{entry.ttl_rule ?? "—"}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</>
			)}
		</div>
	);
}
