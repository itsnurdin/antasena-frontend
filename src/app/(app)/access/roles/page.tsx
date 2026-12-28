import type { Metadata } from "next";
import { Suspense } from "react";
import { PolicyPage, RolesHeader } from "@/components/operations/roles";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function Page() {
	// The open tab comes from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<>
					<RolesHeader />
					<section className="panel">
						<div className="pb">
							<LoadingSkeleton label="Loading policy…" />
						</div>
					</section>
				</>
			}
		>
			<PolicyPage />
		</Suspense>
	);
}
