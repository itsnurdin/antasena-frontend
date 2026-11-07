import { ApiError } from "@/lib/api";
import type { MetadataStatus } from "@/lib/metadata-types";

export function MetadataNotice({ data }: { data: MetadataStatus }) {
	const draft = data.review_status === "draft";
	const preview = Boolean(data.source?.toLowerCase().includes("preview"));
	if (
		data.status === "available" &&
		!data.message &&
		!draft &&
		!preview &&
		data.review_status !== "unverified"
	)
		return null;
	return (
		<div
			className={`rounded-md border p-3 text-[12.5px] ${data.status === "invalid" ? "border-warn bg-warn-soft text-warn" : "border-line bg-surface2 text-muted"}`}
		>
			{preview && (
				<output className="block font-semibold">
					Development preview · local Morax compilation
				</output>
			)}
			{data.review_status === "unverified" && (
				<output className="block">Approval status unverified</output>
			)}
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
		<div className="rounded-md border border-dashed border-line bg-surface2 p-5">
			<p className="font-semibold">{title}</p>
			<output className="block mt-1 max-w-[65ch] text-muted">{message}</output>
		</div>
	);
}

export function MetadataRequestError({
	title,
	error,
	retry,
}: {
	title: string;
	error: Error;
	retry: () => void;
}) {
	const status = error instanceof ApiError ? error.status : undefined;
	return (
		<div>
			<div role="alert">
				<Unavailable
					title={title}
					message={
						status === 403
							? "Your current permissions do not allow this metadata view."
							: status === 401
								? "Your session has expired. Sign in again to continue."
								: "The metadata API could not be reached."
					}
				/>
			</div>
			{status !== 403 && (
				<button type="button" onClick={retry} className="mt-2 underline">
					Retry
				</button>
			)}
		</div>
	);
}
