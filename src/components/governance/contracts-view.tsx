"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PageHead } from "@/components/portal/page-head";
import { SampleTag, Tag } from "@/components/portal/tag";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { useNamespace } from "@/lib/namespace";
import { contractsQuery } from "@/lib/queries";
import { streamById, streamId, streamsOf } from "@/lib/sample/governance-streams";
import { SAMPLE_SCHEMAS } from "@/lib/sample/streams";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { ContractSummary } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { ContractRecord } from "./contract-detail-view";
import {
	Choose,
	Find,
	ListWithRecord,
	OtherNamespaces,
	PageTabs,
	RecordLink,
	RecordList,
	RecordRow,
	RowNote,
	useKeptSearch,
	useRecordId,
} from "./record-list";
import { StreamContract } from "./stream-contract";
import { StreamSchemas } from "./stream-schemas";

const SORT_COLUMNS: SortColumns<ContractSummary> = {
	dataset: (row) => row.dataset,
	status: (row) => row.status,
	effective: (row) => row.effective_from,
	checks: (row) => row.check_count,
};
const SORTS = [
	{ value: "dataset", label: "Name, A to Z" },
	{ value: "-dataset", label: "Name, Z to A" },
	{ value: "status", label: "Status" },
	{ value: "-effective", label: "Effective from, newest first" },
	{ value: "effective", label: "Effective from, oldest first" },
	{ value: "-checks", label: "Declared checks, most first" },
	{ value: "checks", label: "Declared checks, fewest first" },
];
const NO_STATUS = "not stated";

export function ContractsHeader({ count }: { count?: number }) {
	return (
		<PageHead
			title="Data contracts"
			count={
				count === undefined
					? undefined
					: {
							n: count,
							label:
								count === 1
									? "dataset with a contract"
									: "datasets with a contract",
						}
			}
			aside={
				<Link href="/contracts/new" className="btn pri">
					+ New stream contract
				</Link>
			}
		>
			One contract per dataset, batch table or Kafka topic: schema, owner, service level,
			quality rules and privacy in one place. Contracts are read from the specs, so a change
			is always a change request. A stream contract must be registered in euis before a stream
			can use it.
		</PageHead>
	);
}

/** Reads the open record from the address, so the list stays as it is while records change. */
export function ContractsArea() {
	return <ContractsView selected={useRecordId("/contracts")} />;
}

export function ContractsView({ selected }: { selected?: string }) {
	const { get, set } = useUrlFilters();
	const { current } = useNamespace();
	const { data, isError } = useQuery(contractsQuery());
	const schemas = get("tab") === "schemas";
	// The number of real contracts, known only from an answer.
	const place = get("namespace") || current;
	const count = isError
		? undefined
		: data?.filter((row) => !place || row.namespace === place).length;

	return (
		<>
			<ContractsHeader count={count} />
			<PageTabs
				label="Contract type"
				items={[
					{ id: "datasets", label: "Dataset contracts", badge: count },
					{ id: "schemas", label: "Stream schemas (euis)", badge: SAMPLE_SCHEMAS.length },
				]}
				value={schemas ? "schemas" : "datasets"}
				onChange={(id) => set({ tab: id === "schemas" ? id : "" })}
			/>
			{schemas ? <StreamSchemas /> : <DatasetContracts selected={selected} />}
		</>
	);
}

