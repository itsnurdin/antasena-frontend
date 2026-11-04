"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { type GitPlan, operationsApi } from "@/lib/operations-api";

export function GitReviewPanel({ id, enabled }: { id: string; enabled: boolean }) {
	const query = useQuery({
		queryKey: ["git-review", id],
		queryFn: () => operationsApi.gitReview(id),
		refetchInterval: 60_000,
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [prepared, setPrepared] = useState<GitPlan | null>(null);
	const plan = query.data?.plan ?? prepared;
	return (
		<section className="space-y-2 border border-line p-3" aria-label="Git review preparation">
			<h3 className="font-semibold">Git review bundle</h3>
			<p>
				Prepare files from this approved job. Live branch writes and PR creation remain
				disabled; approval never schedules a job.
			</p>
			<button
				type="button"
				className="rounded border border-line px-3 py-2"
				disabled={busy || !enabled}
				onClick={async () => {
					setBusy(true);
					setError("");
					try {
						setPrepared(await operationsApi.prepareGit(id));
						await query.refetch();
					} catch (error) {
						setError(error instanceof Error ? error.message : "Preparation failed");
					} finally {
						setBusy(false);
					}
				}}
			>
				Prepare Git review bundle
			</button>
			<button type="button" className="underline" onClick={() => query.refetch()}>
				Refresh Git status
			</button>
			{(error || query.isError) && (
				<p role="alert">{error || "Git review status unavailable."}</p>
			)}
			{plan && (
				<>
					<p className="break-all">
						{plan.repository ?? "Repository not configured"} · base{" "}
						{plan.base_branch ?? "not configured"} · proposed branch {plan.head_branch}
					</p>
					<ul>
						{plan.files.map((f) => (
							<li className="break-all font-mono text-xs" key={f.path}>
								{f.path} · {f.sha256}
							</li>
						))}
					</ul>
					{plan.proposed_file_deletions.length > 0 && (
						<p>
							Proposed asset removals require review:{" "}
							{plan.proposed_file_deletions.join(", ")}
						</p>
					)}
					<pre className="max-h-72 overflow-auto text-xs">{plan.diff}</pre>
					<button
						type="button"
						className="underline"
						onClick={() => {
							const url = URL.createObjectURL(
								new Blob([JSON.stringify(plan, null, 2)], {
									type: "application/json",
								}),
							);
							const a = document.createElement("a");
							a.href = url;
							a.download = "antasena-git-review.json";
							a.click();
							URL.revokeObjectURL(url);
						}}
					>
						Download review bundle JSON
					</button>
				</>
			)}
			{query.data?.provider && <p>{query.data.provider.message}</p>}
			{query.data?.provider?.base_sha && (
				<p className="break-all text-xs">
					Observed base {query.data.provider.base_sha} · protection{" "}
					{query.data.provider.base_protected ? "reported enabled" : "not verified"}
				</p>
			)}
			{query.data?.provider?.review && (
				<a
					className="underline"
					href={query.data.provider.review.url}
					target="_blank"
					rel="noopener noreferrer"
				>
					Observed PR #{query.data.provider.review.number} ·{" "}
					{query.data.provider.review.state}
				</a>
			)}
		</section>
	);
}

export function NotificationsPage() {
	const query = useQuery({
		queryKey: ["notifications"],
		queryFn: operationsApi.notifications,
		refetchInterval: 30_000,
	});
	const [message, setMessage] = useState("");
	return (
		<section className="space-y-3">
			<h1 className="text-2xl font-semibold">Approval notifications</h1>
			<p>
				Visible requests follow your current namespace policy. Notifications do not grant
				permissions or execute changes.
			</p>
			{query.isPending && <output>Reading notifications…</output>}
			{query.isError && (
				<p role="alert">
					Notifications unavailable. No placeholder activity is substituted.
				</p>
			)}
			{query.data?.items.length === 0 && <p>No visible notifications.</p>}
			{query.data?.has_more && (
				<p>Showing the first page; use the API cursor for more retained activity.</p>
			)}
			<ul className="space-y-3">
				{query.data?.items.map((n) => (
					<li className="break-words border border-line p-3" key={n.id}>
						<Link
							className="underline"
							href={`/changes/${encodeURIComponent(n.request_id)}`}
						>
							{n.title}
						</Link>
						<p>
							{n.action} · current status {n.status} ·{" "}
							{new Date(n.at * 1000).toLocaleString()}
						</p>
						{n.read ? (
							<span>Read</span>
						) : (
							<button
								type="button"
								className="underline"
								onClick={async () => {
									try {
										await operationsApi.readNotification(n.id);
										await query.refetch();
									} catch {
										setMessage("Could not mark notification read.");
									}
								}}
							>
								Mark read
							</button>
						)}
					</li>
				))}
			</ul>
			{message && <p role="alert">{message}</p>}
		</section>
	);
}
