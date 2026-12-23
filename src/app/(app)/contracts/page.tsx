import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractsHeader, ContractsView } from "@/components/governance/contracts-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Data contracts" };

export default function ContractsPage() {
	// The filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<div className="flex flex-col gap-4">
					<ContractsHeader />
					<LoadingSkeleton label="Loading data contracts..." />
				</div>
			}
		>
			<ContractsView />
		</Suspense>
	);
}
