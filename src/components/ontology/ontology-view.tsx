"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Tag } from "@/components/catalog/badges";
import { MetadataNotice } from "@/components/metadata/metadata-notice";
import { DatasetLink, Relationships } from "@/components/metadata/relationships";
import { Breakable } from "@/components/ui/breakable";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { metadataApi } from "@/lib/api";
import { entityHref, glossaryHref, type MetadataStatus, productHref } from "@/lib/metadata-types";
import { EntityGraph } from "./entity-graph";

/** True when both responses would put the same text in their metadata notice. */
function sameNotice(a: MetadataStatus, b: MetadataStatus) {
	const text = (d: MetadataStatus) =>
		JSON.stringify([
			d.status,
			d.review_status,
			d.message,
			Boolean(d.source?.toLowerCase().includes("preview")),
			d.diagnostics,
		]);
	return text(a) === text(b);
}

function EntityGlossary({ entityId, shown }: { entityId: string; shown: MetadataStatus }) {
	const query = useQuery({ queryKey: ["glossary"], queryFn: () => metadataApi.glossary() });
	const terms = query.data?.terms.filter((term) => term.entity_id === entityId) ?? [];
	return (
		<section className="mt-4 border-t border-line pt-3" aria-label="Linked glossary terms">
			<h3 className="font-semibold">Linked glossary terms</h3>
			{query.isPending ? (
				<output className="text-muted">Loading linked glossary terms…</output>
			) : query.isError ? (
				<div>
					<p role="alert">Linked glossary terms are unavailable.</p>
					<button
						type="button"
						className="text-accent underline"
						onClick={() => void query.refetch()}
					>
						Retry glossary
					</button>
				</div>
			) : (
				<>
					{!sameNotice(query.data, shown) && <MetadataNotice data={query.data} />}
					{terms.length ? (
						<ul className="space-y-1">
							{terms.map((term) => (
								<li key={term.id}>
									<Link
										className="text-accent underline"
										href={glossaryHref(term.id)}
									>
										{term.name}
									</Link>
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted">
							{query.data.status === "available"
								? "No verified glossary terms link to this entity."
								: "No verified links are available in this response."}
						</p>
					)}
				</>
			)}
		</section>
	);
}

export function OntologyHeader({ aside }: { aside?: React.ReactNode }) {
	return (
		<PageTitle eyebrow="CATALOG / SEMANTIC MODEL" title="Ontology" aside={aside}>
			<p>
				Business entities, canonical keys, grains and explicit relationships across the
				Medallion layers.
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
	const graphEntities = data.entities.filter((e) => e.domain === domain || neighboring.has(e.id));
	const products = data.products.filter((p) => p.domain === domain);
	const selectEntity = (id: string) => {
		const entity = data.entities.find((e) => e.id === id);
		if (entity) router.replace(entityHref(entity), { scroll: false });
	};
	return (
		<>
			<OntologyHeader
				aside={
					<Tag tone="info">
						Read-only ·{" "}
						{data.source.includes("preview")
							? "Development preview"
							: data.source.includes("service")
								? "Metadata service"
								: data.source}
					</Tag>
				}
			/>
			<MetadataNotice data={data} />
			{!data.domains.length ? (
				<section className="rounded-lg border border-dashed border-line p-8 text-muted">
					No ontology domains are declared. Add reviewed ontology specifications in Morax
					to populate this view.
				</section>
			) : (
				<>
					<div className="flex flex-wrap items-center gap-2">
						<label htmlFor="ontology-domain" className="eyebrow">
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
							className="min-h-11 rounded-md border border-line bg-surface px-3"
						>
							{!current && <option value={domain}>Unknown domain</option>}
							{data.domains.map((d) => (
								<option key={d.id} value={d.id}>
									{d.id}
								</option>
							))}
						</select>
						{current && (
							<span className="ml-auto font-mono text-[11px] text-muted">
								{current.source_path}
							</span>
						)}
					</div>
					{!current ? (
						<output>This domain is not declared.</output>
					) : (
						<>
							<section className="metadata-panel">
								<header>
									<div>
										<h2>Entity relationship graph · {current.id}</h2>
										<p className="mt-1 text-muted">
											{current.description ??
												"No domain description declared."}
										</p>
									</div>
									<div className="text-[11px] text-muted text-right">
										<p>Owner: {current.owner ?? "not declared"}</p>
										<p>Steward: {current.steward ?? "not declared"}</p>
									</div>
								</header>
								<div className="p-3">
									<EntityGraph
										entities={graphEntities}
										relationships={relationships}
										selected={selected?.id}
										onSelect={selectEntity}
									/>
								</div>
							</section>
							<div className="grid min-w-0 grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
								<section className="metadata-panel">
									<header>
										<h2>Entities</h2>
										<Tag>{entities.length}</Tag>
									</header>
									<div className="overflow-x-auto">
										<table className="metadata-table">
											<thead>
												<tr>
													<th>Entity / kind</th>
													<th>Canonical table</th>
													<th>Key / grain</th>
												</tr>
											</thead>
											<tbody>
												{entities.map((e) => (
													<tr
														key={e.id}
														className={
															selected?.id === e.id
																? "bg-accent-soft"
																: ""
														}
													>
														<td>
															<Link
																href={entityHref(e)}
																aria-current={
																	selected?.id === e.id
																		? "true"
																		: undefined
																}
																className="font-semibold text-accent underline underline-offset-4"
															>
																{e.name}
															</Link>
															<p className="mt-1 text-muted">
																{e.kind ?? "kind not declared"}{" "}
																{e.state === "unresolved" && (
																	<Tag tone="warn">
																		Unresolved
																	</Tag>
																)}
															</p>
														</td>
														<td>
															{e.state === "declared" &&
															e.canonical_table ? (
																<DatasetLink
																	id={e.canonical_table}
																/>
															) : (
																<span className="text-muted">
																	{e.canonical_table ? (
																		<Breakable
																			text={e.canonical_table}
																		/>
																	) : (
																		"Not declared"
																	)}
																</span>
															)}
														</td>
														<td>
															<code>
																{e.key.join(", ") || "Not declared"}
															</code>
															<p className="mt-1 text-muted">
																{e.grain ?? "Grain not declared"}
															</p>
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</section>
								<section className="metadata-panel">
									<header>
										<h2>
											{selected
												? `${selected.name} · representations`
												: "Entity details"}
										</h2>
									</header>
									<div className="p-3">
										{selected ? (
											<>
												<p className="mb-3 text-muted">
													{selected.description ??
														"Additional tables representing this business entity."}
												</p>
												{selected.representations.length ? (
													<ul className="divide-y divide-line">
														{selected.representations.map((r) => (
															<li key={r.table_id} className="py-2">
																<DatasetLink id={r.table_id} />
																<p className="mt-1 text-muted">
																	<b>
																		{r.kind ??
																			"Unspecified role"}
																	</b>{" "}
																	·{" "}
																	{r.grain ??
																		"Grain not declared"}
																</p>
															</li>
														))}
													</ul>
												) : (
													<p className="text-muted">
														No additional representations declared.
													</p>
												)}
												{selected.state === "declared" && (
													<EntityGlossary
														entityId={selected.id}
														shown={data}
													/>
												)}
											</>
										) : (
											<output className="text-muted">
												{params.get("entity")
													? "This entity is not declared in this domain."
													: "Select an entity to inspect its table representations."}
											</output>
										)}
									</div>
								</section>
							</div>
							{/* Side by side only when both have nothing to show. */}
							<div
								className={
									relationships.length || products.length
										? "contents"
										: "grid items-start gap-4 lg:grid-cols-2"
								}
							>
								<section className="metadata-panel">
									<header>
										<h2>Relationships</h2>
										<Tag>{relationships.length}</Tag>
									</header>
									<Relationships rows={relationships} />
								</section>
								<section className="metadata-panel">
									<header>
										<h2>Related data products</h2>
										<Link href="/products" className="text-accent underline">
											View domains & products
										</Link>
									</header>
									<div className="grid gap-3 p-3 sm:grid-cols-2">
										{products.length ? (
											products.map((p) => (
												<article
													key={p.id}
													className="rounded-md border border-line p-3"
												>
													<h3>
														<Link
															href={productHref(p.id)}
															className="text-accent underline"
														>
															{p.name}
														</Link>
													</h3>
													<p className="mt-1 text-muted">
														{p.description ??
															"No description declared."}
													</p>
													<div className="mt-2 flex flex-col gap-1">
														{p.tables.map((id) => (
															<DatasetLink key={id} id={id} />
														))}
													</div>
												</article>
											))
										) : (
											<p className="text-muted">
												No data products declared for this domain.
											</p>
										)}
									</div>
								</section>
							</div>
						</>
					)}
				</>
			)}
		</>
	);
}
