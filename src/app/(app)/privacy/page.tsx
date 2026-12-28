import type { Metadata } from "next";
import { Suspense } from "react";
import { PrivacyHeader, PrivacyView } from "@/components/governance/privacy-view";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Data privacy" };

export default function PrivacyPage() {
	// The open tab and the filters come from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<>
					<PrivacyHeader />
					<section className="panel">
						<div className="pb">
							<LoadingSkeleton label="Loading PII declarations..." />
						</div>
					</section>
				</>
			}
		>
			<PrivacyView />
		</Suspense>
	);
}
