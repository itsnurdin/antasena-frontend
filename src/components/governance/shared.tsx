import { ScrollArea } from "@/components/ui/scroll-area";
import type { JsonValue } from "@/lib/spec-types";

export function Code({ children, label }: { children: string; label: string }) {
	return (
		<figure aria-label={label} className="m-0">
			<ScrollArea as="pre" label={`${label}, scrollable`} className="code max-h-[32rem]">
				{children}
			</ScrollArea>
		</figure>
	);
}

/** Compact text for a declared JSON value (a tolerance, shorthand parameters, an SLA entry). */
export function jsonText(value: JsonValue | undefined): string {
	if (value === null || value === undefined) return "";
	if (typeof value === "string") return value;
	return JSON.stringify(value);
}

/** A declared JSON value in plain words: "breaking: 14 days notice; additive: free". */
export function plainText(value: JsonValue | undefined): string {
	if (Array.isArray(value)) return value.map(plainText).join(", ");
	if (value && typeof value === "object")
		return Object.entries(value)
			.map(([key, item]) => `${key.replace(/_/g, " ")}: ${plainText(item)}`)
			.join("; ");
	return jsonText(value) || (value === null || value === undefined ? "" : String(value));
}
