import type { Metadata } from "next";
import { Suspense } from "react";
import { StreamsHeader, StreamsView } from "@/components/streams/streams-view";

export const metadata: Metadata = { title: "Streams" };

export default function StreamsPage() {
	// The tab and the open stream come from the address, which is only known in the browser.
	return (
		<Suspense fallback={<StreamsHeader />}>
			<StreamsView />
		</Suspense>
	);
}
