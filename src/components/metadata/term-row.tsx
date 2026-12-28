import Link from "next/link";
import type { ReactNode } from "react";
import { RecordRow } from "@/components/governance/record-list";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { Absent } from "./term-record";

/** One term in the list. The link in its first cell covers the row. */
export function TermRow({
	href,
	name,
	id,
	domain,
	selected,
	children,
}: {
	href: string;
	name: string;
	id: string;
	domain: string | null;
	selected: boolean;
	/** The owner or the status. */
	children: ReactNode;
}) {
	return (
		<RecordRow selected={selected}>
			<td>
				<Link
					href={href}
					scroll={false}
					aria-current={selected ? "true" : undefined}
					aria-label={name}
					className="after:absolute after:inset-0 after:content-['']"
				>
					<b>{name}</b>
				</Link>
				<div className="muted mono">
					<Breakable text={id} />
				</div>
			</td>
			<td>{domain ? <Tag tone="acc">{domain}</Tag> : <Absent />}</td>
			<td>{children}</td>
		</RecordRow>
	);
}
