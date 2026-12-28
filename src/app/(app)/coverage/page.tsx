import type { Metadata } from "next";
import { CoverageView } from "@/components/reference/coverage-view";

export const metadata: Metadata = { title: "Coverage" };

export default function CoveragePage() {
	return <CoverageView />;
}
