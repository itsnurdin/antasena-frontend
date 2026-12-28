"use client";

import { useQuery } from "@tanstack/react-query";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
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
		<section className="panel">
			<header>
				<h3 aria-level={2}>Lil Nurdin answer ratings</h3>
			</header>
			{query.data?.questions ? (
				<p className="pb">
					{`${query.data.questions.answered} questions answered: ${query.data.questions.with_sources} with reference sources, ${query.data.questions.without_sources} answered by the model alone (no reviewed source matched), ${query.data.questions.failed} failed.`}
				</p>
			) : null}
			{query.isPending ? (
				<div className="pb">
					<LoadingSkeleton label="Loading ratings…" />
				</div>
			) : query.isError ? (
				<div className="pb">
					<LoadError
						title="Ratings unavailable"
						subject="the ratings"
						error={query.error}
						message="The ratings could not be loaded."
						inPanel
						onRetry={() => void query.refetch()}
					/>
				</div>
			) : query.data.total === 0 ? (
				<p className="pb muted">No answers have been rated yet.</p>
			) : (
				<>
					<div className="pb pt-0">
						<p>
							{`${query.data.up} helpful, ${query.data.down} not helpful (${query.data.total} ratings)`}
						</p>
						{Object.keys(query.data.by_reason).length ? (
							<ul aria-label="Reasons given" className="chips mt-2">
								{Object.entries(query.data.by_reason).map(([reason, count]) => (
									<li key={reason} className="tag">
										{`${REASON_LABELS[reason] ?? reason}: ${count}`}
									</li>
								))}
							</ul>
						) : null}
					</div>
					<ScrollArea label="Ratings by provider, scrollable" className="tw">
						<table aria-label="Ratings by provider">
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
					</ScrollArea>
				</>
			)}
			<p className="pb muted border-t border-line">
				Counts over the {query.data?.window ?? "most recent assistant audit events"}. No
				questions, answers or names are stored with a rating.
			</p>
		</section>
	);
}
