import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { SessionBoundary } from "@/components/operations/session-boundary";

export default function AppLayout({ children }: { children: ReactNode }) {
	return (
		<SessionBoundary>
			<AppShell>{children}</AppShell>
		</SessionBoundary>
	);
}
