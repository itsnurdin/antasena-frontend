"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { ORIGIN_LABEL } from "@/components/governance/checks-table";
import { jsonText } from "@/components/governance/shared";
import { JobLink } from "@/components/jobs/job-link";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { ApiError, specsApi } from "@/lib/api";
import type { DatasetMetadata } from "@/lib/metadata-types";
import type { DeclaredCheck } from "@/lib/spec-types";
import { useDatasetMetadata } from "./dataset-metadata";
import { Fact, Facts, None } from "./facts";

type ContractInfo = NonNullable<DatasetMetadata["contract"]>;

/** One line of the checklist. The mark is always the neutral one: nothing here was measured. */
function Rule({ name, children }: { name: string; children: ReactNode }) {
	return (
		<div>
			<span className="dot idle" aria-hidden="true">
				-
			</span>
			<div className="min-w-0">
				<b className="wrap-anywhere">{name}</b>
				<div className="muted wrap-anywhere">{children}</div>
			</div>
		</div>
	);
}

function DeclaredRule({ check }: { check: DeclaredCheck }) {
	const condition = check.tolerance
		? `${jsonText(check.tolerance.op)} ${jsonText(check.tolerance.value)}`
		: check.query
			? check.expect_empty
				? "query returns no rows"
				: "query"
			: jsonText(check.params);
	return (
		<Rule name={check.name}>
			{check.description ? <div>{check.description}</div> : null}
			<div title={check.source_path}>
				{[
					check.column ? `${check.type} on ${check.column}` : check.type,
					condition,
					ORIGIN_LABEL[check.origin],
					`severity ${check.severity ?? "not stated"}`,
				]
					.filter(Boolean)
					.join(" · ")}
			</div>
			<div>
				Run by{" "}
				{check.enforced_by.length
					? check.enforced_by.map((job, index) => (
							<span key={job}>
								{index ? ", " : ""}
								<JobLink id={job} />
							</span>
						))
					: "no visible hook"}
			</div>
			{check.query ? (
				<details>
					<summary>SQL</summary>
					<code className="block font-mono text-xs whitespace-pre-wrap">
						{check.query}
					</code>
				</details>
			) : null}
		</Rule>
	);
}

/** The declared freshness target, only when both the limit and its column are stated. */
function freshnessTarget(sla: Record<string, unknown> | undefined): string {
	const hours = sla?.freshness_max_hours;
	const column = sla?.freshness_column;
	const complete =
		typeof hours === "number" &&
		Number.isSafeInteger(hours) &&
		hours > 0 &&
		typeof column === "string" &&
		column.trim().length > 0;
	return complete
		? `Declared target: at most ${hours} h old, by ${column}.`
		: "No complete freshness target is declared.";
}

/**
 * The rules Morax DECLARES for this table (its data contract), through the same read-only endpoint
 * as the Data contracts page. Never a result, never a pass. A missing contract (404), an empty
 * contract and a load failure are three different states.
 */
export function QualityTab({ id }: { id: string }) {
	const contract = useQuery({
		queryKey: ["contract", id],
		queryFn: () => specsApi.contract(id),
		retry: false,
	});
	const { query: extra, data } = useDatasetMetadata(id);
	const usable = data?.status === "available" || data?.status === "partial";
	const rules = contract.isError ? undefined : contract.data;
	return (
		<>
			{contract.isPending ? (
				<LoadingSkeleton label="Loading declared quality rules…" className="mb-3" />
			) : null}
			{contract.isError ? (
				<div className="mb-3">
					{contract.error instanceof ApiError && contract.error.status === 404 ? (
						<>
							<b>No data contract is declared for this table</b>
							<p className="muted">
								Morax has no contract.yaml for it, so there are no declared quality
								rules to show.
							</p>
						</>
					) : (
						<LoadError
							inPanel
							title="Declared quality rules unavailable"
							subject="the declared quality rules"
							error={contract.error}
							message="The rules could not be read. Existing columns, lineage and drift remain available."
							onRetry={() => void contract.refetch()}
						/>
					)}
				</div>
			) : null}
			<div className="chk">
				{rules?.checks.map((check) => (
					<DeclaredRule
						key={`${check.source_path}:${check.name}:${check.column ?? ""}`}
						check={check}
					/>
				))}
				<Rule name="Freshness">
					Not measured.{rules ? ` ${freshnessTarget(rules.sla)}` : ""}
				</Rule>
				<Rule name="Replicas in sync">Not measured.</Rule>
			</div>
			{rules && !rules.checks.length ? (
				<p className="mt-2">
					The contract declares no quality rules. A contract without rules asserts nothing
					about this data.
				</p>
			) : null}
			<p className="muted mt-2">
				No check results are shown. Antasena has no connected quality observation source.
				{rules ? ` ${rules.results_note}` : ""}
			</p>
			{rules ? (
				<p className="mt-2">
					{rules.checks.length} declared {rules.checks.length === 1 ? "rule" : "rules"} in
					contract {rules.version}
					{rules.status ? ` · ${rules.status}` : ""} ·{" "}
					<Link href={`/contracts/${encodeURIComponent(id)}`} className="link">
						Open the data contract
					</Link>
				</p>
			) : null}
			{usable && data?.contract ? <DurinContract contract={data.contract} /> : null}
			{extra.isPending ? (
				<output className="muted mt-3 block">Loading supplemental metadata…</output>
			) : extra.isError || !usable ? (
				<div className="mt-3">
					<output className="block">Supplemental metadata unavailable</output>
					<button type="button" className="link" onClick={() => void extra.refetch()}>
						Retry supplemental metadata
					</button>
				</div>
			) : data?.status === "partial" ? (
				<output className="mt-3 block">Supplemental metadata is incomplete</output>
			) : null}
		</>
	);
}

function values(items: unknown[] | undefined): ReactNode {
	if (!items?.length) return <None>None declared</None>;
	const labels = items.map((item) => (typeof item === "string" ? item : JSON.stringify(item)));
	return (
		<ul>
			{labels.map((label, index) => (
				<li key={`${index}:${label}`}>{label}</li>
			))}
		</ul>
	);
}

function json(value: Record<string, unknown> | undefined, label: string): ReactNode {
	if (!value || !Object.keys(value).length) return <None>None declared</None>;
	return (
		<ScrollArea as="pre" label={label} className="font-mono text-xs">
			{JSON.stringify(value, null, 2)}
		</ScrollArea>
	);
}

/** What the metadata service (Durin) supplies about the contract, after Morax's own rules. */
function DurinContract({ contract }: { contract: ContractInfo }) {
	return (
		<div className="secs mt-4 border-t border-line pt-4">
			<div>
				<h3>Contract as supplied by the metadata service</h3>
				<Facts>
					<Fact label="Guarantees">{values(contract.guarantees)}</Fact>
					<Fact label="Consumers">{values(contract.consumers)}</Fact>
					<Fact label="Declared SLA">{json(contract.sla, "Declared SLA")}</Fact>
					<Fact label="Quality settings">
						{json(contract.quality, "Quality settings")}
					</Fact>
				</Facts>
				<p className="muted">
					The contract supplies these definitions. Execution results are unavailable.
				</p>
			</div>
		</div>
	);
}
