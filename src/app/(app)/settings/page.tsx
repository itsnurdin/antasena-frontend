import type { Metadata } from "next";
import { ProfilePage } from "@/components/operations/profile";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
	return <ProfilePage />;
}
