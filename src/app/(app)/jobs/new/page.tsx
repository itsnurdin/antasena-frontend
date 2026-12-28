import type { Metadata } from "next";
import { Suspense } from "react";
import { JobRequestPage } from "@/components/operations/job-request";

export const metadata: Metadata = { title: "Create job" };

export default function Page() {
	return (
		<Suspense>
			<JobRequestPage />
		</Suspense>
	);
}
