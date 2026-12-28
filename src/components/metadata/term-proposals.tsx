"use client";

import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { RecordList } from "@/components/governance/record-list";
import { Split } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { entityHref, type GlossaryTerm, glossaryHref } from "@/lib/metadata-types";
import { SAMPLE_DOMAINS, SAMPLE_PROPOSALS, type SampleProposal } from "@/lib/sample/ontology";
import { ontologyQuery } from "./scope";
import { Ref, TermRail, TermRecord } from "./term-record";
import { TermRow } from "./term-row";

const proposalHref = (id: string) => `/glossary?tab=proposed&term=${encodeURIComponent(id)}`;

/** The example proposals of a namespace. */
export function proposalsOf(namespace: string | null): SampleProposal[] {
	return SAMPLE_PROPOSALS.filter((item) => !namespace || item.namespace === namespace);
}

function ProposalForm({ domains }: { domains: string[] }) {
	const id = useId();
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Propose a new term</h3>
				<SampleTag what="Example form. It sends and saves nothing." />
			</header>
			<div className="pb">
				<div className="form">
					<div className="field">
						<label htmlFor={`${id}-term`}>Term</label>
						<input id={`${id}-term`} placeholder="for example Rack utilization" />
					</div>
					<div className="field">
						<label htmlFor={`${id}-domain`}>Domain</label>
						<select id={`${id}-domain`}>
							{domains.map((domain) => (
								<option key={domain}>{domain}</option>
							))}
						</select>
					</div>
					<div className="field full">
						<label htmlFor={`${id}-definition`}>Definition</label>
						<textarea
							id={`${id}-definition`}
							rows={3}
							placeholder="One or two sentences that can be measured"
						/>
					</div>
				</div>
				<div className="mt-2.5">
					<button
						type="button"
						className="btn pri"
						onClick={() => sampleOnly("Send proposal")}
					>
						Send proposal
					</button>
				</div>
				<p className="muted mt-2">
					Proposals are not connected yet, so this form sends nothing. Add a term with a
					merge request to <span className="mono">resources/_glossary.yaml</span> in
					morax.
				</p>
			</div>
		</section>
	);
}

/** The second tab of the glossary. Every term on it is an example. */
export function TermProposals({
	namespace,
	term,
	approved,
}: {
	namespace: string | null;
	term: string | null;
	/** The real terms, so an example links only to one that exists. */
	approved: GlossaryTerm[];
}) {
	const ontology = useQuery(ontologyQuery).data;
	const proposals = proposalsOf(namespace);
	const open = proposals.find((item) => item.id === term) ?? proposals[0];
	const known = ontology?.domains.map((domain) => domain.id) ?? [];
	const form = <ProposalForm domains={known.length ? known : SAMPLE_DOMAINS} />;
	if (!open)
		return (
			<>
				<section className="panel">
					<div className="pb muted">There are no example proposals in {namespace}.</div>
				</section>
				{form}
			</>
		);
	const entity = ontology?.entities.find((item) => item.id === `${open.domain}.${open.entity}`);
	return (
		<>
			<Split
				fit={false}
				list={
					<RecordList
						title="Proposed"
						label="Proposed terms"
						filtered={false}
						onClear={() => {}}
						selected={open.id}
						count={
							<span className="flex items-center gap-2">
								<SampleTag /> {proposals.length}
							</span>
						}
					>
						<thead>
							<tr>
								<th scope="col">Term</th>
								<th scope="col">Domain</th>
								<th scope="col">Status</th>
							</tr>
						</thead>
						<tbody>
							{proposals.map((item) => (
								<TermRow
									key={item.id}
									href={proposalHref(item.id)}
									name={item.name}
									id={item.id}
									domain={item.domain}
									selected={item === open}
								>
									<Tag tone={item.accepted ? "ok" : "warn"}>{item.status}</Tag>
								</TermRow>
							))}
						</tbody>
					</RecordList>
				}
				rail={<TermRail key={`rail ${open.id}`} proposed />}
				detail={
					<TermRecord
						key={open.id}
						name={open.name}
						id={`business.${open.id}`}
						tags={
							<>
								<SampleTag />
								<Tag tone="warn">Durin: proposals-{open.domain}</Tag>
							</>
						}
						definition={open.definition}
						summary={[
							{ label: "Owner", value: open.owner },
							{
								label: "Entity",
								value: <Ref href={entity && entityHref(entity)}>{open.entity}</Ref>,
							},
							{ label: "Unit", value: open.unit ?? "-" },
							{ label: "Formula", value: "-" },
							{ label: "Synonyms", value: open.synonyms.join(", ") || "-" },
							{
								label: "Related terms",
								value: (
									<span className="flex flex-wrap gap-1">
										{open.related.map((id) => {
											const real = approved.find((item) => item.id === id);
											return (
												<Ref key={id} href={real && glossaryHref(id)}>
													{real?.name ?? id}
												</Ref>
											);
										})}
									</span>
								),
							},
						]}
						usageTitle="Used by columns"
						usage={
							open.columns.length
								? open.columns.map((column) => ({
										label: column.slice(column.lastIndexOf(".") + 1),
										value: <span className="mono">{column}</span>,
									}))
								: [{ label: "Column", value: "not used yet" }]
						}
						proposed={[
							{ label: "Proposed by", value: open.proposedBy },
							{ label: "Reviewer", value: open.reviewer },
						]}
					>
						Planned: proposals are saved in Durin under the name of the proposer and
						reviewed by the domain steward. Once approved, a merge request adds the term
						to <span className="mono">_glossary.yaml</span>, and the proposal is
						archived when the term appears in the business glossary.
					</TermRecord>
				}
			/>
			{form}
		</>
	);
}
