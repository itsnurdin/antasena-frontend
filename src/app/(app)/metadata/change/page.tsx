import type { Metadata } from "next";
import { MetadataChangePage } from "@/components/operations/metadata-change";

export const metadata: Metadata = { title: "Propose metadata change" };

export default function Page() {
	return <MetadataChangePage />;
}
