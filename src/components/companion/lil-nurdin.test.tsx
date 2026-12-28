import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { assistantApi } from "@/lib/assistant-api";
import type { Session } from "@/lib/operations-api";
import { clampPosition, LilNurdinCompanion } from "./lil-nurdin";
import { PetSprite } from "./pet-sprite";

vi.mock("next/navigation", () => ({
	usePathname: () => "/catalog",
	useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/assistant-api", async (original) => ({
	...(await original<typeof import("@/lib/assistant-api")>()),
	assistantApi: { capabilities: vi.fn(), ask: vi.fn(), datasets: vi.fn() },
}));
const session: Session = {
	person_id: "fixture-person",
	display_name: "Fixture",
	email: "fixture@example.test",
	permissions: [],
	namespaces: ["fixture"],
	auth_mode: "oidc",
	access_expires_at: null,
	workflows_enabled: false,
};
const configuration = {
	name: "Lil Nurdin",
	state: "ready" as const,
	provider: "openai",
	model: "fixture-model",
	execution: "disabled" as const,
	message: "Questions only",
};
const answer = {
	answer: "A workflow is recorded, not applied.",
	provider: "openai",
	model: "fixture-model",
	request_id: "fixture-request",
	truncated: false,
	execution: "disabled" as const,
};

function view() {
	// The real SessionBoundary keeps this query mounted; retain its seeded equivalent here.
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } },
	});
	client.setQueryData(["session"], session);
	return {
		client,
		...render(
			<QueryClientProvider client={client}>
				<LilNurdinCompanion />
			</QueryClientProvider>,
		),
	};
}
async function open() {
	fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
	await screen.findByRole("dialog", { name: "Lil Nurdin" });
	fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
	await waitFor(() =>
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			false,
		),
	);
}
beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
	vi.mocked(assistantApi.capabilities).mockResolvedValue(configuration);
	vi.mocked(assistantApi.ask).mockResolvedValue(answer);
});

