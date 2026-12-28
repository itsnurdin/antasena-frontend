"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNamespace, useSession } from "@/lib/namespace";
import { operationsApi } from "@/lib/operations-api";
import { SAMPLE_NOTICES } from "@/lib/sample/notices";
import { forgetUnsaved, mayLeave } from "@/lib/unsaved";
import { Ico } from "./ico";
import { SampleTag, Tag } from "./tag";

/** Up to two letters that stand for a person. */
export function initials(name: string): string {
	const words = name.split(/[\s._@-]+/).filter(Boolean);
	return words
		.slice(0, 2)
		.map((word) => word[0].toUpperCase())
		.join("");
}

/** What the folded menu shows for a namespace. */
const SHORT: Record<string, string> = { operations: "OPS", business: "BIZ" };

type PopId = "umenu" | "bellp" | "nsm";

/** The account, notifications and namespace at the foot of the menu, each with a pop-out. */
export function MenuFooter({ narrow }: { narrow: boolean }) {
	const session = useSession();
	const client = useQueryClient();
	const router = useRouter();
	const pathname = usePathname();
	const { resolvedTheme, setTheme } = useTheme();
	const { current, all, choose } = useNamespace();
	const [open, setOpen] = useState<PopId | null>(null);
	const [place, setPlace] = useState({ left: 0, bottom: 0 });
	const [message, setMessage] = useState("");
	const opener = useRef<HTMLButtonElement | null>(null);
	const pop = useRef<HTMLDivElement>(null);

	const close = useCallback((back = false) => {
		setOpen(null);
		if (back) opener.current?.focus();
	}, []);
	const toggle = (id: PopId) => (event: { currentTarget: HTMLButtonElement }) => {
		const button = event.currentTarget;
		opener.current = button;
		if (open === id) return setOpen(null);
		const menu = button.closest(".l1")?.getBoundingClientRect();
		const foot = button.closest(".ft")?.getBoundingClientRect();
		const box = button.getBoundingClientRect();
		if (menu && foot)
			setPlace({
				left: narrow ? 8 : menu.right + 8,
				bottom: Math.max(8, window.innerHeight - (narrow ? foot.top - 8 : box.bottom + 4)),
			});
		setMessage("");
		setOpen(id);
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the pop-out.
	useEffect(() => setOpen(null), [pathname]);
	useEffect(() => {
		if (!open) return;
		const box = pop.current;
		(box?.querySelector<HTMLElement>("button") ?? box)?.focus({ preventScroll: true });
		const outside = (event: Event) => {
			const target = event.target as Node;
			if (box?.contains(target) || opener.current?.contains(target)) return;
			close();
		};
		const key = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				// Only the pop-out closes, not the drawer it was opened from.
				event.stopPropagation();
				return close(true);
			}
			if (event.key !== "Tab" || !box) return;
			// The pop-out is at the end of the page: leaving it goes on from the button that opened it.
			const stops = [...box.querySelectorAll<HTMLElement>("button")];
			const edge = event.shiftKey ? stops[0] : stops.at(-1);
			if (edge && document.activeElement !== edge) return;
			close(true);
			if (event.shiftKey) event.preventDefault();
		};
		document.addEventListener("pointerdown", outside);
		document.addEventListener("focusin", outside);
		document.addEventListener("keydown", key);
		return () => {
			document.removeEventListener("pointerdown", outside);
			document.removeEventListener("focusin", outside);
			document.removeEventListener("keydown", key);
		};
	}, [open, close]);

	const name = session?.display_name || session?.person_id || "";
	const preview = session?.auth_mode === "disabled";
	const role = preview ? "Preview, no sign-in" : "Signed in";
	const dark = resolvedTheme === "dark";
	const go = (href: string) => {
		close();
		if (mayLeave()) router.push(href);
	};
	const signOut = async () => {
		// Asked first: once the session is gone the draft could not be saved.
		if (!mayLeave()) return;
		try {
			await operationsApi.logout();
			forgetUnsaved();
			client.clear();
			window.location.assign("/catalog");
		} catch {
			setMessage("Logout failed. Retry; do not assume the session was revoked.");
		}
	};
	// Outside the menu, whose folded state hides the names of its entries.
	const popup = (id: PopId, className: string, label: string, body: ReactNode) =>
		open === id
			? createPortal(
					<aside className="contents" aria-label={`Menu, ${label}`}>
						{/* biome-ignore lint/a11y/useSemanticElements: a pop-out with links and buttons, not form fields. */}
						<div
							ref={pop}
							id={id}
							className={className}
							role="group"
							aria-label={label}
							tabIndex={-1}
							style={place}
						>
							{body}
						</div>
					</aside>,
					document.getElementById("app") ?? document.body,
				)
			: null;

	return (
		<>
			<div className="ft">
				<button
					type="button"
					className="pf"
					data-tip={`Account ${name}`}
					aria-expanded={open === "umenu"}
					aria-controls="umenu"
					onClick={toggle("umenu")}
				>
					<span className="vh">{`Account ${name}, ${role}`}</span>
					<span className="avt" aria-hidden="true">
						{initials(name)}
					</span>
					<span className="who t" aria-hidden="true">
						<b>{name}</b>
						<small>{preview ? "No sign-in" : role}</small>
					</span>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M8 9l4-4 4 4M8 15l4 4 4-4" />
					</svg>
				</button>
				<button
					type="button"
					className="ib"
					id="bell"
					data-tip="Notifications (sample)"
					aria-label={`Notifications, ${SAMPLE_NOTICES.length} sample entries`}
					aria-expanded={open === "bellp"}
					aria-controls="bellp"
					onClick={toggle("bellp")}
				>
					<Ico name="bellic" />
					<span className="cnt" aria-hidden="true">
						{SAMPLE_NOTICES.length}
					</span>
				</button>
				{current ? (
					<button
						type="button"
						className="nsb"
						data-tip="Switch namespace"
						aria-expanded={open === "nsm"}
						aria-controls="nsm"
						onClick={toggle("nsm")}
					>
						<Ico name="cube" />
						<span className="vh">{`Namespace ${current}, switch`}</span>
						<span className="t" aria-hidden="true">
							{current}
						</span>
						<span className="s" aria-hidden="true">
							{SHORT[current] ?? current.slice(0, 3).toUpperCase()}
						</span>
						<Ico name="chev" className="chv" />
					</button>
				) : null}
			</div>
			{popup(
				"umenu",
				"pop um",
				"Account",
				<>
					<div className="who2">
						<b>{name}</b>
						{session?.email ? <span className="muted">{session.email}</span> : null}
						<span>
							<Tag tone="acc">{role}</Tag>
						</span>
					</div>
					<button type="button" className="ni" onClick={() => go("/settings")}>
						<Ico name="settings" />
						<span className="t">Settings</span>
					</button>
					<button type="button" className="ni" onClick={() => go("/access/roles")}>
						<Ico name="acc_roles" />
						<span className="t">Roles & permissions</span>
					</button>
					<button type="button" className="ni" onClick={() => go("/guidelines")}>
						<Ico name="help" />
						<span className="t">Guidelines</span>
					</button>
					<hr />
					<button
						type="button"
						className="ni"
						onClick={() => setTheme(dark ? "light" : "dark")}
					>
						<Ico name="sun" />
						<span className="vh">{`Switch theme: Appearance, now ${dark ? "dark" : "light"}`}</span>
						<span className="t" aria-hidden="true">
							Appearance
						</span>
						<span className="v" aria-hidden="true">
							{dark ? "Dark" : "Light"}
						</span>
					</button>
					{preview ? null : (
						<>
							<hr />
							<button type="button" className="ni out" onClick={signOut}>
								<Ico name="out" />
								<span className="t">Sign out</span>
							</button>
						</>
					)}
					{message ? (
						<p role="alert" className="note bad">
							{message}
						</p>
					) : null}
				</>,
			)}
			{popup(
				"bellp",
				"pop",
				"Notifications",
				<>
					<header className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
						<b>Notifications</b>
						<SampleTag what="Example entries. This app has no notifications yet." />
					</header>
					<div className="list">
						{SAMPLE_NOTICES.map((notice) => (
							<div key={notice.text}>
								<span
									className="size-[9px] flex-none rounded-full"
									style={{ background: `var(--${notice.tone})` }}
								/>
								<div className="grow">{notice.text}</div>
								<span className="muted mono">{notice.when}</span>
							</div>
						))}
					</div>
				</>,
			)}
			{popup(
				"nsm",
				"pop nm",
				"Namespace",
				<>
					<p>
						{all.length > 1
							? "Some pages still list every namespace you can read"
							: "Your session has one namespace"}
					</p>
					{all.map((item) => (
						<button
							key={item}
							type="button"
							className="ni"
							aria-current={item === current || undefined}
							onClick={() => {
								choose(item);
								close(true);
							}}
						>
							<Ico name="cube" />
							<span className="t">{item}</span>
							{item === current ? <Ico name="tick" /> : null}
						</button>
					))}
				</>,
			)}
		</>
	);
}
