import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsHeader, JobsView } from "@/components/jobs/jobs-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
	// The filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<div className="flex flex-col gap-5">
					<JobsHeader />
					<LoadingSkeleton label="Loading Morax jobs..." />
				</div>
			}
		>
			<JobsView />
		</Suspense>
	);
}
