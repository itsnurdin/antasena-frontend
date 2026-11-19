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
import { QualityTab } from "./quality-tab";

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
		enabled: tab !== "access",
	});
	if (tab === "access") {
		return (
			<section className="space-y-3">
				<Unavailable
					title="Access not configured"
					message="Antasena cannot verify your effective access to this dataset. Grant scopes, expiry and revocation are unavailable."
				/>
				<p className="text-sm text-muted">
					Request records track what was submitted. They do not grant access or confirm a
					downstream permission.
				</p>
				<Link href="/access/request" className="text-sm text-accent underline">
					Open dataset access requests
				</Link>
			</section>
		);
	}
	if (tab === "quality") {
		const enrichment = query.isError ? undefined : query.data;
		return (
			<div className="space-y-4">
				<QualityTab
					id={id}
					durin={
						enrichment?.status === "available" || enrichment?.status === "partial"
							? enrichment.contract
							: null
					}
				/>
				{query.isPending ? (
					<output className="text-muted">Loading supplemental metadata…</output>
				) : query.isError ||
					(enrichment && !["available", "partial"].includes(enrichment.status)) ? (
					<div className="rounded-md border border-line p-3">
						<output className="block">Supplemental metadata unavailable</output>
						<button
							type="button"
							className="underline"
							onClick={() => void query.refetch()}
						>
							Retry supplemental metadata
						</button>
					</div>
				) : enrichment?.status === "partial" ? (
					<output>Supplemental metadata is incomplete</output>
				) : null}
			</div>
		);
	}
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
		</div>
	);
}
