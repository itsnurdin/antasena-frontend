import type { ReactNode } from "react";
import { OctoCursor } from "@/components/cursor/octo-cursor";
import { AppShell } from "@/components/layout/app-shell";
import { SessionBoundary } from "@/components/operations/session-boundary";

export default function AppLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<SessionBoundary>
				<AppShell>{children}</AppShell>
			</SessionBoundary>
			<OctoCursor />
		</>
	);
}
