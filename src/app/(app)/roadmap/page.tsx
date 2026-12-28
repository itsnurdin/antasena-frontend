import type { Metadata } from "next";
import { RoadmapView } from "@/components/reference/roadmap-view";

export const metadata: Metadata = { title: "Roadmap" };

export default function RoadmapPage() {
	return <RoadmapView />;
}
