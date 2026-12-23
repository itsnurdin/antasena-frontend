export function Logo({ size = 30 }: { size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 32 32"
			fill="none"
			aria-hidden="true"
			className="shrink-0"
		>
			<rect width="32" height="32" rx="3" fill="#CAAA5B" />
			<path
				d="M6 25.5L16 6l10 19.5"
				stroke="#121B14"
				strokeWidth="3.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<path
				d="M9.6 20.2c2.1-2.7 4.4-2.7 6.4 0s4.3 2.7 6.4 0"
				stroke="#203D28"
				strokeWidth="2.6"
				strokeLinecap="round"
			/>
		</svg>
	);
}
