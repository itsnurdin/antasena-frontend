import { DefinitionDetailView } from "@/components/governance/definition-detail-view";

export default async function TableDefinitionPage({
	params,
}: {
	params: Promise<{ tableId: string }>;
}) {
	const { tableId } = await params;
	return <DefinitionDetailView tableId={tableId} />;
}
