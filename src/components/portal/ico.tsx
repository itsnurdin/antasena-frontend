import type { ReactNode } from "react";

/** The line icons of the shared design, drawn on a 24 by 24 grid. */
const ICONS = {
	acc_req: (
		<>
			<circle cx="8" cy="15" r="3.5" />
			<path d="M10.5 12.5L20 3M16 7l3 3" />
		</>
	),
	acc_roles: (
		<>
			<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
			<path d="M9 12l2 2 4-4" />
		</>
	),
	access: (
		<>
			<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
			<path d="M9 12l2 2 4-4" />
		</>
	),
	assistant: (
		<>
			<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
		</>
	),
	audit: (
		<>
			<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" />
		</>
	),
	bellic: (
		<>
			<path d="M6 17V11a6 6 0 0112 0v6l2 1H4zM10 21h4" />
		</>
	),
	build: (
		<>
			<path d="M12 5v14M5 12h14" />
		</>
	),
	catalog: (
		<>
			<path d="M4 5c0-1.5 3.6-2.5 8-2.5S20 3.5 20 5v14c0 1.5-3.6 2.5-8 2.5S4 20.5 4 19zM4 12c0 1.5 3.6 2.5 8 2.5s8-1 8-2.5" />
		</>
	),
	chev: (
		<>
			<path d="M6 9l6 6 6-6" />
		</>
	),
	close: (
		<>
			<path d="M6 6l12 12M18 6L6 18" />
		</>
	),
	colm: (
		<>
			<path d="M5 4h14v16H5zM10 4v16M14 4v16" />
		</>
	),
	cols: (
		<>
			<path d="M4 5h16v14H4zM4 10h16M10 10v9M15 10v9" />
		</>
	),
	colz: (
		<>
			<rect x="4.500" y="5" width="6" height="14" rx="1.500" />
			<rect x="13.500" y="5" width="6" height="14" rx="1.500" />
		</>
	),
	contracts: (
		<>
			<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" />
		</>
	),
	coverage: (
		<>
			<path d="M4 6h16M4 12h16M4 18h10M17 17l2 2 3-4" />
		</>
	),
	cube: (
		<>
			<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
			<path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
		</>
	),
	drift: (
		<>
			<path d="M4 8h13l-3-3M20 16H7l3 3" />
		</>
	),
	enter: (
		<>
			<path d="M19 6v5a3 3 0 01-3 3H6M9.500 10.500L6 14l3.500 3.500" />
		</>
	),
	find: (
		<>
			<circle cx="11" cy="11" r="6.5" />
			<path d="M16 16l4 4" />
		</>
	),
	fold: (
		<>
			<rect x="3.500" y="4.500" width="17" height="15" rx="3" />
			<path d="M8.500 4.500v15M15.500 9.500L13 12l2.500 2.500" />
		</>
	),
	glossary: (
		<>
			<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6" />
		</>
	),
	guide: (
		<>
			<path d="M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4zM9 8h6M9 12h6" />
		</>
	),
	help: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M9.6 9.4a2.5 2.5 0 114 2c-1 .7-1.6 1.2-1.6 2.2M12 16.6v.1" />
		</>
	),
	hist: (
		<>
			<path d="M4 12a8 8 0 108-8 8 8 0 00-7 4M4 4v4h4M12 8v4l3 2" />
		</>
	),
	home: (
		<>
			<path d="M4 5h16v11H9l-5 4z" />
		</>
	),
	info: (
		<>
			<circle cx="12" cy="12" r="8.500" />
			<path d="M12 11v5M12 8v.1" />
		</>
	),
	jobs: (
		<>
			<circle cx="5" cy="6" r="2" />
			<circle cx="5" cy="18" r="2" />
			<circle cx="19" cy="12" r="2" />
			<path d="M7 6h4a4 4 0 014 4v0M7 18h4a4 4 0 004-4v0" />
		</>
	),
	lock: (
		<>
			<rect x="5" y="11" width="14" height="9" rx="2" />
			<path d="M8 11V8a4 4 0 018 0v3" />
		</>
	),
	mcp: (
		<>
			<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 01-12 0zM12 18v3" />
		</>
	),
	menu: (
		<>
			<path d="M4 7h16M4 12h16M4 17h16" />
		</>
	),
	ontology: (
		<>
			<circle cx="6" cy="6" r="2.5" />
			<circle cx="18" cy="6" r="2.5" />
			<circle cx="12" cy="18" r="2.5" />
			<path d="M8.3 7l2.6 8.6M15.7 7l-2.6 8.6M8.5 6h7" />
		</>
	),
	out: (
		<>
			<path d="M10 4H5v16h5M9 12h11M16.500 8.500L20 12l-3.500 3.500" />
		</>
	),
	pane: (
		<>
			<rect x="4" y="5" width="16" height="14" rx="2" />
			<path d="M8 5v14M15 5v14" />
			<path d="M10.4 7.5h2.200v9h-2.200z" fill="currentColor" />
		</>
	),
	pii: (
		<>
			<rect x="5" y="11" width="14" height="9" rx="2" />
			<path d="M8 11V8a4 4 0 018 0v3M12 15v2" />
		</>
	),
	products: (
		<>
			<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
			<path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
		</>
	),
	pulse: (
		<>
			<path d="M3 12.500h4l2.500-6.500 4 12.500 2.500-6h5" />
		</>
	),
	quality: (
		<>
			<path d="M4 12l5 5L20 6" />
			<path d="M4 20h16" />
		</>
	),
	rail: (
		<>
			<rect x="3.5" y="4" width="17" height="16" rx="3" />
			<path d="M8.5 8.5v7M15.5 9l-3 3 3 3" />
		</>
	),
	resources: (
		<>
			<rect x="4" y="4" width="16" height="6" rx="1.5" />
			<rect x="4" y="14" width="16" height="6" rx="1.5" />
			<path d="M8 7h.01M8 17h.01" />
		</>
	),
	reviews: (
		<>
			<circle cx="6" cy="5" r="2" />
			<circle cx="6" cy="19" r="2" />
			<circle cx="18" cy="9" r="2" />
			<path d="M6 7v10M18 11c0 4-6 3-12 6" />
		</>
	),
	roadmap: (
		<>
			<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />
		</>
	),
	rows: (
		<>
			<rect x="5" y="4.500" width="14" height="6" rx="1.500" />
			<rect x="5" y="13.500" width="14" height="6" rx="1.500" />
		</>
	),
	runs: (
		<>
			<path d="M7 4l13 8-13 8z" />
		</>
	),
	schemas: (
		<>
			<path d="M8 4C6 4 6 6 6 8s0 3-2 4c2 1 2 2 2 4s0 4 2 4M16 4c2 0 2 2 2 4s0 3 2 4c-2 1-2 2-2 4s0 4-2 4" />
		</>
	),
	settings: (
		<>
			<circle cx="12" cy="12" r="3" />
			<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
		</>
	),
	stream_build: (
		<>
			<path d="M3 12c3-3 5 3 9 0s6-3 6 0M19 15v6M16 18h6" />
		</>
	),
	streams: (
		<>
			<path d="M3 8c3-3 5 3 9 0s6-3 9 0M3 16c3-3 5 3 9 0s6-3 9 0" />
		</>
	),
	summary: (
		<>
			<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
		</>
	),
	sun: (
		<>
			<circle cx="12" cy="12" r="4" />
			<path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
		</>
	),
	tick: (
		<>
			<path d="M5 12.500l4.500 4.500L19 7.500" />
		</>
	),
	unfold: (
		<>
			<rect x="3.500" y="4.500" width="17" height="15" rx="3" />
			<path d="M8.500 4.500v15M13 9.500l2.500 2.500-2.500 2.500" />
		</>
	),
	updown: (
		<>
			<path d="M8 9l4-4 4 4M8 15l4 4 4-4" />
		</>
	),
	use: (
		<>
			<path d="M5 20V12M10 20V5M15 20v-6M20 20V9" />
		</>
	),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

/** One icon. Its size, stroke and colour come from the element around it. */
export function Ico({ name, className }: { name: IconName; className?: string }) {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
			{ICONS[name]}
		</svg>
	);
}
