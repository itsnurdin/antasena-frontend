import type { Metadata } from "next";
import { HomeView } from "@/components/workspace/home-view";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
	return <HomeView />;
}
