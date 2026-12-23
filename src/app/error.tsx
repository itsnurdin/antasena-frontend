"use client";

import { useEffect } from "react";
import { PageError } from "@/components/layout/page-error";

/** For the pages without the app shell (sign-in) and for the shell itself. */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);
	return (
		<main className="grid min-h-screen place-items-center p-5">
			<PageError error={error} retry={retry} />
		</main>
	);
}
