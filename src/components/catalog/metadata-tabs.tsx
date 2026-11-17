"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	MetadataNotice,
	MetadataRequestError,
	Unavailable,
} from "@/components/metadata/metadata-notice";
import { Relationships } from "@/components/metadata/relationships";
import { EntityGraph } from "@/components/ontology/entity-graph";
import { metadataApi } from "@/lib/api";
import { type DatasetMetadata, entityHref, productHref } from "@/lib/metadata-types";
import type { CatalogEntry } from "@/lib/types";

export function OverviewTab({ entry }: { entry: CatalogEntry }) {
	const metadata = useQuery({
		queryKey: ["dataset-metadata", entry.id],
		queryFn: () => metadataApi.dataset(entry.id),
	});
	return (
		<div className="space-y-4">
			<dl className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-[140px_minmax(0,1fr)] [&>dd]:min-w-0 [&>dd]:break-words rounded-md border border-line p-3 text-[12.5px]">
				<dt className="text-muted">Description</dt>
				<dd>{entry.description || "Not declared"}</dd>
				<dt className="text-muted">Namespace / tier</dt>
				<dd>
					{entry.namespace || "Not declared"} / {entry.tier || "Not declared"}
				</dd>
				<dt className="text-muted">Owner</dt>
				<dd>{entry.owner || "Not declared"}</dd>
				<dt className="text-muted">Classification</dt>
				<dd>{entry.pii_classification ?? "Not declared"}</dd>
				<dt className="text-muted">Produced by</dt>
				<dd className="break-all font-mono text-[11px]">
					{entry.producer ?? "No producer mapping supplied"}
				</dd>
				<dt className="text-muted">Observed storage</dt>
				<dd>
					{entry.live.exists
						? "Found in connected ClickHouse"
						: "Live storage unavailable or table not found"}
				</dd>
				<dt className="text-muted">
					{entry.source_path.startsWith("metadata-service:") ? "Metadata source" : "Spec"}
				</dt>
				<dd className="break-all font-mono text-[11px]">{entry.source_path}</dd>
			</dl>
			{metadata.isPending && (
				<output className="text-muted">Loading semantic metadata…</output>
			)}
			{metadata.isError && (
				<MetadataRequestError
					title="Semantic metadata unavailable"
					error={metadata.error}
					retry={() => void metadata.refetch()}
				/>
			)}
			{!metadata.isError && metadata.data && (
				<>
					<MetadataNotice data={metadata.data} />
					<SemanticOverview data={metadata.data} />
				</>
			)}
		</div>
	);
}

function SemanticOverview({ data }: { data: DatasetMetadata }) {
	return (
		<dl className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-[140px_minmax(0,1fr)] [&>dd]:min-w-0 [&>dd]:break-words text-[12.5px]">
			<dt className="text-muted">Domain / steward</dt>
			<dd>
				{data.domain ?? "Not declared"} / {data.steward ?? "Not declared"}
			</dd>
			<dt className="text-muted">Ontology entities</dt>
			<dd>
				{data.entities.length
					? data.entities.map((e) => (
							<Link
								key={e.id}
								href={entityHref(e)}
								className="mr-2 text-accent underline underline-offset-4"
							>
								{e.name}
							</Link>
						))
					: "Not mapped"}
			</dd>
			<dt className="text-muted">Data products</dt>
			<dd>
				{data.products.length
					? data.products.map((p) => (
							<Link
								key={p.id}
								href={productHref(p.id)}
								className="mr-2 text-accent underline"
							>
								{p.name}
							</Link>
						))
					: "Not declared"}
			</dd>
			<dt className="text-muted">Business terms</dt>
			<dd>
				{data.glossary_terms.length
					? data.glossary_terms.map((t) => (
							<Link
								key={t.id}
								href={`/glossary?term=${encodeURIComponent(t.id)}`}
								className="mr-2 text-accent underline"
							>
								{t.name}
							</Link>
						))
					: "Not declared"}
			</dd>
			<dt className="text-muted">Contract</dt>
			<dd>
				{data.contract
					? `${data.contract.version} · ${data.contract.status ?? "status not declared"}`
					: "Not declared"}
			</dd>
			{data.contract && (
				<>
					<dt className="text-muted">Contract guarantees</dt>
					<dd>
						<ContractValues values={data.contract.guarantees} />
					</dd>
					<dt className="text-muted">Contract consumers</dt>
					<dd>
						<ContractValues values={data.contract.consumers} />
					</dd>
				</>
			)}
			<dt className="text-muted">Freshness</dt>
			<dd>
				{data.contract?.sla && Object.keys(data.contract.sla).length ? (
					<pre className="overflow-x-auto font-mono text-[11px]">
						{JSON.stringify(data.contract.sla, null, 2)}
					</pre>
				) : (
					"SLA not declared; freshness has not been measured"
				)}
			</dd>
		</dl>
	);
}

