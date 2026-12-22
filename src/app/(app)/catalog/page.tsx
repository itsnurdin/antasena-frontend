import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogView } from "@/components/catalog/catalog-view";

export const metadata: Metadata = { title: "Data catalog" };

export default function CatalogPage() {
	return (
		<Suspense fallback={<p className="text-muted">Loading…</p>}>
			<CatalogView />
		</Suspense>
	);
}
