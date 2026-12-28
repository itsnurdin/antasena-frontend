"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { MetadataNotice, ReviewTags } from "@/components/metadata/metadata-notice";
import { Ownership } from "@/components/metadata/products-view";
import {
	domainTables,
	OtherNamespace,
	ontologyQuery,
	useMetadataScope,
} from "@/components/metadata/scope";
import { PageHead } from "@/components/portal/page-head";
import { Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import {
	type DataProduct,
	entityHref,
	type OntologyDomain,
	type OntologyResponse,
	productHref,
} from "@/lib/metadata-types";
import { EntityDetail } from "./entity-detail";
import { EntityGraph } from "./entity-graph";
import { EntitiesPanel, RelationsPanel, RepresentationsPanel } from "./ontology-tables";

export function OntologyHeader({
	data,
	count = 0,
	source,
}: {
	data?: OntologyResponse;
	/** Entities in the domains of the namespace. */
	count?: number;
	/** The file that declares the open domain. */
	source?: string;
}) {
	return (
		<PageHead
			title="Ontology"
			count={
				data?.status === "available"
					? { n: count, label: count === 1 ? "entity" : "entities" }
					: undefined
			}
			aside={
				data ? (
					<ReviewTags data={data}>
						{source ? <Tag tone="info">Source: {source}</Tag> : null}
					</ReviewTags>
				) : undefined
			}
		>
			The business entities of each domain, the tables that represent them (key and grain),
			and the relations between entities with their join columns. Declared in morax, published
			to Durin, also used by the ERD and the assistant.
		</PageHead>
	);
}

function Products({ domain, products }: { domain: string; products: DataProduct[] }) {
	return (
		<section className="panel" aria-label="Data products">
			<header>
				<h3 aria-level={2}>Data products of {domain}</h3>
				<Link href="/products" className="btn sm">
					All domains & products
				</Link>
			</header>
			<ul className="list">
				{products.map((product) => (
					<li
						key={product.id}
						className="border-b border-line px-[18px] py-2.5 last:border-0"
					>
						<Link href={productHref(product.id)} className="link">
							{product.name}
						</Link>
						{product.description ? (
							<span className="muted"> · {product.description}</span>
						) : null}
					</li>
				))}
			</ul>
		</section>
	);
}

function DomainView({
	domain,
	data,
	asked,
	onSelect,
}: {
	domain: OntologyDomain;
	data: OntologyResponse;
	/** The entity named in the address. */
	asked: string | null;
	onSelect: (id: string) => void;
}) {
	const entities = data.entities.filter((e) => e.domain === domain.id);
	const open = asked ? entities.find((e) => e.id === asked) : entities[0];
	const relationships = data.relationships.filter((r) => r.domain === domain.id);
	const products = data.products.filter((p) => p.domain === domain.id);
	const complete = data.status === "available";
	// The details are below the tables, so a choice brings them into view.
	useEffect(() => {
		if (!asked) return;
		const calm = window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
		document
			.getElementById("entity")
			?.scrollIntoView?.({ block: "start", behavior: calm ? "auto" : "smooth" });
	}, [asked]);
	return (
		<>
			<section className="panel" aria-label={`Entity graph: ${domain.id}`}>
				<header>
					<h3 aria-level={2}>Entity graph: {domain.id}</h3>
					<Ownership of={domain} />
					<button
						type="button"
						className="btn sm"
						onClick={() => sampleOnly(`Change to ${domain.source_path}`)}
					>
						Propose a change via MR
					</button>
				</header>
				<div className="pb">
					<EntityGraph
						domain={domain.id}
						complete={complete}
						entities={data.entities}
						relationships={relationships}
						selected={asked ? open?.id : undefined}
						onSelect={onSelect}
					/>
					<p className="muted mt-0.5">
						{domain.description ?? "This domain has no description."} Dashed boxes are
						entities owned by another domain.
					</p>
				</div>
			</section>
			<div className="grid2">
				<EntitiesPanel
					complete={complete}
					entities={entities}
					open={open?.id}
					asked={Boolean(asked)}
				/>
				<RepresentationsPanel complete={complete} entities={entities} />
			</div>
			<RelationsPanel
				complete={complete}
				relationships={relationships}
				entities={data.entities}
			/>
			{open ? (
				<EntityDetail key={open.id} entity={open} domain={domain} data={data} />
			) : asked ? (
				<section id="entity" className="panel">
					<output className="pb muted block">
						{data.status === "available"
							? "This entity is not declared in this domain."
							: "This entity is not in this response, which is incomplete."}
					</output>
				</section>
			) : null}
			{products.length ? <Products domain={domain.id} products={products} /> : null}
		</>
	);
}

export function OntologyView() {
	const params = useSearchParams();
	const router = useRouter();
	const scope = useMetadataScope();
	const query = useQuery(ontologyQuery);
	if (query.isPending)
		return (
			<>
				<OntologyHeader />
				<LoadingSkeleton label="Loading ontology…" />
			</>
		);
	if (query.isError)
		return (
			<>
				<OntologyHeader />
				<LoadError
					title="Unable to load the ontology"
					subject="the ontology"
					error={query.error}
					onRetry={() => void query.refetch()}
				/>
			</>
		);
	const data = query.data;
	if (
		(data.status === "partial" && !data.domains.length) ||
		data.status === "unauthorized" ||
		data.status === "unavailable" ||
		(data.status === "not_configured" && data.source.includes("service"))
	)
		return (
			<>
				<OntologyHeader />
				<MetadataNotice data={data} />
			</>
		);
	const asked = params.get("domain");
	const domains = data.domains.filter(
		(d) => d.id === asked || scope.inNamespace(domainTables(data, d.id)),
	);
	const current = asked ? domains.find((d) => d.id === asked) : domains[0];
	const shown = new Set(domains.map((d) => d.id));
	return (
		<>
			<OntologyHeader
				data={data}
				count={data.entities.filter((e) => shown.has(e.domain)).length}
				source={current?.source_path}
			/>
			<MetadataNotice data={data} tagged />
			{!data.domains.length ? (
				<section className="panel">
					<div className="pb muted">
						{data.status === "available"
							? "No entities have been declared yet."
							: "No entities in this response, which is incomplete."}{" "}
						They are added as reviewed specifications in Morax, and appear here
						afterwards.
					</div>
				</section>
			) : !domains.length && !asked ? (
				<OtherNamespace
					what="entity"
					complete={data.status === "available"}
					scope={scope}
					elsewhere={data.domains.map((d) => domainTables(data, d.id))}
				/>
			) : (
				<>
					{/* One domain needs no choice. */}
					{domains.length > 1 || !current ? (
						// biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form.
						<div className="chips" role="group" aria-label="Domain">
							{domains.map((d) => (
								<button
									key={d.id}
									type="button"
									className="chip"
									aria-pressed={d === current}
									onClick={() =>
										router.replace(
											`/ontology?domain=${encodeURIComponent(d.id)}`,
											{ scroll: false },
										)
									}
								>
									{d.id}
								</button>
							))}
						</div>
					) : null}
					{current ? (
						<DomainView
							key={current.id}
							domain={current}
							data={data}
							asked={params.get("entity")}
							onSelect={(id) => {
								const entity = data.entities.find((e) => e.id === id);
								if (entity) router.replace(entityHref(entity), { scroll: false });
							}}
						/>
					) : (
						<section className="panel">
							<output className="pb muted block">
								{data.status === "available"
									? "This domain is not declared."
									: "This domain is not in this response, which is incomplete."}
							</output>
						</section>
					)}
				</>
			)}
		</>
	);
}
