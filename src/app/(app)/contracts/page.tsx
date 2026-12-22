import type { Metadata } from "next";
import { ContractsView } from "@/components/governance/contracts-view";

export const metadata: Metadata = { title: "Data contracts" };

export default function ContractsPage() {
	return <ContractsView />;
}
