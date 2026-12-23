import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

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
		<div className="grid min-h-screen place-items-center p-6">
			<section
				aria-label={label}
				className="w-full max-w-lg space-y-4 rounded-xl border border-line bg-surface p-8 shadow-sm"
			>
				<div className="flex items-center gap-2.5">
					<Logo />
					<b className="font-mono text-sm tracking-[0.14em]">ANTASENA</b>
				</div>
				<h1 className="text-2xl">{title}</h1>
				{children}
			</section>
		</div>
	);
}

export const SIGN_IN_BUTTON =
	"inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-accent-ink hover:opacity-90";
