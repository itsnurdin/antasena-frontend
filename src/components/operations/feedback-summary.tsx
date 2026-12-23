"use client";

import { useQuery } from "@tanstack/react-query";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { assistantApi } from "@/lib/assistant-api";

const REASON_LABELS: Record<string, string> = {
	wrong: "It was wrong",
	unclear: "It was unclear",
	unsafe: "It was unsafe",
	other: "Something else",
};

/** Counts of Lil Nurdin answer ratings. For audit:read holders; counts only, no text or names. */
export function FeedbackSummary() {
	const query = useQuery({
		queryKey: ["assistant-feedback-summary"],
		queryFn: assistantApi.feedbackSummary,
		retry: false,
	});
	return (
		<section className="space-y-2">
			<h2 className="text-lg font-semibold">Lil Nurdin answer ratings</h2>
			{query.data?.questions ? (
				<p className="text-sm">
					{`${query.data.questions.answered} questions answered: ${query.data.questions.with_sources} with reference sources, ${query.data.questions.without_sources} answered by the model alone (no reviewed source matched), ${query.data.questions.failed} failed.`}
				</p>
			) : null}
			{query.isPending ? (
				<LoadingSkeleton label="Loading ratings…" />
			) : query.isError ? (
				<div role="alert" className="rounded-md border border-bad bg-bad-soft p-3 text-sm">
					<p>The ratings could not be loaded.</p>
					<button
						type="button"
						className="mt-1 underline"
						onClick={() => void query.refetch()}
					>
						Retry
					</button>
				</div>
			) : query.data.total === 0 ? (
				<p className="text-sm text-muted">No answers have been rated yet.</p>
			) : (
				<>
					<p className="text-sm">
						{`${query.data.up} helpful, ${query.data.down} not helpful (${query.data.total} ratings)`}
					</p>
					<div className="overflow-x-auto rounded-lg border border-line bg-surface">
						<table aria-label="Ratings by provider" className="metadata-table">
							<thead>
								<tr>
									<th scope="col">Provider</th>
									<th scope="col">Helpful</th>
									<th scope="col">Not helpful</th>
								</tr>
							</thead>
							<tbody>
								{Object.entries(query.data.by_provider).map(
									([provider, counts]) => (
										<tr key={provider}>
											<td>{provider}</td>
											<td>{counts.up}</td>
											<td>{counts.down}</td>
										</tr>
									),
								)}
							</tbody>
						</table>
					</div>
					{Object.keys(query.data.by_reason).length ? (
						<ul aria-label="Reasons given" className="text-sm">
							{Object.entries(query.data.by_reason).map(([reason, count]) => (
								<li key={reason}>
									<span>{REASON_LABELS[reason] ?? reason}</span>: {count}
								</li>
							))}
						</ul>
					) : null}
				</>
			)}
			<p className="text-xs text-muted">
				Counts over the {query.data?.window ?? "most recent assistant audit events"}. No
				questions, answers or names are stored with a rating.
			</p>
		</section>
	);
}
