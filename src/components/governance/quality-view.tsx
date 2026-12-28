"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { DatasetLink } from "@/components/catalog/dataset-link";
import { PageHead } from "@/components/portal/page-head";
import { Detail, SectionRail } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly, toast } from "@/components/portal/toast";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import { contractsQuery } from "@/lib/queries";
import {
	type SampleStream,
	streamById,
	streamChecks,
	streamId,
	streamsOf,
} from "@/lib/sample/governance-streams";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { CheckOrigin, DeclaredCheck } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { CheckLines, DeclaredRules } from "./check-list";
import { ORIGIN_LABEL } from "./checks-table";
import {
	Choose,
	Find,
	ListWithRecord,
	OtherNamespaces,
	RecordLink,
	RecordList,
	RecordRow,
	RowNote,
	useKeptSearch,
} from "./record-list";

const SEVERITIES = ["error", "warning", "not stated"];
/** Rules that name no table. Still listed, so none is left out in silence. */
const NO_DATASET = "(no dataset named)";
const NO_RESULT = "No result";

interface Dataset {
	id: string;
	checks: DeclaredCheck[];
}

const SORT_COLUMNS: SortColumns<Dataset> = {
	dataset: (row) => row.id,
	checks: (row) => row.checks.length,
};
const SORTS = [
	{ value: "dataset", label: "Name, A to Z" },
	{ value: "-dataset", label: "Name, Z to A" },
	{ value: "-checks", label: "Checks, most first" },
	{ value: "checks", label: "Checks, fewest first" },
];

/** `resources/<namespace>/…` and `jobs/<namespace>/…` (layout D-M1); null when the path says nothing. */
function pathNamespace(path: string): string | null {
	return /^(?:resources|jobs)\/([^/]+)\/./.exec(path)?.[1] ?? null;
}

function byDataset(checks: DeclaredCheck[]): Dataset[] {
	const groups = new Map<string, DeclaredCheck[]>();
	for (const check of checks) {
		const id = check.table ?? NO_DATASET;
		groups.set(id, [...(groups.get(id) ?? []), check]);
	}
	return [...groups].map(([id, items]) => ({ id, checks: items }));
}

export function QualityHeader({
	datasets,
	rules,
	namespace,
}: {
	datasets?: number;
	rules?: number;
	namespace?: string | null;
}) {
	const known = datasets !== undefined;
	return (
		<PageHead
			title="Data quality"
			strip={
				known
					? [
							{
								n: datasets,
								label: `${datasets === 1 ? "dataset" : "datasets"}${namespace ? ` in ${namespace}` : ""}`,
							},
							{ n: NO_RESULT, label: "checks passing" },
							{ n: NO_RESULT, label: "checks need attention" },
							{ n: NO_RESULT, label: "datasets with issues" },
						]
					: undefined
			}
		>
			{known
				? `${rules} ${rules === 1 ? "check is" : "checks are"} declared by the contracts and expectations of batch tables.`
				: "The checks declared for every dataset, from the contracts and expectations of batch tables."}{" "}
			Their results are not connected yet, so no check is shown as passed or failed.
		</PageHead>
	);
}

