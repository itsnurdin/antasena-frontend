import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Providers } from "@/providers/providers";
import "./globals.css";

const figtree = localFont({
	src: "../fonts/figtree.woff2",
	weight: "300 800",
	variable: "--font-figtree",
	display: "swap",
});
const dmSans = localFont({
	src: "../fonts/dm-sans.woff2",
	weight: "100 900",
	variable: "--font-dm-sans",
	display: "swap",
});
const jetbrains = localFont({
	src: "../fonts/jetbrains-mono.woff2",
	weight: "100 800",
	variable: "--font-jetbrains",
	display: "swap",
});

export const metadata: Metadata = {
	title: { default: "Antasena", template: "%s · Antasena" },
	description: "Self-service data platform: catalog, batch, streams and governance",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html
			lang="en"
			suppressHydrationWarning
			className={`${figtree.variable} ${dmSans.variable} ${jetbrains.variable}`}
		>
			<body>
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
