"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ChecksTable } from "@/components/governance/checks-table";
import { Unavailable } from "@/components/metadata/metadata-notice";
import { ApiError, specsApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";

type ContractInfo = NonNullable<DatasetMetadata["contract"]>;

const NOT_MEASURED =
	"No check results are shown: Antasena is not connected to the quality results store, so a declared rule here is a promise, not a measurement.";

/**
 * Catalog > Quality. Shows the rules Morax DECLARES for this dataset (its data contract), through
 * the same read-only BFF endpoint as the Data contracts page. Never a result, never a pass.
 * A missing contract (404), an empty contract and a load failure are three different states.
 */
export function QualityTab({ id, durin }: { id: string; durin?: ContractInfo | null }) {
	const query = useQuery({
		queryKey: ["contract", id],
		queryFn: () => specsApi.contract(id),
		retry: false,
	});
	return (
		<div className="space-y-4">
			<p role="note" className="text-xs text-muted">
				{NOT_MEASURED}
			</p>
			{query.isPending ? (
				<output className="text-muted">Loading declared quality rules…</output>
			) : query.isError ? (
				query.error instanceof ApiError && query.error.status === 404 ? (
					<Unavailable
						title="No data contract is declared for this dataset"
						message="Morax has no contract.yaml for it, so there are no declared quality rules to show."
					/>
				) : (
					<div role="alert" className="rounded-md border border-bad bg-bad-soft p-3">
						<p className="font-semibold">Declared quality rules could not be loaded</p>
						<p className="mt-1 text-sm">
							Existing columns, lineage and drift remain available.
						</p>
						<button
							type="button"
							className="mt-2 underline"
							onClick={() => void query.refetch()}
						>
							Retry
						</button>
					</div>
				)
			) : (
				<section className="space-y-3">
					<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
						<h3 className="font-semibold">
							Declared quality rules ({query.data.checks.length})
						</h3>
						<span className="text-xs text-muted">
							contract {query.data.version}
							{query.data.status ? ` · ${query.data.status}` : ""}
						</span>
						<Link
							href={`/contracts/${encodeURIComponent(id)}`}
							className="text-sm text-accent underline"
						>
							Open the data contract
						</Link>
					</div>
					<p role="note" className="text-xs text-muted">
						{query.data.results_note}
					</p>
					{query.data.checks.length ? (
						<ChecksTable checks={query.data.checks} showTable={false} />
					) : (
						<Unavailable
							title="The contract declares no quality rules"
							message="A contract without rules asserts nothing about this data."
						/>
					)}
				</section>
			)}
			{durin ? <DurinContract contract={durin} /> : null}
		</div>
	);
}

/** What the metadata service (Durin) supplies about the contract, shown next to Morax's rules. */
function DurinContract({ contract }: { contract: ContractInfo }) {
	const guarantees = contract.guarantees.map((value) =>
		typeof value === "string" ? value : JSON.stringify(value),
	);
	const hasQuality = Object.keys(contract.quality).length > 0;
	return (
		<section className="space-y-2 border-t border-line pt-3">
			<h3 className="font-semibold">Contract as supplied by the metadata service</h3>
			<p className="text-xs text-muted">
				The contract supplies these definitions. Execution results are unavailable.
			</p>
			<h4>Contract guarantees</h4>
			{guarantees.length ? (
				<ul className="list-disc pl-4">
					{guarantees.map((label, index) => (
						<li key={`${index}:${label}`}>{label}</li>
					))}
				</ul>
			) : (
				<p>None declared</p>
			)}
			<h4 className="mt-3">Declared SLA</h4>
			{Object.keys(contract.sla).length ? (
				<pre className="overflow-x-auto text-[11px]">
					{JSON.stringify(contract.sla, null, 2)}
				</pre>
			) : (
				<p>None declared</p>
			)}
			{hasQuality ? (
				<>
					<h4 className="mt-3">Quality configuration (as supplied)</h4>
					<pre className="overflow-x-auto rounded-md bg-code-bg p-3 text-[11px] text-code-ink">
						{JSON.stringify(contract.quality, null, 2)}
					</pre>
				</>
			) : null}
		</section>
	);
}
