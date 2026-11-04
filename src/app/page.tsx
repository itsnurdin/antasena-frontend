import { redirect } from "next/navigation";
import { AuthErrorView } from "@/components/operations/auth-error-view";
import { firstParam } from "@/lib/auth-errors";

// A failed browser login lands here as `/?auth_error=<code>`; a normal visit goes to the catalog.
export default async function Home({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const code = firstParam((await searchParams).auth_error);
	if (code === undefined) redirect("/catalog");
	return <AuthErrorView code={code} />;
}
