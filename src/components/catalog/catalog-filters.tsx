"use client";

import { type ReactNode, useId, useState } from "react";
import { ExamplesToggle } from "../ui/filters";

/** A filter button. `count` is how many tables of the whole catalog it stands for. */
export function Chip({
	pressed,
	onClick,
	count,
	children,
}: {
	pressed: boolean;
	onClick: () => void;
	count?: number;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			className="chip"
			aria-pressed={pressed}
			title={count === undefined ? undefined : `${count} in the whole catalog`}
			onClick={onClick}
		>
			{children}
		</button>
	);
}

export interface Choice {
	label: string;
	/** Text of the option that switches the filter off. */
	all: string;
	value: string;
	options: { value: string; label: string }[];
	onChange: (value: string) => void;
}

/** The filters that do not fit in the row of chips, opened by a chip of their own. */
export function MoreFilters({
	chips,
	choices,
	examples,
	onExamples,
	note,
}: {
	chips: ReactNode;
	choices: Choice[];
	examples: boolean;
	onExamples: (checked: boolean) => void;
	note?: string;
}) {
	const id = useId();
	const active = choices.filter((choice) => choice.value).length + Number(examples);
	const [open, setOpen] = useState(active > 0);
	return (
		<>
			<div className="chips">
				{chips}
				<button
					type="button"
					className="chip"
					aria-expanded={open}
					aria-controls={id}
					onClick={() => setOpen(!open)}
				>
					More filters{active ? ` (${active})` : ""}
				</button>
			</div>
			{open ? (
				<div id={id} className="grid grid-cols-2 gap-x-3 gap-y-2">
					{choices.map((choice) => (
						<div key={choice.label} className="field">
							<label htmlFor={`${id}-${choice.label}`}>{choice.label}</label>
							<select
								id={`${id}-${choice.label}`}
								value={choice.value}
								onChange={(event) => choice.onChange(event.target.value)}
							>
								<option value="">{choice.all}</option>
								{choice.options.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
						</div>
					))}
					<ExamplesToggle checked={examples} onChange={onExamples} />
					{note ? <p className="muted col-span-2 text-[13px]">{note}</p> : null}
				</div>
			) : null}
		</>
	);
}
