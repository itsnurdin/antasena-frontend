import type { Metadata } from "next";
import { Suspense } from "react";
import { OntologyView } from "@/components/ontology/ontology-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Ontology" };

export default function OntologyPage() {
	return (
		<Suspense fallback={<LoadingSkeleton label="Loading ontology…" />}>
			<OntologyView />
		</Suspense>
	);
}
