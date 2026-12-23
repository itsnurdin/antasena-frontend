"use client";

import { useEffect } from "react";

/**
 * Last resort, when the root layout itself breaks. It replaces the whole document, so the app's
 * styles, fonts and theme are not there: everything it needs is on the elements.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);
	return (
		<html lang="en" style={{ colorScheme: "light dark" }}>
			<body
				style={{
					display: "grid",
					minHeight: "100vh",
					margin: 0,
					placeItems: "center",
					fontFamily: '"Segoe UI", system-ui, sans-serif',
				}}
			>
				<title>Antasena stopped working</title>
				<main style={{ maxWidth: "32rem", padding: "20px" }}>
					<h1 style={{ fontSize: "24px" }}>Antasena stopped working</h1>
					<p>
						Something went wrong while loading the app. Nothing was sent or changed by
						this error.
					</p>
					<button
						type="button"
						onClick={retry}
						style={{
							marginTop: "16px",
							padding: "8px 16px",
							border: "1px solid",
							borderRadius: "8px",
						}}
					>
						Try again
					</button>
				</main>
			</body>
		</html>
	);
}
