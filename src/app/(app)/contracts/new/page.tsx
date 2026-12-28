import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractWizard, WizardHeader } from "@/components/governance/contract-wizard";

export const metadata: Metadata = { title: "New data contract" };

export default function NewContractPage() {
	// A new version is asked for in the address, which is only known in the browser.
	return (
		<Suspense fallback={<WizardHeader />}>
			<ContractWizard />
		</Suspense>
	);
}
