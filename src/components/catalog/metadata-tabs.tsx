"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment } from "react";
import { JobLink } from "@/components/jobs/job-link";
import {
	MetadataNotice,
	MetadataRequestError,
	Unavailable,
} from "@/components/metadata/metadata-notice";
import { Relationships } from "@/components/metadata/relationships";
import { EntityGraph } from "@/components/ontology/entity-graph";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { metadataApi } from "@/lib/api";
import { drawable } from "@/lib/entity-layout";
import { type DatasetMetadata, entityHref, productHref } from "@/lib/metadata-types";
import type { CatalogEntry } from "@/lib/types";
import { QualityTab } from "./quality-tab";

/** A label and its value. `null` means nothing is declared, so the label is listed as missing. */
type Fact = [label: string, value: React.ReactNode];

function entryFacts(entry: CatalogEntry): Fact[] {
	return [
		["Namespace", entry.namespace || null],
		["Tier", entry.tier || null],
		["Owner", entry.owner || null],
		["Classification", entry.pii_classification ?? null],
		["Produced by", entry.producer ? <JobLink key="producer" id={entry.producer} /> : null],
		[
			"Observed storage",
			entry.live.exists
				? "Found in connected ClickHouse"
				: "Live storage unavailable or table not found",
		],
		[
			entry.source_path.startsWith("metadata-service:") ? "Metadata source" : "Spec",
			<span key="source" className="break-all">
				{entry.source_path}
			</span>,
		],
	];
}

function links<T>(
	items: T[],
	link: (item: T) => { key: string; href: string; label: string },
): React.ReactNode {
	if (!items.length) return null;
	return items.map((item) => {
		const { key, href, label } = link(item);
		return (
			<Link key={key} href={href} className="mr-2 link">
				{label}
			</Link>
		);
	});
}

function semanticFacts(data: DatasetMetadata): Fact[] {
	const { contract } = data;
	const facts: Fact[] = [
		["Domain", data.domain ?? null],
		["Steward", data.steward ?? null],
		[
			"Ontology entities",
			links(data.entities, (e) => ({ key: e.id, href: entityHref(e), label: e.name })),
		],
		[
			"Data products",
			links(data.products, (p) => ({ key: p.id, href: productHref(p.id), label: p.name })),
		],
		[
			"Business terms",
			links(data.glossary_terms, (t) => ({
				key: t.id,
				href: `/glossary?term=${encodeURIComponent(t.id)}`,
				label: t.name,
			})),
		],
		[
			"Contract",
			contract ? `${contract.version} · ${contract.status ?? "status not declared"}` : null,
		],
	];
	if (contract) {
		facts.push(
			["Contract guarantees", contractValues(contract.guarantees)],
			["Contract consumers", contractValues(contract.consumers)],
		);
	}
	facts.push([
		"Freshness",
		contract?.sla && Object.keys(contract.sla).length ? (
			<ScrollArea key="sla" as="pre" label="Declared SLA" className="font-mono text-xs">
				{JSON.stringify(contract.sla, null, 2)}
			</ScrollArea>
		) : (
			"SLA not declared; freshness has not been measured"
		),
	]);
	return facts;
}

export function OverviewTab({ entry }: { entry: CatalogEntry }) {
	const metadata = useQuery({
		queryKey: ["dataset-metadata", entry.id],
		queryFn: () => metadataApi.dataset(entry.id),
	});
	const data = metadata.isError ? undefined : metadata.data;
	// The description is not repeated here: the header above the tabs already shows it.
	const own = entryFacts(entry);
	const semantic = data ? semanticFacts(data) : [];
	const facts = [...own, ...semantic];
	// An unavailable response says nothing about what is declared.
	const missing = [...own, ...(data?.status === "available" ? semantic : [])]
		.filter(([, value]) => value === null)
		.map(([label]) => label);
	return (
		<div className="space-y-4">
			{/* The draft or preview notice comes before the values it qualifies. */}
			{data && <MetadataNotice data={data} />}
			<dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
				{facts
					.filter(([, value]) => value !== null)
					.map(([label, value]) => (
						<Fragment key={label}>
							<dt className="text-muted">{label}</dt>
							<dd className="min-w-0 break-words">{value}</dd>
						</Fragment>
					))}
			</dl>
			{/* Waits for the metadata, so the list does not change under the reader. */}
			{!metadata.isPending && missing.length > 0 && (
				<p className="border-t border-line pt-3 text-xs text-muted">
					<span className="font-semibold">Not declared:</span> {missing.join(", ")}
				</p>
			)}
			{metadata.isPending && <LoadingSkeleton label="Loading semantic metadata…" />}
			{metadata.isError && (
				<MetadataRequestError
					inPanel
					title="Semantic metadata unavailable"
					error={metadata.error}
					retry={() => void metadata.refetch()}
				/>
			)}
		</div>
	);
}

function contractValues(values: unknown[]): React.ReactNode {
	if (!values.length) return null;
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
				<Link href="/access/request" className="text-sm link">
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
						<button type="button" className="link" onClick={() => void query.refetch()}>
							Retry supplemental metadata
						</button>
					</div>
				) : enrichment?.status === "partial" ? (
					<output>Supplemental metadata is incomplete</output>
				) : null}
			</div>
		);
	}
	if (query.isPending) return <LoadingSkeleton label="Loading metadata…" />;
	if (query.isError)
		return (
			<MetadataRequestError
				inPanel
				title="Metadata unavailable"
				error={query.error}
				message="This metadata could not be read. Existing columns, lineage and drift remain available."
				retry={() => void query.refetch()}
			/>
		);
	const data = query.data;
	const related = [...data.entities, ...(data.related_entities ?? [])];
	if (tab === "erd")
		return (
			<div className="space-y-4">
				<MetadataNotice data={data} />
				{data.entities.length ? (
					<>
						<ul className="space-y-2">
							{data.entities.map((e) => (
								<li key={e.id}>
									{e.canonical_table === data.table_id
										? "This is the table to use for "
										: "This table is another form of "}
									<Link href={entityHref(e)} className="link font-semibold">
										{e.name}
									</Link>
									{e.grain ? (
										<p className="text-xs text-muted">{e.grain}</p>
									) : null}
								</li>
							))}
						</ul>
						{drawable(related, data.relationships).length ? (
							<EntityGraph
								entities={related}
								relationships={data.relationships}
								onSelect={(entityId) => {
									const e = related.find((x) => x.id === entityId);
									if (e) router.push(entityHref(e));
								}}
							/>
						) : null}
					</>
				) : (
					<Unavailable
						title="No ontology mapping"
						message="This dataset has no validated entity mapping. Relationships below show only what is explicitly declared in Morax."
					/>
				)}
				<Relationships rows={data.relationships} />
				<p className="text-xs text-muted">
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
