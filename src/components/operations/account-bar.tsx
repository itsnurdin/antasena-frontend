"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { operationsApi } from "@/lib/operations-api";
import { forgetUnsaved, mayLeave } from "@/lib/unsaved";

/** Up to two letters that stand for a person. */
function initials(name: string): string {
	const words = name.split(/[\s._@-]+/).filter(Boolean);
	return words
		.slice(0, 2)
		.map((word) => word[0].toUpperCase())
		.join("");
}

/** Who is signed in, and Sign out. It reads the session that SessionBoundary keeps fresh. */
export function AccountBar({
	place = "header",
	compact = false,
}: {
	place?: "header" | "sidebar";
	/** Initials and icons only, for the folded sidebar. */
	compact?: boolean;
}) {
	const client = useQueryClient();
	const [message, setMessage] = useState("");
	const { data } = useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		enabled: false,
	});
	const aside = place === "sidebar";
	if (!data) return aside ? <span className="flex-1" /> : null;
	const preview = data.auth_mode === "disabled";
	const name = data.display_name || data.person_id || "";
	const signOut = async () => {
		// Asked first: once the session is gone the draft could not be saved.
		if (!mayLeave()) return;
		try {
			await operationsApi.logout();
			forgetUnsaved();
			client.clear();
			window.location.assign("/catalog");
		} catch {
			setMessage("Logout failed. Retry; do not assume the session was revoked.");
		}
	};
	return (
		<div
			className={`flex min-w-0 items-center text-xs ${
				aside
					? `flex-1 gap-2 ${compact ? "flex-col" : "flex-wrap"}`
					: "flex-wrap justify-end gap-x-3 gap-y-1"
			}`}
		>
			{aside ? (
				<span
					aria-hidden="true"
					title={compact ? name : undefined}
					className="grid size-9 shrink-0 place-items-center rounded-full bg-[#efe6cc] text-[13px] font-semibold text-[#121b14]"
				>
					{initials(name)}
				</span>
			) : null}
			<div
				className={
					compact
						? "sr-only"
						: `flex min-w-0 flex-col leading-tight ${aside ? "flex-1" : "items-end"}`
				}
			>
				<span
					className="max-w-full truncate font-semibold"
					title={data.email || data.person_id}
				>
					{name}
				</span>
				<span className={`truncate ${aside ? "text-side-mute" : "text-muted"}`}>
					{preview
						? aside
							? "Preview"
							: "Preview · no sign-in"
						: aside
							? "Signed in"
							: "Authenticated session"}
				</span>
			</div>
			{preview ? null : aside ? (
				<button
					type="button"
					aria-label="Sign out"
					title="Sign out"
					onClick={signOut}
					className="grid size-9 shrink-0 place-items-center rounded-md text-side-mute hover:bg-side-hover hover:text-side-fg"
				>
					<LogOut size={16} aria-hidden="true" />
				</button>
			) : (
				<button type="button" className="btn" onClick={signOut}>
					Sign out
				</button>
			)}
			{message && (
				<p
					role="alert"
					className={
						aside
							? "w-full rounded-md bg-bad-soft px-2 py-1 text-bad"
							: "w-full text-right text-bad"
					}
				>
					{message}
				</p>
			)}
		</div>
	);
}

/** The namespaces of this session. Opens the page that explains them; there is nothing to switch. */
export function NamespaceLink({ compact }: { compact: boolean }) {
	const { data } = useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		enabled: false,
	});
	const names = data?.namespaces ?? [];
	if (!names.length) return null;
	const text = names.length === 1 ? names[0] : `${names.length} namespaces`;
	return (
		<Link
			href="/settings"
			title={names.join(", ")}
			className={`mt-1.5 flex min-h-9 items-center gap-2.5 border-t border-side-line pt-1.5 font-medium hover:text-accent ${compact ? "justify-center" : "px-2"}`}
		>
			<Box size={17} aria-hidden="true" className="shrink-0 text-accent" />
			<span className={compact ? "sr-only" : "min-w-0 flex-1 truncate"}>
				<span className="sr-only">Your access: </span>
				{text}
			</span>
			{compact ? null : (
				<ChevronRight size={14} aria-hidden="true" className="shrink-0 text-side-mute" />
			)}
		</Link>
	);
}
