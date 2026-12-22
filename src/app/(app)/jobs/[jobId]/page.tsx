import type { Metadata } from "next";
import { JobDetailView } from "@/components/jobs/job-detail-view";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ jobId: string }>;
}): Promise<Metadata> {
	return { title: (await params).jobId };
}

export default async function JobDetailPage({ params }: { params: Promise<{ jobId: string }> }) {
	const { jobId } = await params;

	return <JobDetailView jobId={jobId} />;
}
