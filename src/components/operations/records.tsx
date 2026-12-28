"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
	type Draft,
	type Kind,
	operationsApi,
	type Session,
	type Validation,
	type WorkflowRequest,
} from "@/lib/operations-api";
import { useUnsavedGuard } from "@/lib/unsaved";

/** The backend answers 404 for every workflow route while the operator has them switched off. */
export const DISABLED_MESSAGE = "Workflow records are disabled by the operator.";

/** What to do instead, while records are switched off. */
export const NEXT_STEP: Record<Kind, string> = {
	job: "To add or change a job, open a merge request in Morax. A maintainer reviews and merges it there.",
	metadata:
		"To change metadata, open a merge request in Morax. A maintainer reviews and merges it there.",
	access: "Access is decided in the RBAC repository, so ask for it there.",
};

/** Where the real decision for a record happens. Antasena only keeps the record (IP-2). */
export const DECISION: Record<Kind, string> = {
	job: "This is a record only. The real approval is the merge request in Morax: a maintainer reviews and merges it there. Nothing is changed by this page.",
	metadata:
		"This is a record only. The real approval is the merge request in Morax: a maintainer reviews and merges it there. Nothing is changed by this page.",
	access: "This is a record only. Access is decided in the RBAC repository, not here, and nothing is granted by this page.",
};

/** Application policy from /me: the permission is held and the namespace is one of the person's. */
export function can(session: Session, action: string, namespace: string) {
	return (
		(session.permissions ?? []).includes(action) &&
		(session.namespaces ?? []).includes(namespace)
	);
}

export function useSessionQuery() {
	return useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
}

/** The records the person may read, newest first, a page at a time. */
export function useRecords(enabled: boolean) {
	const list = useInfiniteQuery({
		queryKey: ["requests"],
		queryFn: ({ pageParam }) => operationsApi.list(pageParam),
		initialPageParam: 0,
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((count, page) => count + page.items.length, 0);
			return last.items.length > 0 && loaded < last.total ? loaded : undefined;
		},
		enabled,
	});
	// A failed refresh (e.g. authorization withdrawn) hides what was shown; only a failed
	// "load older" keeps the pages already loaded. Offsets shift if a record is created
	// between loads, so each record is shown once.
	const failed = list.isError && !list.isFetchNextPageError;
	const pages = failed ? undefined : list.data?.pages;
	const items = pages && [
		...new Map(
			pages.flatMap((page) => page.items).map((record) => [record.id, record]),
		).values(),
	];
	return { list, failed, items, total: pages?.[pages.length - 1].total ?? 0 };
}

/**
 * Checks and saves one draft. A result describes the draft it was given, so any edit withdraws it,
 * and the same draft cannot be recorded twice by a second click.
 */
export function useRecordDraft({
	allowed,
	guard = true,
	draft,
	onSaved,
}: {
	/** Records are on and the person may submit in the chosen namespace. */
	allowed: boolean;
	/** False for a preview that can never be saved, so leaving it asks nothing. */
	guard?: boolean;
	/** Throws with a message for the reader when the input cannot be sent. */
	draft: () => Draft;
	onSaved?: (item: WorkflowRequest) => void;
}) {
	const [saved, setSaved] = useState<WorkflowRequest | null>(null);
	const [message, setMessage] = useState("");
	const [preview, setPreview] = useState<Validation | null>(null);
	const [busy, setBusy] = useState(false);
	/** Something is typed that no record holds yet. */
	const [dirty, setDirty] = useState(false);
	const edits = useRef(0);
	useUnsavedGuard(dirty && guard);
	// The buttons are off while a request runs, which drops the focus; the pressed one gets it back.
	const pressed = useRef<Element | null>(null);
	useEffect(() => {
		if (busy) return;
		const button = pressed.current;
		pressed.current = null;
		if (button instanceof HTMLElement && document.activeElement === document.body)
			button.focus();
	}, [busy]);

	function clear(isDirty: boolean) {
		edits.current += 1;
		setDirty(isDirty);
		setPreview(null);
		setSaved(null);
		setMessage("");
	}
	/** Runs one request at a time and shows its failure. */
	async function attempt(work: () => Promise<void>) {
		pressed.current = document.activeElement;
		setBusy(true);
		setMessage("");
		try {
			await work();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Operation failed");
		} finally {
			setBusy(false);
		}
	}
	const validate = () =>
		allowed &&
		attempt(async () => {
			const sent = edits.current;
			const result = await operationsApi.validateJob(draft());
			if (edits.current === sent) setPreview(result);
		});
	const save = () =>
		allowed &&
		attempt(async () => {
			const sent = edits.current;
			const result = await operationsApi.save(draft());
			onSaved?.(result);
			if (edits.current !== sent)
				return setMessage(
					"Record saved without your latest edits. Save again to record them.",
				);
			setSaved(result);
			setPreview(result.body.validation);
			setDirty(false);
			setMessage("Record saved. No upstream change was made.");
		});
	return {
		busy,
		message,
		saved,
		preview,
		dirty,
		edited: () => clear(true),
		reset: () => clear(false),
		attempt,
		validate,
		save,
		canSave: allowed && !busy && saved === null,
	};
}

/** What came back from the last check or save, under the buttons. */
export function RecordResult({
	message,
	saved,
}: {
	message: string;
	saved: WorkflowRequest | null;
}) {
	return (
		<>
			{message && <output className="mt-3 block whitespace-pre-wrap">{message}</output>}
			{saved && (
				<p className="mt-1">
					Record {saved.id} · {saved.status} · Applied: {saved.applied ? "yes" : "no"} ·
					Execution: {saved.execution} ·{" "}
					<Link href="/changes" className="link">
						See all requests
					</Link>
				</p>
			)}
		</>
	);
}