it("opens local help without a session or API request, then keeps AI context separate", async () => {
	const { client } = view();
	act(() => client.setQueryData(["session"], { ...session, auth_mode: "disabled" }));
	fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
	expect(screen.getByText("Built-in local help")).toBeTruthy();
	expect(assistantApi.capabilities).not.toHaveBeenCalled();
	expect(assistantApi.ask).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
	expect(screen.getByText(/An active organizational session is required/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Local help" }));
	expect(screen.getByText("Built-in local help")).toBeTruthy();
});

it("renders all sixteen populated look tiles and stops tracking when paused", () => {
	const { rerender } = render(<PetSprite lookDirection={0} />);
	for (let direction = 0; direction < 16; direction++) {
		rerender(<PetSprite lookDirection={direction} />);
		const sprite = screen.getByTestId("pet-sprite");
		expect(sprite.getAttribute("data-frame")).toBe(`look:${direction}`);
		expect(sprite.style.backgroundPosition).toBe(
			`${-(direction % 8) * 120}px ${-(9 + Math.floor(direction / 8)) * 130}px`,
		);
	}
	rerender(<PetSprite lookDirection={4} paused />);
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
	rerender(<PetSprite lookDirection={99} />);
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
});

it("plays the extra expression row without entering its blank cells", () => {
	vi.useFakeTimers();
	render(<PetSprite mood="curious" />);
	act(() => vi.advanceTimersByTime(900));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("curious:5");
	act(() => vi.advanceTimersByTime(180));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("curious:0");
});

it("follows mouse direction while idle and clears the pose when focus leaves", async () => {
	view();
	await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
	fireEvent.pointerMove(window, { pointerType: "mouse", clientX: 100, clientY: 100 });
	await waitFor(() =>
		expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("look:6"),
	);
	fireEvent.blur(window);
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^idle:/);
});

it("cancels pending AI work and discards conversation when returning to local help", async () => {
	vi.mocked(assistantApi.ask).mockImplementation(() => new Promise(() => {}));
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Private draft" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	const signal = vi.mocked(assistantApi.ask).mock.calls[0][2];
	fireEvent.click(screen.getByRole("button", { name: "Local help" }));
	expect(signal.aborted).toBe(true);
	expect(screen.queryByText("Private draft")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe("");
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.resetAllMocks();
	vi.unstubAllGlobals();
});

it("uses the exact DCI logo on the original sprite and supports hiding and keyboard movement", async () => {
	view();
	const pet = await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
	expect(screen.getByTestId("hoodie-patch").style.backgroundImage).toContain("dci-logo.png");
	expect(screen.getByTestId("pet-sprite").style.backgroundSize).toBe("960px 1430px");
	fireEvent.keyDown(pet, { key: "ArrowLeft" });
	expect(pet.parentElement?.style.right).toBe("146px");
	fireEvent.keyDown(pet, { key: "Home" });
	expect(pet.parentElement?.style.right).toBe("130px");
	fireEvent.click(screen.getByRole("button", { name: "Hide Lil Nurdin companion" }));
	expect(screen.queryByTestId("pet-sprite")).toBeNull();
	expect(document.activeElement).toBe(screen.getByRole("button", { name: "Show Lil Nurdin" }));
	fireEvent.click(screen.getByRole("button", { name: "Show Lil Nurdin" }));
	expect(screen.getByTestId("pet-sprite")).toBeTruthy();
	expect(assistantApi.capabilities).not.toHaveBeenCalled();
	expect(clampPosition({ right: -50, bottom: 100_000 })).toEqual({
		right: 8,
		bottom: window.innerHeight - 180,
	});
});

it("recovers malformed preferences and remembers only companion settings", async () => {
	localStorage.setItem("antasena:lil-nurdin:preferences:v1", "broken-json");
	const { unmount } = view();
	fireEvent.click(await screen.findByRole("button", { name: "Hide Lil Nurdin companion" }));
	unmount();
	view();
	expect(await screen.findByRole("button", { name: "Show Lil Nurdin" })).toBeTruthy();
	expect(screen.queryByTestId("pet-sprite")).toBeNull();
	expect(
		Object.keys(JSON.parse(localStorage.getItem("antasena:lil-nurdin:preferences:v1") || "{}")),
	).toEqual(["visible", "paused", "right", "bottom", "size", "quiet", "reduceMotion"]);
});

it("moves by dragging without opening chat, then opens on a deliberate click", async () => {
	view();
	const pet = await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
	Object.defineProperties(pet, {
		setPointerCapture: { value: vi.fn() },
		hasPointerCapture: { value: () => true },
		releasePointerCapture: { value: vi.fn() },
	});
	fireEvent.pointerDown(pet, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
	vi.useFakeTimers();
	fireEvent.pointerMove(pet, { pointerId: 1, clientX: 70, clientY: 80 });
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("running-left:0");
	act(() => vi.advanceTimersByTime(100));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("running-left:1");
	fireEvent.pointerMove(pet, { pointerId: 1, clientX: 80, clientY: 80 });
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("running-right:0");
	fireEvent.pointerMove(pet, { pointerId: 1, clientX: 80, clientY: 70 });
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("running-right:0");
	fireEvent.pointerUp(pet, { pointerId: 1 });
	// A deliberate drag ends with a short happy landing, then the normal pose.
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("happy:0");
	act(() => vi.advanceTimersByTime(900));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
	fireEvent.click(pet);
	expect(pet.parentElement?.style.right).toBe("150px");
	expect(pet.parentElement?.style.bottom).toBe("50px");
	expect(screen.queryByRole("dialog")).toBeNull();
	fireEvent.click(pet);
	expect(screen.getByRole("dialog")).toBeTruthy();
});

it.each(["pointerCancel", "lostPointerCapture"] as const)(
	"ends the running pose on %s",
	async (event) => {
		view();
		const pet = await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
		Object.defineProperty(pet, "setPointerCapture", { value: vi.fn() });
		fireEvent.pointerDown(pet, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
		fireEvent.pointerMove(pet, { pointerId: 1, clientX: 70, clientY: 80 });
		expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(
			/^running-left:/,
		);
		fireEvent[event](pet, { pointerId: 1 });
		expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
		fireEvent.click(pet);
		expect(screen.queryByRole("dialog")).toBeNull();
	},
);

it("asks through the backend, sends recent history and never stores chat text", async () => {
	view();
	await open();
	fireEvent.click(screen.getByRole("button", { name: "What can you help with?" }));
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(await screen.findByText(answer.answer)).toBeTruthy();
	expect(assistantApi.ask).toHaveBeenCalledWith(
		"What can you help with?",
		[],
		expect.any(AbortSignal),
	);
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "What about approval?" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await waitFor(() => expect(assistantApi.ask).toHaveBeenCalledTimes(2));
	expect(vi.mocked(assistantApi.ask).mock.calls[1][1]).toEqual([
		{ role: "user", content: "What can you help with?" },
		{ role: "assistant", content: answer.answer },
	]);
	expect(JSON.stringify(localStorage)).not.toContain(answer.answer);
	expect(JSON.stringify(sessionStorage)).not.toContain(answer.answer);
	expect(localStorage.getItem("antasena:lil-nurdin:preferences:v1")).not.toContain(answer.answer);
	fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
	expect(screen.queryByText(answer.answer)).toBeNull();
});

it("renders model output as text, including a truncated reply", async () => {
	vi.mocked(assistantApi.ask).mockResolvedValue({
		...answer,
		answer: '<img src="x" onerror="alert(1)">',
		truncated: true,
	});
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Question" } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(await screen.findByText('<img src="x" onerror="alert(1)">')).toBeTruthy();
	expect(document.querySelector("img")).toBeNull();
	expect(screen.getByText(/answer reached its length limit/)).toBeTruthy();
});

const dataset = "facility_silver.federated_pue_weekly";
const choices = {
	state: "ready" as const,
	source: "clickhouse" as const,
	truncated: false,
	datasets: [{ id: dataset, namespace: "operations" }],
};
function enableDatasets() {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({
		...configuration,
		clickhouse_context: true,
	});
	vi.mocked(assistantApi.datasets).mockResolvedValue(choices);
}

it("attaches a selected ClickHouse dataset only after consent and shows source evidence", async () => {
	enableDatasets();
	vi.mocked(assistantApi.ask).mockResolvedValue({
		...answer,
		context: {
			source: "clickhouse",
			table_id: dataset,
			observed_at: "2026-11-16T00:00:00+00:00",
			engine: "MergeTree",
			rows: 123,
			rows_kind: "estimate",
			columns: [],
			columns_truncated: false,
		},
	});
	view();
	await open();
	expect(assistantApi.datasets).not.toHaveBeenCalled();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	await screen.findByRole("option", { name: dataset });
	fireEvent.change(screen.getByLabelText("ClickHouse dataset"), { target: { value: dataset } });
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Explain this dataset" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await screen.findByText(answer.answer);
	expect(assistantApi.ask).toHaveBeenCalledWith(
		"Explain this dataset",
		[],
		expect.any(AbortSignal),
		dataset,
	);
	expect(screen.getByRole("link", { name: dataset }).getAttribute("href")).toBe(
		`/catalog?table=${encodeURIComponent(dataset)}`,
	);
	expect(screen.getByText(/123.*estimated rows/)).toBeTruthy();
	expect(JSON.stringify(localStorage)).not.toContain(dataset);
});

it("clears dataset selection when a question detects an expired session", async () => {
	enableDatasets();
	vi.mocked(assistantApi.ask).mockRejectedValueOnce(new ApiError(401, "expired"));
	view();
	await open();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	const dataset = "facility_silver.federated_pue_weekly";
	await screen.findByRole("option", { name: dataset });
	fireEvent.change(screen.getByLabelText("ClickHouse dataset"), { target: { value: dataset } });
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Explain it" } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await screen.findByRole("alert");
	expect(screen.queryByLabelText("ClickHouse dataset")).toBeNull();
	expect(
		(
			screen.getByRole("checkbox", {
				name: "Share one dataset’s metadata with the AI",
			}) as HTMLInputElement
		).checked,
	).toBe(false);
	expect(screen.getByRole("log", { name: "Conversation" }).textContent).toBe("");
});

it("does not silently send a general question when selected ClickHouse context is unavailable", async () => {
	enableDatasets();
	vi.mocked(assistantApi.datasets).mockRejectedValue(new ApiError(503, "ClickHouse unavailable"));
	view();
	await open();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	await screen.findByText(/ClickHouse metadata could not be loaded/);
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Question" } });
	expect(
		(screen.getByRole("button", { name: "Send question" }) as HTMLButtonElement).disabled,
	).toBe(true);
	expect(assistantApi.ask).not.toHaveBeenCalled();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await screen.findByText(answer.answer);
	expect(assistantApi.ask).toHaveBeenCalledWith("Question", [], expect.any(AbortSignal));
});

it("shows a real empty dataset state and recovers a failed metadata connection", async () => {
	enableDatasets();
	vi.mocked(assistantApi.datasets)
		.mockRejectedValueOnce(new ApiError(503, "Unavailable"))
		.mockResolvedValueOnce({ ...choices, datasets: [] });
	view();
	await open();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	fireEvent.click(await screen.findByRole("button", { name: "Retry ClickHouse connection" }));
	await screen.findByText(/No declared ClickHouse datasets are available in your namespaces/);
	expect(assistantApi.ask).not.toHaveBeenCalled();
});

it.each(["disabled", "unconfigured", "auth_required"] as const)(
	"keeps the pet available when chat is %s",
	async (state) => {
		vi.mocked(assistantApi.capabilities).mockResolvedValue({
			...configuration,
			state,
			message: "AI is not configured.",
		});
		view();
		fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
		fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
		expect(await screen.findByText("AI is not configured.")).toBeTruthy();
		expect(
			(screen.getByRole("button", { name: "Send question" }) as HTMLButtonElement).disabled,
		).toBe(true);
		expect(screen.getAllByTestId("pet-sprite").length).toBeGreaterThan(0);
	},
);

it("recovers a configuration failure with an explicit retry", async () => {
	vi.mocked(assistantApi.capabilities).mockRejectedValueOnce(new Error("offline"));
	view();
	fireEvent.click(await screen.findByRole("button", { name: /Ask Lil Nurdin\. Drag/ }));
	fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
	fireEvent.click(await screen.findByRole("button", { name: "Retry connection" }));
	await waitFor(() =>
		expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).disabled).toBe(
			false,
		),
	);
});

it("preserves a failed question for retry without automatic repeated charges", async () => {
	vi.mocked(assistantApi.ask).mockRejectedValueOnce(new ApiError(503, "upstream unavailable"));
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Keep my question" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(await screen.findByText(/could not reach the assistant/)).toBeTruthy();
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe(
		"Keep my question",
	);
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(await screen.findByText(answer.answer)).toBeTruthy();
});

it("cancels waiting, ignores late answers and prevents a duplicate submit", async () => {
	let resolve!: (value: typeof answer) => void;
	vi.mocked(assistantApi.ask).mockImplementation(
		() =>
			new Promise((done) => {
				resolve = done;
			}),
	);
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Question" } });
	fireEvent.submit(
		screen.getByRole("button", { name: "Send question" }).closest("form") as HTMLFormElement,
	);
	fireEvent.submit(
		screen.getByRole("button", { name: "Send question" }).closest("form") as HTMLFormElement,
	);
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Stop waiting" }));
	expect(vi.mocked(assistantApi.ask).mock.calls[0][2].aborted).toBe(true);
	await act(async () => resolve(answer));
	expect(screen.queryByText(answer.answer)).toBeNull();
	expect(screen.getByText(/may already have received/)).toBeTruthy();
});

it("clears and cancels chat on identity change and closes with Escape", async () => {
	const { client } = view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Private draft" },
	});
	act(() => client.setQueryData(["session"], { ...session, person_id: "another-fixture" }));
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe("");
	fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Ask Lil Nurdin/);
});

