import type { Metadata } from "next";
import { Suspense } from "react";
import { RunsView } from "@/components/jobs/runs-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Runs" };

export default function RunsPage() {
	// The window comes from the address, which is only known in the browser.
	return (
		<Suspense fallback={<LoadingSkeleton label="Loading run history…" />}>
			<RunsView />
		</Suspense>
	);
}
