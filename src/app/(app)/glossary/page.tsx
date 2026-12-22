import type { Metadata } from "next";
import { Suspense } from "react";
import { GlossaryView } from "@/components/metadata/glossary-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Glossary" };

export default function GlossaryPage() {
	return (
		<Suspense fallback={<LoadingSkeleton label="Loading glossary…" />}>
			<GlossaryView />
		</Suspense>
	);
}
