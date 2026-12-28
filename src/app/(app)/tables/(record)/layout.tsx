import type { ReactNode } from "react";
import { DefinitionsBeside } from "@/components/ui/record-side";

/** Above the record's own segment, so the list stays as it is while records change. */
export default function RecordLayout({ children }: { children: ReactNode }) {
	return <DefinitionsBeside>{children}</DefinitionsBeside>;
}
