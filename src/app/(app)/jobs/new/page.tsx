import type { Metadata } from "next";
import { WorkflowPage } from "@/components/operations/workflows";

export const metadata: Metadata = { title: "Create job" };

export default function Page() {
	return <WorkflowPage kind="job" />;
}
