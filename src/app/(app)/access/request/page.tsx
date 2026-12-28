import type { Metadata } from "next";
import { AccessRequestPage } from "@/components/operations/access-request";

export const metadata: Metadata = { title: "Request access" };

export default function Page() {
	return <AccessRequestPage />;
}
