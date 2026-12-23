import type { Metadata } from "next";
import { AuthCard, SIGN_IN_BUTTON } from "@/components/operations/auth-card";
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
		<main>
			<AuthCard label="Sign in" title="Sign in to Antasena">
				<p>
					Use your organization account. Access requires an administrator-managed
					membership.
				</p>
				<a className={SIGN_IN_BUTTON} href={loginUrl("", path)}>
					Sign in with organizational SSO
				</a>
				<p className="text-sm text-muted">
					An expired session in another tab keeps its unsaved draft. Sign in here, then
					return to that tab.
				</p>
			</AuthCard>
		</main>
	);
}
