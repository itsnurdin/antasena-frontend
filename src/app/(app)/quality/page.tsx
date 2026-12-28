import type { Metadata } from "next";
import { Suspense } from "react";
import { QualityHeader, QualityView } from "@/components/governance/quality-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Data quality" };

export default function QualityPage() {
	// The filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<>
					<QualityHeader />
					<section className="panel">
						<div className="pb">
							<LoadingSkeleton label="Loading declared rules..." />
						</div>
					</section>
				</>
			}
		>
			<QualityView />
		</Suspense>
	);
}
