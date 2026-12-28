import type { Metadata } from "next";
import { ReviewsPage } from "@/components/operations/change-requests";

export const metadata: Metadata = { title: "Change requests" };

export default function Page() {
	return <ReviewsPage />;
}
