import type { ReactNode } from "react";
import { CursorSetting } from "@/components/cursor/cursor-setting";

/** Settings, followed by the choices that are kept in this browser only. */
export default function SettingsLayout({ children }: { children: ReactNode }) {
	return (
		<div className="space-y-4">
			{children}
			<CursorSetting />
		</div>
	);
}
