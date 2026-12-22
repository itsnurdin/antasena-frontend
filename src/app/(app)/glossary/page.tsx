import type { Metadata } from "next";
import { Suspense } from "react";
import { GlossaryView } from "@/components/metadata/glossary-view";

export const metadata: Metadata = { title: "Glossary" };

export default function GlossaryPage() {
	return (
		<Suspense fallback={<p>Loading glossary…</p>}>
			<GlossaryView />
		</Suspense>
	);
}
