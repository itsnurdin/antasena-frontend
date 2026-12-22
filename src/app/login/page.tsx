import type { Metadata } from "next";
import { loginUrl } from "@/lib/auth-routes";

export const metadata: Metadata = { title: "Sign in" };

/** Explicit entry route; expired open drafts keep their recovery banner rather than auto-navigation. */
export default async function LoginPage({
	searchParams,
}: {
	searchParams: Promise<{ return?: string | string[] }>;
}) {
	const params = await searchParams;
	const path = typeof params.return === "string" ? params.return : null;
	return (
		<main className="mx-auto max-w-xl space-y-4 px-5 py-16" aria-labelledby="login-title">
			<h1 id="login-title" className="text-2xl font-semibold">
				Sign in to Antasena
			</h1>
			<p>
				Use your organization account. Access requires an administrator-managed membership.
			</p>
			<a className="text-accent underline focus-visible:outline-2" href={loginUrl("", path)}>
				Sign in with organizational SSO
			</a>
			<p className="text-sm">
				An expired session in another tab keeps its unsaved draft. Sign in here, then return
				to that tab.
			</p>
		</main>
	);
}
