export function ExamplesToggle({
	checked,
	onChange,
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-muted hover:text-ink">
			<input
				type="checkbox"
				className="size-4 accent-accent"
				checked={checked}
				onChange={(event) => onChange(event.target.checked)}
			/>
			Include examples
		</label>
	);
}
