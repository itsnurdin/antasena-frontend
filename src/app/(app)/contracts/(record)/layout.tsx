import { type ReactNode, Suspense } from "react";
import { ContractsArea, ContractsHeader } from "@/components/governance/contracts-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

/** The whole page, above the records, so the list stays as it is while they change. */
export default function RecordLayout({ children }: { children: ReactNode }) {
	// The filters come from the address, which is only known in the browser.
	return (
		<>
			<Suspense
				fallback={
					<>
						<ContractsHeader />
						<section className="panel">
							<div className="pb">
								<LoadingSkeleton label="Loading data contracts..." />
							</div>
						</section>
					</>
				}
			>
				<ContractsArea />
			</Suspense>
			{children}
		</>
	);
}
