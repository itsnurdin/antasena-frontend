import type { Metadata } from "next";
import { ContractDetailView } from "@/components/governance/contract-detail-view";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ dataset: string }>;
}): Promise<Metadata> {
	return { title: (await params).dataset };
}

export default async function ContractPage({ params }: { params: Promise<{ dataset: string }> }) {
	const { dataset } = await params;
	return <ContractDetailView dataset={dataset} />;
}
