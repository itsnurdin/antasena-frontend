"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Find, PageTabs, RecordList, RowNote } from "@/components/governance/record-list";
import { PageHead } from "@/components/portal/page-head";
import { Detail, Split } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import {
	entityHref,
	type GlossaryResponse,
	type GlossaryTerm,
	glossaryHref,
} from "@/lib/metadata-types";
import { glossaryQuery } from "@/lib/queries";
import { useUrlFilters } from "@/lib/use-url-filters";
import { MetadataNotice, MetadataRequestError, ReviewTags } from "./metadata-notice";
import { DatasetLink } from "./relationships";
import { OtherNamespace, useMetadataScope } from "./scope";
import { proposalsOf, TermProposals } from "./term-proposals";
import { Absent, type Fact, Ref, TermRail, TermRecord } from "./term-record";
import { TermRow } from "./term-row";

/** Terms in a draft are declared, but nobody has approved them. */
const wordFor = (data?: GlossaryResponse) => (data?.review_status ? "Declared" : "Approved");

export function GlossaryHeader({ data, count = 0 }: { data?: GlossaryResponse; count?: number }) {
	return (
		<PageHead
			title="Glossary"
			count={
				data?.status === "available"
					? {
							n: count,
							label: `${wordFor(data).toLowerCase()} ${count === 1 ? "term" : "terms"}`,
						}
					: undefined
			}
			aside={data ? <ReviewTags data={data} /> : undefined}
		>
			Business terms with their definition, unit, synonyms, related terms, entity, and the
			tables that use them. The one source of official terms:{" "}
			<span className="mono">resources/_glossary.yaml</span> in morax (D-M6).
		</PageHead>
	);
}

function DeclaredTerm({ term, all }: { term: GlossaryTerm; all: GlossaryTerm[] }) {
	const summary: Fact[] = [
		{ label: "Owner", value: term.owner ?? <Absent /> },
		{
			label: "Entity",
			value: term.entity_id ? (
				<Ref
					href={entityHref({
						id: term.entity_id,
						domain: term.entity_id.split(".")[0],
					})}
				>
					{term.entity ?? term.entity_id}
				</Ref>
			) : (
				(term.entity ?? <Absent />)
			),
		},
		{ label: "Unit", value: term.unit ?? <Absent /> },
		{
			label: "Formula",
			value: term.formula ? <span className="mono">{term.formula}</span> : <Absent />,
		},
		{ label: "Synonyms", value: term.synonyms.join(", ") || <Absent>None declared</Absent> },
		{
			label: "Related terms",
			value: term.related.length ? (
				<span className="flex flex-wrap gap-1">
					{term.related.map((id) => {
						const other = all.find((item) => item.id === id);
						return (
							<Ref key={id} href={other && glossaryHref(id)}>
								{other?.name ?? id}
							</Ref>
						);
					})}
				</span>
			) : (
				<Absent>None declared</Absent>
			),
		},
	];
	// The list names the domain, and the entity links to it. Said here when the entity does not.
	if (!term.domain || term.domain !== term.entity_id?.split(".")[0])
		summary.splice(1, 0, {
			label: "Domain",
			value: term.domain ? (
				<Ref href={`/ontology?domain=${encodeURIComponent(term.domain)}`}>
					{term.domain}
				</Ref>
			) : (
				<Absent />
			),
		});
	const usage: Fact[] = term.tables.map((id) => ({
		label: id.slice(id.indexOf(".") + 1),
		value: <DatasetLink id={id} />,
	}));
	return (
		<TermRecord
			name={term.name}
			id={term.id}
			tags={<Tag tone="ok">git: resources/_glossary.yaml</Tag>}
			definition={term.definition}
			summary={summary}
			usageTitle="Used by tables"
			usage={
				usage.length
					? usage
					: [
							{
								label: "Table",
								value: <Absent>No dataset references declared</Absent>,
							},
						]
			}
		>
			Terms change only through a merge request to morax. Columns use a term through{" "}
			<span className="mono">glossary_term</span> in resource.yaml.
		</TermRecord>
	);
}

