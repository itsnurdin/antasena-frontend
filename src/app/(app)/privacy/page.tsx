import type { Metadata } from "next";
import { PrivacyView } from "@/components/governance/privacy-view";

export const metadata: Metadata = { title: "Data privacy" };

export default function PrivacyPage() {
	return <PrivacyView />;
}
