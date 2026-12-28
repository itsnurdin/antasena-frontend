import type { Metadata } from "next";
import { DefinitionDetailView } from "@/components/governance/definition-detail-view";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ tableId: string }>;
}): Promise<Metadata> {
	return { title: (await params).tableId };
}

export default async function TableDefinitionPage({
	params,
}: {
	params: Promise<{ tableId: string }>;
}) {
	const { tableId } = await params;
	return <DefinitionDetailView tableId={tableId} />;
}
