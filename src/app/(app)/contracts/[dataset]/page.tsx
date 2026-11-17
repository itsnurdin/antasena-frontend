import { ContractDetailView } from "@/components/governance/contract-detail-view";

export default async function ContractPage({ params }: { params: Promise<{ dataset: string }> }) {
	const { dataset } = await params;
	return <ContractDetailView dataset={dataset} />;
}
