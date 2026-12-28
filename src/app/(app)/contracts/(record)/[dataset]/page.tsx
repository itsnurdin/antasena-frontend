import type { Metadata } from "next";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ dataset: string }>;
}): Promise<Metadata> {
	return { title: (await params).dataset };
}

/** The layout draws the list and the open record; this address only names the page. */
export default function Page() {
	return null;
}
