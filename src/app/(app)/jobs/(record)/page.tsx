import type { Metadata } from "next";
import { FirstJob } from "@/components/jobs/first-job";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
	return <FirstJob />;
}
