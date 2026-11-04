import { ReviewsPage } from "@/components/operations/workflows";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	return <ReviewsPage key={id} requestId={id} />;
}