export function QualityView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const kept = useKeptSearch("dataset");
	const { current } = useNamespace();
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["quality"],
		queryFn: () => specsApi.quality(),
	});

	// Only offered values count; anything else in the address means no filter.
	const origin = Object.hasOwn(ORIGIN_LABEL, get("origin")) ? (get("origin") as CheckOrigin) : "";
	const severity = SEVERITIES.includes(get("severity")) ? get("severity") : "";
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const query = search.trim().toLowerCase();
	const namespace = get("namespace");
	const filtered = Boolean(origin || severity || namespace || query || sort);
	const place = namespace || current;
	const wanted = get("dataset");

	const mine = (data?.checks ?? []).filter((check) => {
		const found = pathNamespace(check.source_path);
		return !place || !found || found === place || check.table === wanted;
	});
	// Also those outside the menu, such as the namespace of an example.
	const namespaces = [
		...new Set([
			...(data?.checks ?? []).map((check) => pathNamespace(check.source_path) ?? ""),
			namespace,
		]),
	]
		.filter(Boolean)
		.sort();
	const checks = mine.filter(
		(check) =>
			(!origin || check.origin === origin) &&
			(!severity || (check.severity ?? "not stated") === severity) &&
			[check.name, check.table, check.column, check.type, check.description].some((value) =>
				value?.toLowerCase().includes(query),
			),
	);
	const all = byDataset(mine);
	const rows = sortRows(byDataset(checks), sort, SORT_COLUMNS);
	// An example stream declares neither an origin nor a severity.
	const streams = streamsOf(place).filter(
		(stream) => !origin && !severity && streamId(stream).includes(query),
	);

	const fallback = rows[0]?.id ?? (streams[0] ? streamId(streams[0]) : "");
	const open = wanted || fallback;
	const stream = streamById(open);
	const empty = !filtered && !open;
	const href = (id: string) =>
		`/quality?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(kept)), dataset: id })}`;

	if (isPending || isError)
		return (
			<>
				<QualityHeader />
				<section className="panel">
					<div className="pb">
						{isPending ? (
							<LoadingSkeleton label="Loading declared rules..." />
						) : (
							<LoadError
								title="Unable to load quality rules"
								subject="Morax metadata"
								error={error}
								inPanel
								onRetry={() => void refetch()}
							/>
						)}
					</div>
				</section>
			</>
		);

	return (
		<>
			<QualityHeader datasets={all.length} rules={mine.length} namespace={place} />
			<ListWithRecord
				empty={empty}
				list={
					<RecordList
						title="Datasets"
						label="Datasets with declared checks"
						selected={open}
						filtered={filtered}
						empty={empty}
						onClear={() => {
							setSearch("");
							set({ origin: "", severity: "", namespace: "", sort: "" });
						}}
						count={`${filtered ? `${rows.length} of ${all.length}` : all.length}${
							streams.length ? ` · ${streams.length} sample` : ""
						}`}
						filters={
							<>
								<Find
									label="Search rules"
									placeholder="Search checks, datasets or columns…"
									value={search}
									onChange={setSearch}
								/>
								<Choose
									label="Filter origin"
									none="All origins"
									value={origin}
									options={(Object.keys(ORIGIN_LABEL) as CheckOrigin[]).map(
										(value) => ({ value, label: ORIGIN_LABEL[value] }),
									)}
									onChange={(value) => set({ origin: value })}
								/>
								<Choose
									label="Filter severity"
									none="All severities"
									value={severity}
									options={SEVERITIES}
									onChange={(value) => set({ severity: value })}
								/>
								<Choose
									label="Filter namespace"
									none={current ? "This namespace" : "All namespaces"}
									value={namespace}
									options={namespaces}
									onChange={(value) => set({ namespace: value })}
								/>
								<Choose
									label="Sort datasets"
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
								<th scope="col">Checks</th>
								<th scope="col">Status</th>
							</tr>
						</thead>
						<tbody>
							{rows.length === 0 ? (
								<RowNote span={3}>
									{filtered ? (
										"No declared rules. No visible contract or expectations asset declares a rule for this filter."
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
							) : null}
							{rows.map((row) => (
								<RecordRow key={row.id} selected={row.id === open}>
									<td>
										<div className="mono wrap-anywhere">
											<RecordLink
												id={row.id}
												href={href(row.id)}
												selected={row.id === open}
											/>
										</div>
										<Tag tone="acc">table</Tag>
									</td>
									<td>{row.checks.length}</td>
									<td>
										<Tag>{NO_RESULT}</Tag>
									</td>
								</RecordRow>
							))}
							{streams.map((item) => (
								<StreamRow
									key={item.id}
									stream={item}
									href={href(streamId(item))}
									selected={streamId(item) === open}
								/>
							))}
						</tbody>
					</RecordList>
				}
				detail={
					stream ? (
						<StreamQuality key={open} stream={stream} />
					) : open ? (
						<DatasetQuality
							key={open}
							id={open}
							checks={rows.find((row) => row.id === open)?.checks ?? []}
							total={all.find((row) => row.id === open)?.checks.length ?? 0}
							note={data.note}
						/>
					) : null
				}
			/>
		</>
	);
}

const RAIL = [
	{ id: "quality-checks", label: "Checks", icon: "quality" as const },
	{ id: "quality-source", label: "Source", icon: "guide" as const },
];

function DatasetQuality({
	id,
	checks,
	total,
	note,
}: {
	id: string;
	/** The rules that match the filters. */
	checks: DeclaredCheck[];
	total: number;
	note: string;
}) {
	const contracts = useQuery(contractsQuery());
	const hasContract = contracts.data?.some((row) => row.dataset === id);
	const paths = [...new Set(checks.map((check) => check.source_path))];
	return (
		<>
			<SectionRail items={RAIL} />
			<Detail
				icon="quality"
				title={<Breakable text={id} />}
				label={id}
				sections
				actions={
					<>
						<div className="min-w-0">
							<div className="muted">
								Batch table ·{" "}
								{checks.length === total ? total : `${checks.length} of ${total}`}{" "}
								{total === 1 ? "check" : "checks"} declared, no results
							</div>
						</div>
						<button
							type="button"
							className="btn sm"
							onClick={() =>
								toast(
									"Rule changes are made as a merge request to Morax. Nothing was changed.",
								)
							}
						>
							Change rules
						</button>
					</>
				}
			>
				<div id="quality-checks">
					<h3>Checks</h3>
					{total && !checks.length ? (
						<p className="muted">No check of this dataset matches the filter.</p>
					) : (
						<DeclaredRules checks={checks} results />
					)}
				</div>
				<div id="quality-source">
					<h3>Source</h3>
					<p role="note">{note}</p>
					{paths.map((path) => (
						<p key={path} className="muted wrap-anywhere">
							<Breakable text={path} />
						</p>
					))}
					{id === NO_DATASET ? null : (
						<p>
							Dataset: <DatasetLink id={id} />
							{hasContract ? (
								<>
									{" · "}
									<Link
										href={`/contracts/${encodeURIComponent(id)}`}
										className="link"
									>
										View data contract
									</Link>
								</>
							) : null}
						</p>
					)}
				</div>
				<p className="muted">
					Quality is measured where the data is written; this page only reads what is
					declared.
				</p>
			</Detail>
		</>
	);
}

function StreamRow({
	stream,
	href,
	selected,
}: {
	stream: SampleStream;
	href: string;
	selected: boolean;
}) {
	const lines = streamChecks(stream);
	const passed = lines.filter(([state]) => state === "ok").length;
	const attention = lines.some(([state]) => state === "warn" || state === "bad");
	return (
		<RecordRow selected={selected}>
			<td>
				<div className="mono wrap-anywhere">
					<RecordLink id={streamId(stream)} href={href} selected={selected} />
				</div>
				<Tag tone="acc">stream</Tag> <SampleTag />
			</td>
			<td>
				{passed}/{lines.length}
			</td>
			<td>
				<Tag tone={attention ? "warn" : "ok"}>{attention ? "attention" : "healthy"}</Tag>
			</td>
		</RecordRow>
	);
}

/** Consumer health of an example stream. */
function StreamQuality({ stream }: { stream: SampleStream }) {
	const lines = streamChecks(stream);
	const id = streamId(stream);
	return (
		<>
			<SectionRail items={RAIL} />
			<Detail
				icon="quality"
				title={<Breakable text={id} />}
				label={id}
				tags={<SampleTag />}
				sections
				actions={
					<>
						<div className="min-w-0">
							<div className="muted">
								Kafka stream · {lines.filter(([state]) => state === "ok").length} of{" "}
								{lines.length} checks passing
							</div>
						</div>
						<button
							type="button"
							className="btn sm"
							onClick={() => sampleOnly("Change rules")}
						>
							Change rules
						</button>
					</>
				}
			>
				<div id="quality-checks">
					<h3>Checks</h3>
					<CheckLines lines={lines} />
				</div>
				<div id="quality-source">
					<h3>Source</h3>
					<p>Checks come from the focalor consumer and the Data contract.</p>
				</div>
				<p className="muted">
					Sample results. Quality is measured where the data is written; this page only
					reads the results.
				</p>
			</Detail>
		</>
	);
}