function ContractValues({ values }: { values: unknown[] }) {
	if (!values.length) return "None declared";
	const labels = values.map((value) =>
		typeof value === "string" ? value : JSON.stringify(value),
	);
	return (
		<ul className="list-disc pl-4">
			{labels.map((label, index) => (
				<li key={`${index}:${label}`}>{label}</li>
			))}
		</ul>
	);
}

export function CatalogMetadataTab({
	id,
	tab,
}: {
	id: string;
	tab: "erd" | "quality" | "usage" | "access";
}) {
	const router = useRouter();
	const query = useQuery({
		queryKey: ["dataset-metadata", id],
		queryFn: () => metadataApi.dataset(id),
	});
	if (query.isPending) return <output className="text-muted">Loading metadata…</output>;
	if (query.isError)
		return (
			<Unavailable
				title="Metadata unavailable"
				message="The metadata API could not be reached. Existing columns, lineage and drift remain available."
			/>
		);
	const data = query.data;
	if (tab === "erd")
		return (
			<div className="space-y-4">
				<MetadataNotice data={data} />
				{data.entities.length ? (
					<>
						<div className="flex flex-wrap gap-2">
							{data.entities.map((e) => (
								<Link
									href={entityHref(e)}
									key={e.id}
									className="text-accent underline"
								>
									{e.name} · view domain ontology
								</Link>
							))}
						</div>
						<EntityGraph
							entities={[...data.entities, ...(data.related_entities ?? [])]}
							relationships={data.relationships}
							onSelect={(entityId) => {
								const e = [...data.entities, ...(data.related_entities ?? [])].find(
									(x) => x.id === entityId,
								);
								if (e) router.push(entityHref(e));
							}}
						/>
					</>
				) : (
					<Unavailable
						title="No ontology mapping"
						message="This dataset has no validated entity mapping. Relationships below show only what is explicitly declared in Morax."
					/>
				)}
				<Relationships rows={data.relationships} />
				<p className="text-[11px] text-muted">
					Business relationships are distinct from transformation lineage. No joins are
					inferred.
				</p>
			</div>
		);
	const capability = data[tab];
	return (
		<div className="space-y-4">
			<Unavailable
				title={`${tab[0].toUpperCase() + tab.slice(1)} not configured`}
				message={capability.message}
			/>
			{tab === "quality" && data.contract && (
				<section>
					<h3>Declared quality configuration</h3>
					<p className="my-2 text-muted">
						The contract supplies these definitions. Execution results are unavailable.
					</p>
					<h4>Contract guarantees</h4>
					<ContractValues values={data.contract.guarantees} />
					<h4 className="mt-3">Declared SLA</h4>
					{Object.keys(data.contract.sla).length ? (
						<pre className="overflow-x-auto text-[11px]">
							{JSON.stringify(data.contract.sla, null, 2)}
						</pre>
					) : (
						<p>None declared</p>
					)}
					<h4 className="mt-3">Quality rules</h4>
					<pre className="overflow-x-auto rounded-md bg-code-bg p-3 text-[11px] text-code-ink">
						{JSON.stringify(data.contract.quality, null, 2)}
					</pre>
				</section>
			)}
		</div>
	);
}
