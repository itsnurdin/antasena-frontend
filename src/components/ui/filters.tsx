import { Search } from "lucide-react";

export function SearchBox({
	label,
	placeholder,
	value,
	onChange,
}: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<label className="flex h-9 min-w-56 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
			<Search size={16} className="shrink-0 text-muted" aria-hidden="true" />
			<input
				type="search"
				aria-label={label}
				className="w-full min-w-0 bg-transparent text-sm text-ink outline-none!"
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

export function FilterSelect({
	label,
	all,
	value,
	options,
	onChange,
}: {
	label: string;
	/** Text of the option that switches the filter off. */
	all: string;
	value: string;
	options: (string | { value: string; label: string })[];
	onChange: (value: string) => void;
}) {
	return (
		<select
			aria-label={label}
			className={`control ${value ? "border-accent font-semibold" : ""}`}
			value={value}
			onChange={(event) => onChange(event.target.value)}
		>
			<option value="">{all}</option>
			{options.map((option) => {
				const item = typeof option === "string" ? { value: option, label: option } : option;
				return (
					<option key={item.value} value={item.value}>
						{item.label}
					</option>
				);
			})}
		</select>
	);
}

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
