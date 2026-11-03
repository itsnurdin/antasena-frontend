import { Suspense } from "react";
import { GlossaryView } from "@/components/metadata/glossary-view";
export default function GlossaryPage() {
	return (
		<Suspense fallback={<p>Loading glossary…</p>}>
			<GlossaryView />
		</Suspense>
	);
}
