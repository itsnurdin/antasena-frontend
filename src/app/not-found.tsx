import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { SessionBoundary } from "@/components/operations/session-boundary";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that match no route. It renders outside the app layout, so it brings the shell. */
export default function NotFound() {
	return (
		<SessionBoundary>
			<AppShell>
				<div className="panel max-w-xl p-5">
					<p className="eyebrow">Error 404</p>
					<h1 className="mt-1 text-lg">Page not found</h1>
					<p className="mt-2 text-muted">
						Nothing is published at this address. Check the link, or start from one of
						these pages.
					</p>
					<div className="mt-4 flex flex-wrap gap-3">
						<Link href="/home" className="btn btn-primary">
							Go to Home
						</Link>
						<Link href="/catalog" className="btn">
							Browse the data catalog
						</Link>
					</div>
				</div>
			</AppShell>
		</SessionBoundary>
	);
}
