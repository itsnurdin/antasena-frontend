import type { Metadata } from "next";
import { AuditPage } from "@/components/operations/workflows";

export const metadata: Metadata = { title: "Audit log" };

export default function Page() {
	return <AuditPage />;
}
