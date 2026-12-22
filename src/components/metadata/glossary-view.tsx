"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { metadataApi } from "@/lib/api";
import { entityHref, glossaryHref } from "@/lib/metadata-types";
import { MetadataNotice, MetadataRequestError } from "./metadata-notice";
import { DatasetLink } from "./relationships";

export function GlossaryHeader() {
	return (
		<PageTitle eyebrow="CATALOG / BUSINESS VOCABULARY" title="Glossary">
			<p>Git-owned business definitions, units and their declared dataset references.</p>
		</PageTitle>
	);
}

export function GlossaryView() {
	const params = useSearchParams();
	const [search, setSearch] = useState("");
	const query = useQuery({ queryKey: ["glossary"], queryFn: () => metadataApi.glossary() });
	if (query.isPending)
		return (
			<>
				<GlossaryHeader />
				<LoadingSkeleton label="Loading glossary…" />
			</>
		);
	if (query.isError)
		return (
			<>
				<GlossaryHeader />
				<MetadataRequestError
					title="Glossary unavailable"
					error={query.error}
					retry={() => void query.refetch()}
				/>
			</>
		);
	const data = query.data;
	if (
		(data.status === "partial" && !data.terms.length) ||
		data.status === "unauthorized" ||
		data.status === "unavailable" ||
		(data.status === "not_configured" && data.source.includes("service"))
	)
		return (
			<>
				<GlossaryHeader />
				<MetadataNotice data={data} />
			</>
		);
	const needle = search.trim().toLowerCase();
	const terms = data.terms.filter((t) =>
		[t.name, t.id, t.definition, ...t.synonyms].join(" ").toLowerCase().includes(needle),
	);
	const selected =
		data.terms.find((t) => t.id === params.get("term")) ??
		(params.get("term") ? undefined : terms[0]);
	return (
		<>
			<GlossaryHeader />
			<MetadataNotice data={data} />
			<div className="grid min-w-0 grid-cols-[minmax(220px,1fr)_minmax(0,2fr)] items-start gap-4 max-[900px]:grid-cols-1">
				<section className="metadata-panel">
					<header>
						<h2>Business terms</h2>
						<span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
							{terms.length}
						</span>
					</header>
					<div className="p-3 border-b border-line">
						<input
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							aria-label="Search glossary"
							placeholder="Search definitions or synonyms"
							className="min-h-11 w-full rounded-md border border-line bg-bg px-3 py-2"
						/>
					</div>
					<ul className="divide-y divide-line">
						{terms.map((t) => (
							<li key={t.id}>
								<Link
									href={glossaryHref(t.id)}
									aria-current={selected?.id === t.id ? "true" : undefined}
									className={`block px-3 py-3 hover:bg-surface2 ${selected?.id === t.id ? "bg-accent-soft" : ""}`}
								>
									<b>{t.name}</b>
									<p className="font-mono text-xs text-muted">{t.id}</p>
								</Link>
							</li>
						))}
						{!terms.length && (
							<li className="p-4 text-muted">
								{needle && data.terms.length
									? "No business terms match. Only terms declared in the data specs are shown."
									: data.status === "available"
										? "No business terms are declared in the data specs yet."
										: "No business terms are available in this response."}
							</li>
						)}
					</ul>
				</section>
				<section className="metadata-panel">
					<header>
						<h2>{selected?.name ?? "Term details"}</h2>
					</header>
					<div className="p-4">
						{selected ? (
							<>
								<p className="text-[15px] leading-relaxed">{selected.definition}</p>
								<dl className="my-4 grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-md border border-line bg-surface2 p-4 text-[13px]">
									<dt className="text-muted">Owner</dt>
									<dd>{selected.owner ?? "Not declared"}</dd>
									<dt className="text-muted">Domain</dt>
									<dd>
										{selected.domain ? (
											<Link
												className="text-accent underline"
												href={`/ontology?domain=${encodeURIComponent(selected.domain)}`}
											>
												{selected.domain}
											</Link>
										) : (
											"Not declared"
										)}
									</dd>
									<dt className="text-muted">Entity</dt>
									<dd>
										{selected.entity_id ? (
											<Link
												className="text-accent underline"
												href={entityHref({
													id: selected.entity_id,
													domain: selected.entity_id.split(".")[0],
												})}
											>
												{selected.entity ?? selected.entity_id}
											</Link>
										) : (
											(selected.entity ?? "Not declared")
										)}
									</dd>
									<dt className="text-muted">Unit</dt>
									<dd>{selected.unit ?? "Not declared"}</dd>
									<dt className="text-muted">Formula</dt>
									<dd className="font-mono">
										{selected.formula ?? "Not declared"}
									</dd>
									<dt className="text-muted">Synonyms</dt>
									<dd>{selected.synonyms.join(", ") || "None declared"}</dd>
									<dt className="text-muted">Related terms</dt>
									<dd className="space-x-2">
										{selected.related.length
											? selected.related.map((id) => (
													<Link
														key={id}
														className="text-accent underline"
														href={glossaryHref(id)}
													>
														{id}
													</Link>
												))
											: "None declared"}
									</dd>
								</dl>
								<h3 className="mb-2">Referenced datasets</h3>
								<div className="flex flex-col gap-1">
									{selected.tables.length ? (
										selected.tables.map((id) => (
											<DatasetLink id={id} key={id} />
										))
									) : (
										<p className="text-muted">
											No dataset references declared.
										</p>
									)}
								</div>
							</>
						) : (
							<output className="text-muted">
								{params.get("term")
									? "This term is not declared."
									: "Select a term to inspect its definition."}
							</output>
						)}
					</div>
				</section>
			</div>
			<p className="text-xs text-muted">
				Read-only. Proposals and stewardship approval workflows are not configured in this
				MVP.
			</p>
		</>
	);
}
