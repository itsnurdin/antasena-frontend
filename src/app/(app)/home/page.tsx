import { ArrowRight, BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { WorkspaceOverview } from "@/components/workspace/workspace-overview";

export const metadata: Metadata = { title: "Home" };

const SHORTCUTS = [
	{
		href: "/ontology",
		title: "Browse the ontology",
		description: "Business entities, canonical keys and declared relationships.",
	},
	{
		href: "/products",
		title: "Domains & products",
		description: "Who owns each domain and which datasets form a data product.",
	},
	{
		href: "/guidelines",
		title: "Read the guidelines",
		description: "Local preview, missing metadata and request boundaries.",
	},
];

export default function HomePage() {
	return (
		<WorkspaceOverview>
			<Card label="Shortcuts" title="Learn the data" icon={BookOpen}>
				<ul className="grid gap-x-10 gap-y-1 md:grid-cols-3">
					{SHORTCUTS.map(({ href, title, description }) => (
						<li key={href}>
							<Link
								href={href}
								className="group -mx-2 flex items-center justify-between gap-3 rounded-sm px-2 py-1.5 hover:bg-accent-soft"
							>
								<span className="min-w-0">
									<span className="block font-medium">{title}</span>
									<span className="block text-xs text-muted">{description}</span>
								</span>
								<ArrowRight
									size={16}
									aria-hidden="true"
									className="shrink-0 text-muted transition motion-safe:group-hover:translate-x-0.5"
								/>
							</Link>
						</li>
					))}
				</ul>
			</Card>
		</WorkspaceOverview>
	);
}
