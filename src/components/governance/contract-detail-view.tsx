"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { specsApi } from "@/lib/api";
import type { JsonValue } from "@/lib/spec-types";
import { ChecksTable } from "./checks-table";
import { BackLink, Code, Field, jsonText, LoadError, Section } from "./shared";

function JsonList({ items, empty }: { items: JsonValue[]; empty: string }) {
	if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
	return (
		<ul className="list-inside list-disc space-y-1 text-sm text-ink">
			{items.map((item) => (
				<li key={jsonText(item)}>{jsonText(item)}</li>
			))}
		</ul>
	);
}

export function ContractDetailView({ dataset }: { dataset: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["contract", dataset],
		queryFn: () => specsApi.contract(dataset),
		retry: false,
	});

	return (
		<div className="flex flex-col gap-5">
			<BackLink href="/contracts" label="Back to Data contracts" />
			{isPending ? (
				<output className="text-sm text-muted">Loading contract...</output>
			) : isError ? (
				<LoadError
					title="Unable to load the contract"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : (
				<>
					<div>
						<p className="mb-1 text-xs uppercase tracking-wide text-muted">
							{data.namespace} / data contract
						</p>
						<h1 className="break-all font-mono text-2xl font-semibold text-accent">
							{data.dataset}
						</h1>
						<p className="mt-2 text-sm text-muted">{data.description}</p>
						<Link
							href={`/tables/${encodeURIComponent(data.dataset)}`}
							className="mt-2 inline-block text-sm text-accent hover:underline"
						>
							View table definition
						</Link>
					</div>

					<Section title="Contract">
						<dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
							<Field label="Version" value={data.version} />
							<Field label="Status" value={data.status} />
							<Field label="Effective from" value={data.effective_from} />
							{Object.entries(data.sla).map(([key, value]) => (
								<Field key={key} label={`SLA ${key}`} value={jsonText(value)} />
							))}
							<Field label="Change policy" value={jsonText(data.change_policy)} />
							<Field label="Support" value={jsonText(data.support)} />
							<Field label="Read by" value={data.enforced_by.join(", ")} />
							<Field label="Specification path" value={data.source_path} />
						</dl>
					</Section>

					<Section title="Guarantees and consumers">
						<div className="grid gap-5 sm:grid-cols-2">
							<div>
								<h3 className="mb-2 text-sm font-medium text-ink">Guarantees</h3>
								<JsonList items={data.guarantees} empty="No guarantees declared." />
							</div>
							<div>
								<h3 className="mb-2 text-sm font-medium text-ink">Consumers</h3>
								<JsonList items={data.consumers} empty="No consumers declared." />
							</div>
						</div>
					</Section>

					<section className="flex flex-col gap-3">
						<h2 className="text-lg font-semibold text-ink">
							Declared checks ({data.checks.length})
						</h2>
						<p role="note" className="text-sm text-muted">
							{data.results_note}
						</p>
						<ChecksTable checks={data.checks} showTable={false} />
					</section>

					{data.spec_text ? (
						<Section title="Contract (as written in Morax)">
							<Code label="Contract source">{data.spec_text}</Code>
						</Section>
					) : null}
				</>
			)}
		</div>
	);
}
