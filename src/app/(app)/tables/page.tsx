import type { Metadata } from "next";
import { DefinitionsView } from "@/components/governance/definitions-view";

export const metadata: Metadata = { title: "Table definitions" };

export default function TablesPage() {
	return <DefinitionsView />;
}
