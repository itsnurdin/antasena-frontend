import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface RailSection {
	/** The id of the section in the page. */
	id: string;
	label: string;
	icon: LucideIcon;
}

/** A record with a rail on its right that jumps to its sections. Everything stays on the page. */
export function WithRail({ sections, children }: { sections: RailSection[]; children: ReactNode }) {
	return (
		<div className="flex min-w-0 items-start gap-3">
			<div className="@container flex min-w-0 flex-1 flex-col gap-3">{children}</div>
			<nav aria-label="Sections" className="rail max-[1599px]:hidden">
				{sections.map(({ id, label, icon: Icon }) => (
					<a key={id} href={`#${id}`}>
						<Icon size={19} strokeWidth={1.7} aria-hidden="true" />
						{label}
					</a>
				))}
			</nav>
		</div>
	);
}
