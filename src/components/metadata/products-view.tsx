"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { Ico } from "@/components/portal/ico";
import { PageHead } from "@/components/portal/page-head";
import { Tag } from "@/components/portal/tag";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import {
	type DataProduct,
	type OntologyDomain,
	type OntologyResponse,
	productAnchor,
} from "@/lib/metadata-types";
import { MetadataNotice, MetadataRequestError, ReviewTags, Unavailable } from "./metadata-notice";
import { DatasetLink } from "./relationships";
import { domainTables, OtherNamespace, ontologyQuery, useMetadataScope } from "./scope";

function ProductsHeader({
	data,
	domains = [],
}: {
	data?: OntologyResponse;
	domains?: OntologyDomain[];
}) {
	const shown = new Set(domains.map((domain) => domain.id));
	const products = data?.products.filter((product) => shown.has(product.domain)).length ?? 0;
	const complete = data?.status === "available";
	return (
		<PageHead
			title="Domains & data products"
			count={
				complete
					? { n: domains.length, label: domains.length === 1 ? "domain" : "domains" }
					: undefined
			}
			aside={
				data ? (
					<ReviewTags data={data}>
						{complete ? (
							<Tag tone="info">
								{products} {products === 1 ? "data product" : "data products"}
							</Tag>
						) : null}
					</ReviewTags>
				) : undefined
			}
		>
			A domain owns data; a data product is a set of tables maintained for particular
			consumers. Both are declared in the <span className="mono">about</span> block of each
			domain's ontology file.
		</PageHead>
	);
}

/** "owner a · steward b", each said to be missing when it is. */
export function Ownership({ of }: { of: Pick<OntologyDomain, "owner" | "steward"> }) {
	return (
		<span className="muted wrap-anywhere">
			owner {of.owner ?? "not declared"} · steward {of.steward ?? "not declared"}
		</span>
	);
}

function Product({
	product,
	domain,
	complete,
}: {
	product: DataProduct;
	domain: OntologyDomain;
	complete: boolean;
}) {
	const own = product.owner !== domain.owner || product.steward !== domain.steward;
	return (
		<article
			id={productAnchor(product.id)}
			className="grid gap-1.5 rounded-[4px] border border-line px-3 py-2.5 target:border-accent"
		>
			<h4 aria-level={3} className="font-semibold">
				{product.name}
			</h4>
			<span className="muted">{product.description ?? "No description declared."}</span>
			{own ? <Ownership of={product} /> : null}
			{product.tables.length ? (
				<div className="chips">
					{product.tables.map((id) => (
						<DatasetLink key={id} id={id} className="chip mono" />
					))}
				</div>
			) : (
				<span className="muted">No verified dataset references available.</span>
			)}
			{product.consumers.length ? (
				<div className="chips">
					{product.consumers.map((consumer) => (
						<Tag key={consumer} tone="info">
							{consumer}
						</Tag>
					))}
				</div>
			) : (
				<span className="muted">
					External consumers: {complete ? "none declared" : "none in this response"}
				</span>
			)}
		</article>
	);
}

function Domain({
	domain,
	products,
	complete,
}: {
	domain: OntologyDomain;
	products: DataProduct[];
	/** Only a complete response can show that something is not declared. */
	complete: boolean;
}) {
	return (
		<section className="panel" aria-label={`Domain ${domain.id}`}>
			<header>
				<span className="tile">
					<Ico name="products" />
				</span>
				<h3 aria-level={2}>{domain.id}</h3>
				<Ownership of={domain} />
				<Link
					className="btn sm"
					href={`/ontology?domain=${encodeURIComponent(domain.id)}`}
					aria-label={`Ontology of ${domain.id}`}
				>
					Ontology
				</Link>
			</header>
			<div className="pb grid gap-2.5">
				<p className="muted">{domain.description ?? "No description declared."}</p>
				{products.map((product) => (
					<Product
						key={product.id}
						product={product}
						domain={domain}
						complete={complete}
					/>
				))}
				{products.length ? null : (
					<p className="muted">
						{complete
							? "No data products declared for this domain."
							: "No data products in this response, which is incomplete."}
					</p>
				)}
			</div>
		</section>
	);
}

const onHash = (changed: () => void) => {
	window.addEventListener("hashchange", changed);
	return () => window.removeEventListener("hashchange", changed);
};

/** The element the address points at. */
function useHash(): string {
	const hash = useSyncExternalStore(
		onHash,
		() => window.location.hash.slice(1),
		() => "",
	);
	try {
		return decodeURIComponent(hash);
	} catch (error) {
		if (error instanceof URIError) return "";
		throw error;
	}
}

export function ProductsView() {
	const query = useQuery(ontologyQuery);
	const scope = useMetadataScope();
	const target = useHash();
	const linked = query.data?.products.find((p) => productAnchor(p.id) === target)?.domain;
	const domains = (query.data?.domains ?? []).filter(
		// A link to a product opens it, whatever the namespace.
		(d) => d.id === linked || scope.inNamespace(domainTables(query.data, d.id)),
	);
	const shown = domains.length;
	// Again when the namespace is known, since the domains above it can go.
	useEffect(() => {
		if (target && shown) document.getElementById(target)?.scrollIntoView?.();
	}, [target, shown]);
	if (query.isPending)
		return (
			<>
				<ProductsHeader />
				<LoadingSkeleton label="Loading domains and products…" />
			</>
		);
	if (query.isError)
		return (
			<>
				<ProductsHeader />
				<MetadataRequestError
					title="Domains and products unavailable"
					error={query.error}
					retry={() => void query.refetch()}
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
				<ProductsHeader />
				<MetadataNotice data={data} />
			</>
		);
	return (
		<>
			<ProductsHeader data={data} domains={domains} />
			<MetadataNotice data={data} tagged />
			{data.domains.length ? null : (
				<Unavailable
					title={
						data.status === "available"
							? "No domains declared"
							: "No domains in this response"
					}
					message="Domain ownership and data products will appear when reviewed metadata is available."
				/>
			)}
			{domains.length ? (
				<>
					<div className="grid2">
						{domains.map((domain) => (
							<Domain
								key={domain.id}
								domain={domain}
								products={data.products.filter((p) => p.domain === domain.id)}
								complete={data.status === "available"}
							/>
						))}
					</div>
					<p className="muted">
						External consumers (Metabase, Alertmanager) are written by hand; internal
						consumers are derived from jobs and SQL. No freshness, popularity or access
						is inferred here.
					</p>
				</>
			) : data.domains.length ? (
				<OtherNamespace
					what="domain"
					complete={data.status === "available"}
					scope={scope}
					elsewhere={data.domains.map((domain) => domainTables(data, domain.id))}
				/>
			) : null}
		</>
	);
}
