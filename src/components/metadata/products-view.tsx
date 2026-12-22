"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { metadataApi } from "@/lib/api";
import { productAnchor } from "@/lib/metadata-types";
import { MetadataNotice, MetadataRequestError, Unavailable } from "./metadata-notice";
import { DatasetLink } from "./relationships";

function ProductsHeader({ aside }: { aside?: React.ReactNode }) {
	return (
		<PageTitle eyebrow="CATALOG / OWNERSHIP" title="Domains & data products" aside={aside}>
			<p>Domain ownership and dataset collections declared for named consumers.</p>
		</PageTitle>
	);
}

export function ProductsView() {
	const query = useQuery({ queryKey: ["ontology"], queryFn: () => metadataApi.ontology() });
	useEffect(() => {
		if (!query.data || query.isError) return;
		const hash = window.location.hash.slice(1);
		if (!hash) return;
		try {
			document.getElementById(decodeURIComponent(hash))?.scrollIntoView?.();
		} catch (error) {
			if (!(error instanceof URIError)) throw error;
		}
	}, [query.data, query.isError]);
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
			<ProductsHeader
				aside={
					<span className="inline-flex rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
						{data.domains.length} {data.domains.length === 1 ? "domain" : "domains"} ·{" "}
						{data.products.length}{" "}
						{data.products.length === 1 ? "data product" : "data products"}
					</span>
				}
			/>
			<MetadataNotice data={data} />
			{!data.domains.length && (
				<Unavailable
					title="No domains declared"
					message="Domain ownership and data products will appear when reviewed metadata is available."
				/>
			)}
			<div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-4">
				{data.domains.map((d) => (
					<section key={d.id} className="metadata-panel min-w-0 break-words">
						<header>
							<div>
								<h2>{d.id}</h2>
								<p className="mt-1 text-xs text-muted">
									Owner: {d.owner ?? "not declared"} · Steward:{" "}
									{d.steward ?? "not declared"}
								</p>
							</div>
							<Link
								className="inline-flex min-h-11 items-center text-accent underline"
								href={`/ontology?domain=${encodeURIComponent(d.id)}`}
							>
								Ontology
							</Link>
						</header>
						<div className="p-3 space-y-3">
							<p className="text-muted">
								{d.description ?? "No description declared."}
							</p>
							{data.products
								.filter((p) => p.domain === d.id)
								.map((p) => (
									<article
										key={p.id}
										id={productAnchor(p.id)}
										className="rounded-md border border-line bg-surface2 p-4 shadow-sm target:border-accent"
									>
										<h3>{p.name}</h3>
										<p className="text-xs text-muted">
											Owner: {p.owner ?? "not declared"} · Steward:{" "}
											{p.steward ?? "not declared"}
										</p>
										<p className="mt-1 text-muted">
											{p.description ?? "No description declared."}
										</p>
										<div className="my-3 flex flex-col gap-1">
											{p.tables.length ? (
												p.tables.map((id) => (
													<DatasetLink key={id} id={id} />
												))
											) : (
												<p className="text-muted">
													No verified dataset references available.
												</p>
											)}
										</div>
										<p className="text-xs text-muted">
											External consumers:{" "}
											{p.consumers.join(", ") || "none declared"}
										</p>
									</article>
								))}
							{!data.products.some((p) => p.domain === d.id) && (
								<p className="text-muted">
									No data products declared for this domain.
								</p>
							)}
						</div>
					</section>
				))}
			</div>
			<p className="text-xs text-muted">
				Definitions are read-only. No operational freshness, popularity or access grants are
				inferred.
			</p>
		</>
	);
}
