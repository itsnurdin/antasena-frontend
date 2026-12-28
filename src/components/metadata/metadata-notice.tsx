import type { ReactNode } from "react";
import { Tag } from "@/components/portal/tag";
import { LoadError } from "@/components/ui/load-error";
import type { MetadataStatus } from "@/lib/metadata-types";

const isPreview = (data: MetadataStatus) => Boolean(data.source?.toLowerCase().includes("preview"));

/**
 * The right end of a page box: the page's own tag, and whether the metadata was approved. One
 * element, as `PageHead` expects.
 */
export function ReviewTags({ data, children }: { data?: MetadataStatus; children?: ReactNode }) {
	const draft = data?.review_status === "draft";
	const unverified = data?.review_status === "unverified";
	const preview = data ? isPreview(data) : false;
	return (
		<div className="chips max-w-[300px] justify-end @max-[1080px]/page:max-w-none">
			{children}
			{preview ? <Tag tone="warn">Development preview · local Morax compilation</Tag> : null}
			{unverified ? <Tag tone="warn">Approval status unverified</Tag> : null}
			{draft ? (
				<span className="tag warn" title="Draft metadata · awaiting domain-owner approval">
					Draft, not approved yet
				</span>
			) : null}
		</div>
	);
}

export function MetadataNotice({
	data,
	tagged = false,
}: {
	data: MetadataStatus;
	/** The page shows `ReviewTags`, so the approval status is not said again here. */
	tagged?: boolean;
}) {
	const draft = !tagged && data.review_status === "draft";
	const preview = !tagged && isPreview(data);
	const unverified = !tagged && data.review_status === "unverified";
	if (
		data.status === "available" &&
		!data.message &&
		!(tagged && data.diagnostics.length) &&
		!draft &&
		!preview &&
		!unverified
	)
		return null;
	return (
		<div
			className={`notice ${data.status === "invalid" ? "border-warn bg-warn-soft text-warn" : "text-muted"}`}
		>
			{preview && (
				<output className="block font-semibold">
					Development preview · local Morax compilation
				</output>
			)}
			{unverified && <output className="block">Approval status unverified</output>}
			{draft && (
				<output className="block font-semibold">
					Draft metadata · awaiting domain-owner approval
				</output>
			)}
			{(data.message || data.status !== "available") && (
				<output className="block">{data.message ?? "Metadata is not available."}</output>
			)}
			{data.diagnostics.length > 0 && (
				<details className="mt-2">
					<summary className="cursor-pointer">
						Validation diagnostics ({data.diagnostics.length})
					</summary>
					<ul className="mt-2 space-y-1">
						{data.diagnostics.map((d, index) => (
							<li key={`${d.path}:${index}`}>
								<code>{d.path}</code>: {d.message}
							</li>
						))}
					</ul>
				</details>
			)}
		</div>
	);
}

export function Unavailable({ title, message }: { title: string; message: string }) {
	return (
		<div className="rounded-lg border border-dashed border-line bg-surface2 p-5">
			<p className="font-semibold">{title}</p>
			<output className="block mt-1 max-w-[65ch] text-muted">{message}</output>
		</div>
	);
}

export function MetadataRequestError({
	title,
	error,
	message = "This metadata could not be read.",
	inPanel,
	retry,
}: {
	title: string;
	error: Error;
	message?: string;
	inPanel?: boolean;
	retry: () => void;
}) {
	return (
		<LoadError
			title={title}
			subject="this metadata"
			error={error}
			message={message}
			inPanel={inPanel}
			onRetry={retry}
		/>
	);
}
