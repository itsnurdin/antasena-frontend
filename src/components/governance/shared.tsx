import { AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import type { JsonValue } from "@/lib/spec-types";

export function PageHeader({ title, children }: { title: string; children: ReactNode }) {
	return (
		<div>
			<h1 className="text-2xl font-semibold text-accent">{title}</h1>
			<p className="mt-1 max-w-3xl text-sm text-muted">{children}</p>
		</div>
	);
}

export function BackLink({ href, label }: { href: string; label: string }) {
	return (
		<Link
			href={href}
			className="inline-flex w-fit items-center gap-2 text-sm text-muted hover:text-ink"
		>
			<ArrowLeft size={16} />
			{label}
		</Link>
	);
}

function errorText(error: unknown): string {
	if (error instanceof ApiError && error.status === 403)
		return "You do not have permission to read Morax metadata.";
	return error instanceof Error ? error.message : "Unknown API error";
}

export function LoadError({
	title,
	error,
	onRetry,
}: {
	title: string;
	error: unknown;
	onRetry: () => void;
}) {
	return (
		<div role="alert" className="rounded-md border border-line bg-surface p-4">
			<div className="flex items-center gap-2 text-sm font-semibold text-ink">
				<AlertCircle size={18} />
				{title}
			</div>
			<p className="mt-2 text-sm text-muted">{errorText(error)}</p>
			<button
				type="button"
				onClick={onRetry}
				className="mt-3 rounded-md border border-line px-3 py-2 text-sm text-ink"
			>
				Retry
			</button>
		</div>
	);
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
	return (
		<div className="rounded-md border border-line bg-surface p-8 text-center">
			<p className="font-medium text-ink">{title}</p>
			<p className="mt-1 text-sm text-muted">{children}</p>
		</div>
	);
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="rounded-md border border-line bg-surface p-5">
			<h2 className="mb-4 text-lg font-semibold text-ink">{title}</h2>
			{children}
		</section>
	);
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
			<dd className="break-words text-sm text-ink">{value || "—"}</dd>
		</div>
	);
}

export function Code({ children, label }: { children: string; label: string }) {
	return (
		<figure aria-label={label} className="m-0">
			<pre className="max-h-[32rem] overflow-auto whitespace-pre rounded-md bg-code-bg p-4 font-mono text-xs text-code-ink">
				{children}
			</pre>
		</figure>
	);
}

/** Compact text for a declared JSON value (a tolerance, shorthand parameters, an SLA entry). */
export function jsonText(value: JsonValue | undefined): string {
	if (value === null || value === undefined) return "";
	if (typeof value === "string") return value;
	return JSON.stringify(value);
}
