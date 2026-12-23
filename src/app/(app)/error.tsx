"use client";

import { useEffect } from "react";
import { PageError } from "@/components/layout/page-error";

/** A page that breaks loses only itself: the sidebar, search and session stay. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);
	return <PageError error={error} retry={retry} />;
}