function DatasetContracts({ selected }: { selected?: string }) {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const kept = useKeptSearch("tab");
	const { current } = useNamespace();
	const { data, isPending, isError, error, refetch } = useQuery(contractsQuery());

	const status = get("status");
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const namespace = get("namespace");
	const filtered = Boolean(status || namespace || search || sort);
	const query = search.trim().toLowerCase();
	const place = namespace || current;
	const mine = (data ?? []).filter(
		(row) => !place || row.namespace === place || row.dataset === selected,
	);
	// Also those outside the menu, such as the namespace of an example.
	const namespaces = [...new Set([...(data ?? []).map((row) => row.namespace), namespace])]
		.filter(Boolean)
		.sort();
	const rows = sortRows(
		mine.filter(
			(row) =>
				(!status || (row.status ?? NO_STATUS) === status) &&
				[row.dataset, row.namespace, row.description, ...row.enforced_by].some((value) =>
					value.toLowerCase().includes(query),
				),
		),
		sort,
		SORT_COLUMNS,
	);
	// An example stream has no declared status to filter by.
	const streams = streamsOf(place).filter(
		(stream) => !status && streamId(stream).includes(query),
	);
	const statuses = [...new Set([...mine.map((row) => row.status ?? NO_STATUS), status])]
		.filter(Boolean)
		.sort();
	const first = isPending || isError ? undefined : rows[0]?.dataset;
	const open = selected ?? first ?? (data && streams[0] ? streamId(streams[0]) : undefined);
	const stream = streamById(open);
	const empty = Boolean(data) && !filtered && !open;
	const href = (id: string) => `/contracts/${encodeURIComponent(id)}${kept}`;

	const failed = (
		<LoadError
			title="Unable to load data contracts"
			subject="Morax metadata"
			error={error}
			inPanel
			onRetry={() => void refetch()}
		/>
	);
	if (isError && !open)
		return (
			<section className="panel">
				<div className="pb">{failed}</div>
			</section>
		);

	const total = filtered ? `${rows.length} of ${mine.length}` : rows.length;
	return (
		<ListWithRecord
			empty={empty}
			list={
				<RecordList
					title="Datasets"
					label="Data contracts"
					selected={open}
					filtered={filtered}
					empty={empty}
					onClear={() => {
						setSearch("");
						set({ status: "", namespace: "", sort: "" });
					}}
					count={
						data
							? `${total}${streams.length ? ` · ${streams.length} sample` : ""}`
							: undefined
					}
					filters={
						<>
							<Find
								label="Search contracts"
								placeholder="Search datasets, descriptions or jobs…"
								value={search}
								onChange={setSearch}
							/>
							<Choose
								label="Filter status"
								none="All statuses"
								value={status}
								options={statuses}
								onChange={(value) => set({ status: value })}
							/>
							<Choose
								label="Filter namespace"
								none={current ? "This namespace" : "All namespaces"}
								value={namespace}
								options={namespaces}
								onChange={(value) => set({ namespace: value })}
							/>
							<Choose
								label="Sort contracts"
								none="Declared order"
								value={get("sort")}
								options={SORTS}
								onChange={(value) => set({ sort: value })}
							/>
						</>
					}
				>
					<thead>
						<tr>
							<th scope="col">Dataset</th>
							<th scope="col">Type</th>
						</tr>
					</thead>
					<tbody>
						{isPending ? (
							<RowNote span={2}>
								<LoadingSkeleton label="Loading data contracts..." />
							</RowNote>
						) : isError ? (
							<RowNote span={2}>{failed}</RowNote>
						) : data.length === 0 ? (
							<RowNote span={2}>
								No data contracts declared. Morax has no contract.yaml under
								resources/.
							</RowNote>
						) : rows.length === 0 ? (
							<RowNote span={2}>
								{filtered ? (
									"No contracts found. Try changing your search or filters."
								) : (
									<>
										No datasets in this namespace.
										<OtherNamespaces
											names={namespaces}
											onChoose={(name) => set({ namespace: name })}
										/>
									</>
								)}
							</RowNote>
						) : (
							rows.map((row) => (
								<RecordRow key={row.dataset} selected={row.dataset === open}>
									<td className="mono">
										<RecordLink
											id={row.dataset}
											href={href(row.dataset)}
											selected={row.dataset === open}
										/>
									</td>
									<td>
										<Tag tone="acc">table</Tag>
										{row.example ? <Tag>example</Tag> : null}
									</td>
								</RecordRow>
							))
						)}
						{streams.map((item) => (
							<RecordRow key={item.id} selected={streamId(item) === open}>
								<td className="mono">
									<RecordLink
										id={streamId(item)}
										href={href(streamId(item))}
										selected={streamId(item) === open}
									/>{" "}
									<SampleTag />
								</td>
								<td>
									<Tag tone="acc">stream</Tag>
								</td>
							</RecordRow>
						))}
					</tbody>
				</RecordList>
			}
			detail={
				stream ? (
					<StreamContract key={open} stream={stream} />
				) : open ? (
					<ContractRecord key={open} dataset={open} />
				) : null
			}
		/>
	);
}
