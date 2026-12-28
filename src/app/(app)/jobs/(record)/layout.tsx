import { type ReactNode, Suspense } from "react";
import { JobsHeader, JobsView } from "@/components/jobs/jobs-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

/** The list belongs to the layout, so it keeps its place while jobs change beside it. */
export default function JobsLayout({ children }: { children: ReactNode }) {
	// The filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<>
					<JobsHeader />
					<LoadingSkeleton label="Loading Morax jobs..." />
				</>
			}
		>
			<JobsView>{children}</JobsView>
		</Suspense>
	);
}
