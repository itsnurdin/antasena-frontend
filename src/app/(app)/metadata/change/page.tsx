import type { Metadata } from "next";
import { WorkflowPage } from "@/components/operations/workflows";

export const metadata: Metadata = { title: "Propose metadata change" };

export default function Page() {
	return <WorkflowPage kind="metadata" />;
}
