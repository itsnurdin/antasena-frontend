"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Detail, type RailItem, TabRail } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { catalogApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import type { CatalogEntry } from "@/lib/types";
import { AskLilNurdin } from "./ask-lil-nurdin";
import { RecordTags } from "./badges";
import { ColumnsTab, DriftTab } from "./column-tabs";
import { useDatasetMetadata } from "./dataset-metadata";
import { ErdTab } from "./erd-tab";
import { GovernanceTab } from "./governance-tab";
import { LineageTab } from "./lineage-tab";
import { OverviewTab } from "./overview-tab";
import { QualityTab } from "./quality-tab";
import { AccessTab, UsageTab } from "./sample-tabs";

const TABS = [
	{ id: "overview", label: "Overview", icon: "summary" },
	{ id: "columns", label: "Columns", icon: "cols" },
	{ id: "lineage", label: "Lineage", icon: "jobs" },
	{ id: "erd", label: "ERD (ontology)", icon: "ontology" },
	{ id: "quality", label: "Quality", icon: "quality" },
	{ id: "drift", label: "Drift", icon: "drift" },
	{ id: "governance", label: "Governance", icon: "contracts" },
	{ id: "usage", label: "Usage", icon: "use" },
	{ id: "access", label: "Access", icon: "acc_roles" },
] as const satisfies readonly RailItem[];
type TabId = (typeof TABS)[number]["id"];

function asTab(value: string | null | undefined): TabId {
	return TABS.find((tab) => tab.id === value)?.id ?? "overview";
}

function railItems(entry: CatalogEntry | undefined): RailItem[] {
	return TABS.map((tab) => {
		if (!entry) return tab;
		if (tab.id === "columns" && entry.columns.length)
			// The tab's name stays "Columns" for a screen reader; the panel gives the rows.
			return { ...tab, badge: <span aria-hidden="true">{entry.columns.length}</span> };
		if (tab.id === "drift" && entry.drift_count)
			return {
				...tab,
				badge: `${entry.drift_count} ${entry.drift_count === 1 ? "difference" : "differences"}`,
				badgeTone: "warn",
			};
		if (tab.id === "governance" && entry.has_pii)
			return { ...tab, badge: "PII", badgeTone: "warn" };
		return tab;
	});
}

/** Tables of another namespace can be read; who owns them is said before their details. */
function OtherNamespace({ entry }: { entry: CatalogEntry }) {
	const { current } = useNamespace();
	if (!current || !entry.namespace || entry.namespace === current) return null;
	return (
		<div className="chk mb-3">
			<div>
				<span className="dot idle" aria-hidden="true">
					i
				</span>
				<div>
					<b>Namespace {entry.namespace}: open to read</b>
					<div className="muted">
						You are working in {current}. This table belongs to{" "}
						{entry.owner || "another team"}, and its spec changes through a merge
						request. Column values are never shown here.
					</div>
				</div>
			</div>
		</div>
	);
}

/** The metadata behind steward, domain, terms and relationships can still be a draft. */
function DraftTag({ id, on }: { id: string; on: boolean }) {
	const { data } = useDatasetMetadata(id, on);
	if (!on || (data?.review_status !== "draft" && data?.review_status !== "unverified"))
		return null;
	return (
		<span title="Steward, domain, products, terms and relationships come from metadata that a domain owner has not approved yet.">
			<Tag>{data.review_status === "draft" ? "draft metadata" : "unverified metadata"}</Tag>
		</span>
	);
}

/** The tab strip and the open table: two parts of a `Split`, side by side. */
export function TableDetail({
	id,
	onOpen,
	initialTab,
	tab: givenTab,
	onTab,
	focusOnLoad = false,
}: {
	id: string;
	onOpen: (id: string) => void;
	/** First tab when the component keeps the tab itself. */
	initialTab?: string | null;
	/** With `onTab`, the tab is owned by the caller (the catalog keeps it in the address). */
	tab?: string | null;
	onTab?: (tab: TabId) => void;
	/** Move focus to the loaded table (or its error) once. Set only for a user selection. */
	focusOnLoad?: boolean;
}) {
	const [ownTab, setOwnTab] = useState<TabId>(() => asTab(initialTab));
	const tab = onTab ? asTab(givenTab) : ownTab;
	const setTab = onTab ?? setOwnTab;
	const query = useQuery({ queryKey: ["table", id], queryFn: () => catalogApi.table(id) });
	const entry = query.isError ? undefined : query.data;

	// After a selection, keyboard and screen-reader users land on the result. Deep links, reloads
	// and the table shown at first leave focus alone.
	const target = useRef<HTMLElement>(null);
	const focused = useRef(false);
	const settled = !query.isPending;
	useEffect(() => {
		if (!focusOnLoad || !settled || focused.current) return;
		focused.current = true;
		target.current?.focus();
	}, [focusOnLoad, settled]);

	const title = (
		<span ref={target} tabIndex={-1}>
			<Breakable text={id} />
		</span>
	);
	const panel = (body: ReactNode, actions?: ReactNode) => (
		<>
			<TabRail
				label="Table details"
				items={railItems(entry)}
				value={tab}
				onChange={(next) => setTab(asTab(next))}
				panelId="catalog-record"
			/>
			<Detail icon="cols" title={title} label={id} panelId="catalog-record" actions={actions}>
				{body}
			</Detail>
		</>
	);

	if (query.isPending) return panel(<LoadingSkeleton label={`Loading ${id}…`} />);
	if (!entry)
		return panel(
			isNotFound(query.error) ? (
				<p role="alert" className="wrap-anywhere">
					{id} is not in the catalog. It may have been renamed or removed.
				</p>
			) : (
				<LoadError
					inPanel
					title={`Unable to load ${id}`}
					subject={id}
					error={query.error}
					onRetry={() => void query.refetch()}
				/>
			),
		);
	return panel(
		<>
			<OtherNamespace entry={entry} />
			{tab === "overview" ? (
				<div className="secs">
					<OverviewTab entry={entry} />
				</div>
			) : null}
			{tab === "columns" ? <ColumnsTab entry={entry} /> : null}
			{tab === "lineage" ? <LineageTab id={entry.id} onOpen={onOpen} /> : null}
			{tab === "erd" ? <ErdTab entry={entry} onOpen={onOpen} /> : null}
			{tab === "quality" ? <QualityTab id={entry.id} /> : null}
			{tab === "drift" ? <DriftTab entry={entry} /> : null}
			{tab === "governance" ? <GovernanceTab entry={entry} /> : null}
			{tab === "usage" ? <UsageTab /> : null}
			{tab === "access" ? <AccessTab /> : null}
		</>,
		<>
			<div className="min-w-0 basis-35">
				<div className="chips">
					<RecordTags table={entry} />
					<DraftTag
						id={entry.id}
						on={tab === "overview" || tab === "erd" || tab === "governance"}
					/>
				</div>
			</div>
			<AskLilNurdin id={entry.id} />
			<Link href={`/jobs/new?source=${encodeURIComponent(entry.id)}`} className="btn sm pri">
				Use in a new job
			</Link>
		</>,
	);
}
