import type { Metadata } from "next";
import { GuidelinesView } from "@/components/reference/guidelines-view";

export const metadata: Metadata = { title: "Guidelines" };

export default function GuidelinesPage() {
	return <GuidelinesView />;
}