it("aborts pending work and clears questions when the session is revoked", async () => {
	vi.mocked(assistantApi.ask).mockImplementation(() => new Promise(() => {}));
	const { client } = view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Private pending question" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	const signal = vi.mocked(assistantApi.ask).mock.calls[0][2];
	act(() =>
		client
			.getQueryCache()
			.find({ queryKey: ["session"] })
			?.setState({ error: new ApiError(401, "revoked"), status: "error" }),
	);
	expect(signal.aborted).toBe(true);
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe("");
	expect(
		(screen.getByRole("button", { name: "Send question" }) as HTMLButtonElement).disabled,
	).toBe(true);
	expect(screen.getByText(/An active organizational session is required/)).toBeTruthy();
});

it.each([401, 403, 429, 422])(
	"handles HTTP %s without exposing raw error bodies",
	async (status) => {
		vi.mocked(assistantApi.ask).mockRejectedValueOnce(
			new ApiError(status, "private raw detail"),
		);
		view();
		await open();
		fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
			target: { value: "Question" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Send question" }));
		await screen.findByRole("alert");
		expect(screen.queryByText("private raw detail")).toBeNull();
		if (status === 401 || status === 403)
			expect(
				(screen.getByRole("button", { name: "Send question" }) as HTMLButtonElement)
					.disabled,
			).toBe(true);
	},
);

it("stays still for reduced motion and advances only real frames otherwise", () => {
	vi.useFakeTimers();
	vi.mocked(window.matchMedia).mockReturnValue({
		matches: true,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	} as unknown as MediaQueryList);
	const { unmount } = render(<PetSprite mood="wave" />);
	act(() => vi.advanceTimersByTime(1000));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("wave:0");
	unmount();
	vi.mocked(window.matchMedia).mockReturnValue({
		matches: false,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	} as unknown as MediaQueryList);
	render(<PetSprite mood="wave" />);
	act(() => vi.advanceTimersByTime(180));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("wave:1");
	act(() => vi.advanceTimersByTime(180 * 3));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("wave:0");
});

it("names the provider and model that answered, including a self-hosted Ollama", async () => {
	vi.mocked(assistantApi.capabilities).mockResolvedValue({
		...configuration,
		provider: "ollama",
		model: "qwen2.5:3b",
	});
	vi.mocked(assistantApi.ask).mockResolvedValue({
		...answer,
		provider: "ollama",
		model: "qwen2.5:3b",
	});
	view();
	await open();
	expect(screen.getByText(/go to the Ollama model server run by the operator/)).toBeTruthy();
	expect(screen.getAllByText(/Ollama \(self-hosted\) · qwen2\.5:3b/).length).toBeGreaterThan(0);
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Hi" } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(await screen.findByText("Answered by Ollama (self-hosted) · qwen2.5:3b")).toBeTruthy();
});

it("shows the question while waiting and offers one explicit retry after a 503", async () => {
	let fail!: (reason: unknown) => void;
	vi.mocked(assistantApi.ask).mockImplementationOnce(
		() =>
			new Promise((_, reject) => {
				fail = reject;
			}),
	);
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Waiting question" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	expect(screen.getByText("Waiting question")).toBeTruthy();
	expect(screen.getByText(/Lil Nurdin is thinking/)).toBeTruthy();
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe("");
	await act(async () => fail(new ApiError(503, "private upstream")));
	expect(screen.getByRole("alert").textContent).toMatch(/not answered/);
	expect(screen.queryByText("private upstream")).toBeNull();
	expect((screen.getByLabelText("Ask Lil Nurdin") as HTMLTextAreaElement).value).toBe(
		"Waiting question",
	);
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Try again" }));
	expect(await screen.findByText(answer.answer)).toBeTruthy();
	expect(assistantApi.ask).toHaveBeenCalledTimes(2);
	expect(vi.mocked(assistantApi.ask).mock.calls[1][0]).toBe("Waiting question");
	expect(screen.queryByRole("alert")).toBeNull();
});

it.each([
	[429, true],
	[502, true],
	[422, false],
])("offers Try again for HTTP %s only when a retry can help", async (status, offered) => {
	vi.mocked(assistantApi.ask).mockRejectedValueOnce(new ApiError(status, "raw"));
	view();
	await open();
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), { target: { value: "Q" } });
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));
	await screen.findByRole("alert");
	expect(screen.queryByRole("button", { name: "Try again" }) !== null).toBe(offered);
	fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
	expect(screen.queryByRole("alert")).toBeNull();
});

