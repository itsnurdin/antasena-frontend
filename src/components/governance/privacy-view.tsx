"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageHead } from "@/components/portal/page-head";
import { Detail, Duo, type RailItem, TabRail } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { specsApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import { REVEAL_RULES } from "@/lib/sample/privacy";
import { useShowExamples } from "@/lib/show-examples";
import { useUrlFilters } from "@/lib/use-url-filters";
import { canReveal } from "./pii-policy";
import { PlanLines } from "./plan-lines";
import { ColumnPolicy } from "./privacy-policy";
import { RevealForm } from "./privacy-reveal";

const PANEL = "privacy-panel";
const TABS: RailItem[] = [
	{ id: "policy", label: "Column policy", icon: "cols" },
	{ id: "reveal", label: "Reveal values", icon: "lock", badge: "Locked", badgeTone: "bad" },
	{ id: "rules", label: "Rules", icon: "guide" },
];

export function PrivacyHeader({ columns }: { columns?: number }) {
	return (
		<PageHead
			title="Data privacy"
			count={
				columns === undefined
					? undefined
					: {
							n: columns.toLocaleString("en-US"),
							label: `sensitive ${columns === 1 ? "column" : "columns"}`,
						}
			}
			aside={<Tag tone="bad">P7 · locked</Tag>}
		>
			See how sensitive columns are handled. Requests to reveal their values are planned: rbac
			will grant them for a limited time, not as a permanent role.
		</PageHead>
	);
}

export function PrivacyView() {
	const { get, set } = useUrlFilters();
	const { current } = useNamespace();
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;
	const [wanted, setWanted] = useState("");
	const query = useQuery({ queryKey: ["privacy"], queryFn: () => specsApi.privacy() });

	// After a failed refresh the old declarations may no longer be true, or no longer allowed.
	const entries = query.isError
		? undefined
		: query.data?.entries.filter((entry) => includeExample || !entry.example);
	const tab = TABS.some((item) => item.id === get("tab")) ? get("tab") : "policy";
	const setTab = (id: string) => set({ tab: id === "policy" ? "" : id });

	return (
		<>
			<PrivacyHeader
				columns={entries?.reduce((total, entry) => total + entry.pii_columns.length, 0)}
			/>
			<Duo
				rail={
					<TabRail
						label="Data privacy"
						items={TABS}
						value={tab}
						onChange={setTab}
						panelId={PANEL}
					/>
				}
				detail={
					tab === "reveal" ? (
						<RevealForm
							panelId={PANEL}
							wanted={wanted}
							columns={entries
								?.filter((entry) => entry.namespace === current && canReveal(entry))
								.flatMap((entry) =>
									entry.pii_columns.map((column) => `${entry.id}.${column}`),
								)}
						/>
					) : tab === "rules" ? (
						<Detail
							icon="pii"
							title="Rules"
							tags={
								<SampleTag what="The rules planned for the PII service. It is not running yet." />
							}
							panelId={PANEL}
						>
							<div className="chk">
								<PlanLines lines={REVEAL_RULES.map((text) => ["ok", text])} />
							</div>
						</Detail>
					) : (
						<ColumnPolicy
							panelId={PANEL}
							entries={entries}
							note={query.data?.note}
							error={query.isError ? query.error : null}
							onRetry={() => void query.refetch()}
							namespace={current}
							includeExample={includeExample}
							onIncludeExample={(checked) => {
								setStoredExample(checked);
								set({ examples: checked ? "true" : "", classification: "" });
							}}
							onReveal={(column) => {
								setWanted(column);
								setTab("reveal");
								// The button that was pressed goes away with its tab.
								document.getElementById(`${PANEL}-tab-reveal`)?.focus();
							}}
						/>
					)
				}
			/>
		</>
	);
}
