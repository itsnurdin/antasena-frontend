"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import { metadataApi } from "@/lib/api";
import { productAnchor } from "@/lib/metadata-types";
import { MetadataNotice, MetadataRequestError, Unavailable } from "./metadata-notice";
import { DatasetLink } from "./relationships";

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
		return <output className="text-muted">Loading domains and products…</output>;
	if (query.isError)
		return (
			<MetadataRequestError
				title="Domains and products unavailable"
				error={query.error}
				retry={() => void query.refetch()}
			/>
		);
	const data = query.data;
	if (
		(data.status === "partial" && !data.domains.length) ||
		data.status === "unauthorized" ||
		data.status === "unavailable" ||
		(data.status === "not_configured" && data.source.includes("service"))
	)
		return (
			<section>
				<h1>Domains & products</h1>
				<MetadataNotice data={data} />
			</section>
		);
	return (
		<>
			<header className="flex flex-wrap justify-between gap-2">
				<div>
					<p className="eyebrow">CATALOG / OWNERSHIP</p>
					<h1 className="text-[28px]">Domains & data products</h1>
					<p className="mt-2 text-muted">
						Domain ownership and dataset collections declared for named consumers.
					</p>
				</div>
				<span className="inline-flex self-start rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
					{data.products.length} {data.products.length === 1 ? "product" : "products"}
				</span>
			</header>
			<MetadataNotice data={data} />
			{!data.domains.length && (
				<Unavailable
					title="No domains declared"
					message="Domain ownership and data products will appear when reviewed metadata is available."
				/>
			)}
			{data.domains.length > 0 && (
				<p className="text-2xl font-semibold tracking-tight">
					{data.domains.length} {data.domains.length === 1 ? "domain" : "domains"} ·{" "}
					{data.products.length}{" "}
					{data.products.length === 1 ? "data product" : "data products"}
				</p>
			)}
			<div className="grid min-w-0 gap-4 lg:grid-cols-2">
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
										className="rounded-lg border border-line bg-surface2 p-4 shadow-sm target:border-accent"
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
