import type { Metadata } from "next";
import { PolicyPage } from "@/components/operations/profile";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function Page() {
	return <PolicyPage />;
}
