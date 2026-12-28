import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilePage, SettingsHeader } from "@/components/operations/profile";
import { LoadingSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
	// The open tab comes from the address, which is only known in the browser.
	return (
		<Suspense
			fallback={
				<>
					<SettingsHeader />
					<section className="panel">
						<div className="pb">
							<LoadingSkeleton label="Loading session…" />
						</div>
					</section>
				</>
			}
		>
			<ProfilePage />
		</Suspense>
	);
}
