import type { Metadata } from "next";
import { ProductsView } from "@/components/metadata/products-view";

export const metadata: Metadata = { title: "Domains & products" };

export default function ProductsPage() {
	return <ProductsView />;
}
