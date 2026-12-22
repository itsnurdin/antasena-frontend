import type { Metadata } from "next";
import { WorkflowPage } from "@/components/operations/workflows";

export const metadata: Metadata = { title: "Request access" };

export default function Page() {
	return <WorkflowPage kind="access" />;
}
