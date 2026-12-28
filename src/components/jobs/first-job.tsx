"use client";

import { LoadingSkeleton } from "@/components/ui/skeleton";
import { JobDetailView } from "./job-detail-view";
import { useJobList } from "./job-list";

/** `/jobs` opens with the first job of the list beside it. */
export function FirstJob() {
	const { query, rows } = useJobList();
	const first = rows[0];
	if (first) return <JobDetailView key={first.id} jobId={first.id} />;
	return (
		<div className="panel det">
			{query.isPending ? (
				<div className="pb">
					<LoadingSkeleton label="Loading the first job..." />
				</div>
			) : (
				<div className="empty">
					<h2>No job open</h2>
					<p>
						{query.isError
							? "The job list could not be loaded, so there is no job to show."
							: "No job is listed. Change the search, the filters or the namespace."}
					</p>
				</div>
			)}
		</div>
	);
}
