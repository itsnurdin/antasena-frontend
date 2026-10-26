import type { Metadata } from "next";
import { DM_Sans, Figtree, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/providers/providers";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });
const jetbrains = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-jetbrains",
	display: "swap",
});

export const metadata: Metadata = {
	title: "Antasena",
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
