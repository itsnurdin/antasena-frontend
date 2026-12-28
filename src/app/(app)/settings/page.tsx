import type { Metadata } from "next";
import { CursorSetting } from "@/components/cursor/cursor-setting";
import { ProfilePage } from "@/components/operations/profile";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
	return (
		<div className="space-y-4">
			<ProfilePage />
			<CursorSetting />
		</div>
	);
}
