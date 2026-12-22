import type { Metadata } from "next";
import { Suspense } from "react";
import { DefinitionsHeader, DefinitionsView } from "@/components/governance/definitions-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Table definitions" };

export default function TablesPage() {
	// The filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<div className="flex flex-col gap-5">
					<DefinitionsHeader />
					<LoadingSkeleton label="Loading Morax definitions..." />
				</div>
			}
		>
			<DefinitionsView />
		</Suspense>
	);
}
