import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui/page-title";

export const metadata: Metadata = { title: "Guidelines" };

export default function GuidelinesPage() {
	return (
		<div className="space-y-6">
			<PageTitle eyebrow="MORE" title="Guidelines">
				<p>How to read definitions, evidence and request boundaries in Antasena.</p>
			</PageTitle>
			<article className="max-w-3xl space-y-6">
				<section className="space-y-2">
					<h2 className="text-xl">Read definitions and evidence separately</h2>
					<p>
						Morax provides dataset and job definitions. Live ClickHouse columns and row
						estimates appear only when the connection is available. A definition does
						not establish that a table exists or a pipeline succeeded.
					</p>
					<p>
						Ontology, glossary and product pages show declared metadata. Missing
						declarations and unconfigured quality or usage integrations do not imply a
						passing result.
					</p>
				</section>
				<section className="space-y-2">
					<h2 className="text-xl">Local preview</h2>
					<p>
						The isolated development preview lets you browse without Google sign-in. It
						does not represent organizational access. Workflow saving and AI chat
						require configured identity and remain unavailable in this mode.
					</p>
					<p>
						Local example data is synthetic. Airflow history describes individual runs;
						it is not a platform-wide health assessment.
					</p>
				</section>
				<section className="space-y-2">
					<h2 className="text-xl">Requests are records</h2>
					<p>
						Where enabled, saving a job, metadata or access request records your
						proposal. It never deploys a job, changes a dataset or grants access.
						Maintainers review job and metadata changes through Morax merge requests;
						access decisions belong to the access-policy process.
					</p>
					<p>
						Never put passwords, tokens or personal data into drafts or companion
						questions. AI answers can be mistaken; review them before using them.
					</p>
				</section>
				<Link href="/home" className="text-accent underline">
					Back to Home
				</Link>
			</article>
		</div>
	);
}