it("sends with Ctrl+Enter but keeps Enter for new lines", async () => {
	view();
	await open();
	const box = screen.getByLabelText("Ask Lil Nurdin");
	fireEvent.change(box, { target: { value: "Line one" } });
	fireEvent.keyDown(box, { key: "Enter" });
	expect(assistantApi.ask).not.toHaveBeenCalled();
	fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
	expect(await screen.findByText(answer.answer)).toBeTruthy();
	expect(assistantApi.ask).toHaveBeenCalledTimes(1);
});

it("explains what dataset sharing sends, and where, before the question is sent", async () => {
	enableDatasets();
	view();
	await open();
	expect(screen.queryByText(/Never shared:/)).toBeNull();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	expect(screen.getByText(/Never shared:/).parentElement?.textContent).toMatch(/row values/);
	expect(screen.getByText(/OpenAI, a hosted service outside Antasena\. Changing/)).toBeTruthy();
	await screen.findByRole("option", { name: dataset });
	fireEvent.change(screen.getByLabelText("ClickHouse dataset"), { target: { value: dataset } });
	expect(screen.getByText(/This question will include metadata of/).textContent).toContain(
		dataset,
	);
});

it("renders citations, the shared sources and dataset sections, and flags invented numbers", async () => {
	enableDatasets();
	vi.mocked(assistantApi.ask).mockResolvedValue({
		...answer,
		answer: "Access is decided in the RBAC repository [1]. The table is weekly [2][9].",
		sources: [
			{
				n: 1,
				kind: "knowledge",
				key: "changes-and-approvals#how-access-is-decided",
				title: "Changes, requests and approvals: How access is decided",
				link: null,
			},
			{
				n: 2,
				kind: "dataset",
				key: `${dataset}#declaration`,
				title: `${dataset}: table definition (Morax)`,
				link: `/tables/${dataset}`,
			},
		],
		dataset_context: {
			table_id: dataset,
			namespace: "operations",
			observed_at: "2026-11-17T00:00:00+00:00",
			sections: [
				{
					name: "declaration",
					source: "morax",
					status: "available",
					facts: { columns: [{ name: "pue" }, { name: "week_start" }] },
				},
				{
					name: "privacy",
					source: "morax",
					status: "available",
					facts: { classification: "none", column_labels: { pue: ["pii:none"] } },
				},
				{ name: "semantics", source: "durin", status: "unavailable", facts: {} },
			],
		},
		context_sha256: "b".repeat(64),
	});
	view();
	await open();
	fireEvent.click(
		screen.getByRole("checkbox", { name: "Share one dataset’s metadata with the AI" }),
	);
	await screen.findByRole("option", { name: dataset });
	fireEvent.change(screen.getByLabelText("ClickHouse dataset"), { target: { value: dataset } });
	fireEvent.change(screen.getByLabelText("Ask Lil Nurdin"), {
		target: { value: "Who decides?" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Send question" }));

	const citation = await screen.findByRole("link", { name: "[2]" });
	expect(citation.getAttribute("href")).toBe(`/tables/${dataset}`);
	expect(screen.getByText("[9] (unverified)")).toBeTruthy();
	expect(screen.getByText(/What was shared \(2 sources, 2 cited\)/)).toBeTruthy();
	const list = screen.getByRole("list", { name: "Sources sent with this question" });
	expect(list.textContent).toContain("How access is decided");
	const sections = screen.getByRole("list", { name: "Dataset context sections" });
	expect(sections.textContent).toContain("Table definition: shared · 2 columns");
	expect(sections.textContent).toContain(
		"Privacy labels: shared · classification none, 1 labelled columns",
	);
	expect(sections.textContent).toContain("Durin semantics: unavailable");
	expect(screen.getByText(/Context fingerprint/).textContent).toContain("bbbbbbbbbbbbbbbb…");
});