function DeclaredTerms({
	data,
	terms,
	asked,
}: {
	data: GlossaryResponse;
	/** The terms of the namespace. */
	terms: GlossaryTerm[];
	asked: string | null;
}) {
	const [search, setSearch] = useState("");
	const needle = search.trim().toLowerCase();
	const rows = terms.filter((t) =>
		[t.name, t.id, t.definition, ...t.synonyms].join(" ").toLowerCase().includes(needle),
	);
	const open = asked ? data.terms.find((t) => t.id === asked) : rows[0];
	return (
		<Split
			list={
				<RecordList
					title={`${wordFor(data)} terms`}
					label="Business terms"
					filtered={Boolean(needle)}
					onClear={() => setSearch("")}
					selected={open?.id}
					count={needle ? `${rows.length} of ${terms.length}` : rows.length}
					filters={
						terms.length ? (
							<Find
								label="Search glossary"
								placeholder="Search definitions or synonyms"
								value={search}
								onChange={setSearch}
							/>
						) : undefined
					}
				>
					<thead>
						<tr>
							<th scope="col">Term</th>
							<th scope="col">Domain</th>
							<th scope="col">Owner</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((term) => (
							<TermRow
								key={term.id}
								href={glossaryHref(term.id)}
								name={term.name}
								id={term.id}
								domain={term.domain}
								selected={term.id === open?.id}
							>
								{term.owner ?? <Absent />}
							</TermRow>
						))}
						{rows.length ? null : (
							<RowNote span={3}>
								{terms.length
									? "No business terms match. Only terms declared in the data specs are shown."
									: data.terms.length
										? "No terms of this namespace. Choose another namespace to see its terms."
										: data.status === "available"
											? "No business terms are declared in the data specs yet."
											: "No business terms are available in this response."}
							</RowNote>
						)}
					</tbody>
				</RecordList>
			}
			rail={open ? <TermRail key={`rail ${open.id}`} /> : undefined}
			detail={
				open ? (
					<DeclaredTerm key={open.id} term={open} all={data.terms} />
				) : (
					<Detail icon="glossary" title="Term details">
						<output className="muted">
							{asked
								? data.status === "available"
									? "This term is not declared."
									: "This term is not in this response, which is incomplete."
								: "Select a term to see its definition."}
						</output>
					</Detail>
				)
			}
		/>
	);
}

export function GlossaryView() {
	const params = useSearchParams();
	const { set } = useUrlFilters();
	const scope = useMetadataScope();
	const query = useQuery(glossaryQuery());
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
	const proposed = params.get("tab") === "proposed";
	const asked = params.get("term");
	const terms = data.terms.filter((t) => t.id === asked || scope.inNamespace(t.tables));
	const proposals = proposalsOf(scope.current).length;
	const nothingHere = data.terms.length > 0 && !terms.length && !proposals;
	return (
		<>
			<GlossaryHeader data={data} count={terms.length} />
			<MetadataNotice data={data} tagged />
			{nothingHere ? (
				<OtherNamespace
					what="term"
					complete={data.status === "available"}
					scope={scope}
					elsewhere={data.terms.map((term) => term.tables)}
				/>
			) : (
				<>
					<PageTabs
						label="Terms"
						items={[
							{
								id: "git",
								label: `${wordFor(data)} (git)`,
								badge: terms.length,
							},
							{ id: "proposed", label: "Proposed (Durin)", badge: proposals },
						]}
						value={proposed ? "proposed" : "git"}
						onChange={(id) => set({ tab: id === "proposed" ? id : "", term: "" })}
					/>
					{proposed ? (
						<TermProposals
							namespace={scope.current}
							term={asked}
							approved={data.terms}
						/>
					) : (
						<DeclaredTerms data={data} terms={terms} asked={asked} />
					)}
				</>
			)}
		</>
	);
}
