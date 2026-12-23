import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/ui/page-title";
import { returnTo } from "@/lib/list-place";
import type { JsonValue } from "@/lib/spec-types";
import { listHref } from "@/lib/use-url-filters";

export function PageHeader({
	title,
	eyebrow = "GOVERNANCE",
	children,
}: {
	title: string;
	eyebrow?: string;
	children: ReactNode;
}) {
	return (
		<PageTitle eyebrow={eyebrow} title={title}>
			<p>{children}</p>
		</PageTitle>
	);
}

/** Returns to a list with the filters and sort it was left with. */
export function BackLink({ href, label }: { href: string; label: string }) {
	const back = listHref(href);
	return (
		<Link
			href={back}
			onClick={() => returnTo(back)}
			className="inline-flex w-fit items-center gap-2 text-sm text-muted hover:text-ink"
		>
			<ArrowLeft size={16} />
			{label}
		</Link>
	);
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
	return (
		<div className="rounded-lg border border-line bg-surface p-8 text-center">
			<p className="font-medium text-ink">{title}</p>
			<p className="mt-1 text-sm text-muted">{children}</p>
		</div>
	);
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="rounded-lg border border-line bg-surface p-5">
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
