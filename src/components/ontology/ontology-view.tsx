"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Tag } from "@/components/catalog/badges";
import { MetadataNotice } from "@/components/metadata/metadata-notice";
import { DatasetLink, Relationships } from "@/components/metadata/relationships";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { metadataApi } from "@/lib/api";
import { drawable } from "@/lib/entity-layout";
import { entityHref, productHref } from "@/lib/metadata-types";
import { EntityDetail } from "./entity-detail";
import { EntityGraph } from "./entity-graph";

export function OntologyHeader() {
	return (
		<PageTitle eyebrow="CATALOG" title="Ontology">
			<p>
				The business things our data describes, called entities. For each one: which table
				to use, what one row means, and what it connects to.
			</p>
		</PageTitle>
	);
}

export function OntologyView() {
	const params = useSearchParams();
	const router = useRouter();
	const query = useQuery({ queryKey: ["ontology"], queryFn: () => metadataApi.ontology() });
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
				<div role="alert">
					<p className="text-bad">
						{accessDeniedMessage(query.error, "the ontology") ??
							`Could not load ontology: ${query.error.message}`}
					</p>
					{isRetryable(query.error) && (
						<button
							type="button"
							onClick={() => query.refetch()}
							className="mt-2 min-h-11 rounded-md border border-line px-4 text-accent hover:border-accent"
						>
							Retry
						</button>
					)}
				</div>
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
	const domain = params.get("domain") ?? data.domains[0]?.id;
	const current = data.domains.find((d) => d.id === domain);
	const entities = data.entities.filter((e) => e.domain === domain);
	const selected =
		entities.find((e) => e.id === params.get("entity")) ??
		(params.get("entity") ? undefined : entities[0]);
	const relationships = data.relationships.filter((r) => r.domain === domain);
	const neighboring = new Set(
		relationships.flatMap((r) => [r.source_entity, r.target_entity]).filter(Boolean),
	);
	const edges = drawable(data.entities, relationships);
	const products = data.products.filter((p) => p.domain === domain);
	const selectEntity = (id: string) => {
		const entity = data.entities.find((e) => e.id === id);
		if (entity) router.replace(entityHref(entity), { scroll: false });
	};
	if (!data.domains.length)
		return (
			<>
				<OntologyHeader />
				<MetadataNotice data={data} />
				<section className="rounded-lg border border-dashed border-line p-8 text-muted">
					No entities have been declared yet. They are added as reviewed specifications in
					Morax, and appear here afterwards.
				</section>
			</>
		);
	return (
		<>
			<OntologyHeader />
			<MetadataNotice data={data} />
			{/* One domain needs no choice. */}
			{data.domains.length > 1 || !current ? (
				<div className="flex flex-wrap items-center gap-2">
					<label htmlFor="ontology-domain" className="font-semibold">
						Domain
					</label>
					<select
						id="ontology-domain"
						value={domain ?? ""}
						onChange={(e) =>
							router.replace(
								`/ontology?domain=${encodeURIComponent(e.target.value)}`,
								{ scroll: false },
							)
						}
						className="min-h-10 rounded-md border border-line bg-surface px-3"
					>
						{!current && <option value={domain}>Unknown domain</option>}
						{data.domains.map((d) => (
							<option key={d.id} value={d.id}>
								{d.id}
							</option>
						))}
					</select>
				</div>
			) : null}
			{!current ? (
				<output>This domain is not declared.</output>
			) : (
				<>
					<div>
						<p>
							<b>{current.id}</b>
							{current.description ? ` · ${current.description}` : ""}
						</p>
						<p className="text-xs text-muted">
							{current.owner || current.steward
								? [
										current.owner && `Owner: ${current.owner}`,
										current.steward && `Steward: ${current.steward}`,
									]
										.filter(Boolean)
										.join(" · ")
								: "This domain lists no owner or steward. The owner of a table is in the catalog."}
						</p>
					</div>
					<div
						className={`grid min-w-0 items-start gap-4 ${entities.length > 1 ? "grid-cols-[minmax(0,3fr)_minmax(0,8fr)] max-[1100px]:grid-cols-1" : ""}`}
					>
						{entities.length > 1 ? (
							<nav aria-label="Entities" className="metadata-panel">
								<header>
									<h2>Entities</h2>
									<Tag>{entities.length}</Tag>
								</header>
								<ul className="max-h-[60dvh] overflow-y-auto p-1.5">
									{entities.map((e) => (
										<li key={e.id}>
											<Link
												href={entityHref(e)}
												scroll={false}
												aria-label={
													e.state === "unresolved"
														? `${e.name}, unresolved`
														: e.name
												}
												aria-current={
													selected?.id === e.id ? "true" : undefined
												}
												className={`block rounded-md px-2.5 py-2 hover:bg-surface2 ${selected?.id === e.id ? "bg-accent-soft" : ""}`}
											>
												<span className="flex items-center gap-2 font-semibold">
													{e.name}
													{e.state === "unresolved" ? (
														<Tag tone="warn">Unresolved</Tag>
													) : null}
												</span>
												{e.grain ? (
													<span className="block truncate text-xs text-muted">
														{e.grain}
													</span>
												) : null}
											</Link>
										</li>
									))}
								</ul>
							</nav>
						) : null}
						{selected ? (
							<EntityDetail
								key={selected.id}
								entity={selected}
								domain={current}
								data={data}
							/>
						) : (
							<output className="text-muted">
								{params.get("entity")
									? "This entity is not declared in this domain."
									: "This domain has no entities yet."}
							</output>
						)}
					</div>
					{edges.length ? (
						<section aria-labelledby="ontology-map" className="flex flex-col gap-2">
							<h2 id="ontology-map" className="text-[15px]">
								How they connect
							</h2>
							<EntityGraph
								entities={data.entities.filter((e) => neighboring.has(e.id))}
								relationships={edges}
								selected={selected?.id}
								onSelect={selectEntity}
							/>
						</section>
					) : null}
					{relationships.length ? (
						<section className="metadata-panel">
							<header>
								<h2>All relationships in {current.id}</h2>
								<Tag>{relationships.length}</Tag>
							</header>
							<Relationships rows={relationships} />
						</section>
					) : null}
					{products.length ? (
						<section className="metadata-panel">
							<header>
								<h2>Data products</h2>
								<Link href="/products" className="link">
									All domains & products
								</Link>
							</header>
							<div className="grid gap-3 p-3 sm:grid-cols-2">
								{products.map((p) => (
									<article
										key={p.id}
										className="rounded-md border border-line p-3"
									>
										<h3>
											<Link href={productHref(p.id)} className="link">
												{p.name}
											</Link>
										</h3>
										{p.description ? (
											<p className="mt-1 text-muted">{p.description}</p>
										) : null}
										<div className="mt-2 flex flex-col gap-1">
											{p.tables.map((id) => (
												<DatasetLink key={id} id={id} />
											))}
										</div>
									</article>
								))}
							</div>
						</section>
					) : null}
				</>
			)}
		</>
	);
}
