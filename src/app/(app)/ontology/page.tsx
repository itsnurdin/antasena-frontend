import type { Metadata } from "next";
import { Suspense } from "react";
import { OntologyView } from "@/components/ontology/ontology-view";

export const metadata: Metadata = { title: "Ontology" };

export default function OntologyPage() {
	return (
		<Suspense fallback={<p className="text-muted">Loading ontology…</p>}>
			<OntologyView />
		</Suspense>
	);
}
