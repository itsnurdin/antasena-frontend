import type { ReactNode } from "react";
import { FullLogo } from "@/components/ui/logo";

/** The page shown instead of the app: sign-in, a failed sign-in, or a server without sign-in. */
export function AuthCard({
	label,
	title,
	children,
}: {
	label: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<main className="grid min-h-screen place-items-center p-6">
			<section
				aria-label={label}
				className="w-full max-w-lg space-y-4 rounded-xl border border-line bg-surface p-8 shadow-sm"
			>
				<div className="flex justify-center pb-2">
					<FullLogo />
				</div>
				<h1>{title}</h1>
				{children}
			</section>
		</main>
	);
}

export const SIGN_IN_BUTTON = "btn btn-primary";
