/** Example notifications. The app has no notification source yet. */
export const SAMPLE_NOTICES = [
	{ tone: "bad", text: "proactive_bronze.incident_fetch failed", when: "Monday 05:00" },
	{ tone: "warn", text: "MR !214 waiting for approval", when: "2 hours" },
	{ tone: "info", text: "Assistant draft ready for review", when: "yesterday" },
] as const;
