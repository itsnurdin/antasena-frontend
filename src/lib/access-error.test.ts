import { expect, it } from "vitest";
import { accessDeniedMessage, isRetryable } from "./access-error";
import { ApiError } from "./api";

it("names the subject on a 403", () => {
	expect(accessDeniedMessage(new ApiError(403, "x"), "Morax jobs")).toBe(
		"Your current permissions do not allow access to Morax jobs.",
	);
	expect(isRetryable(new ApiError(403, "x"))).toBe(false);
});

it("asks to sign in again on a 401", () => {
	expect(accessDeniedMessage(new ApiError(401, "x"), "the catalog")).toMatch(/Sign in again/);
	expect(isRetryable(new ApiError(401, "x"))).toBe(false);
});

it("leaves other errors to the caller", () => {
	expect(accessDeniedMessage(new ApiError(503, "x"), "the catalog")).toBeNull();
	expect(accessDeniedMessage(new Error("offline"), "the catalog")).toBeNull();
	expect(isRetryable(new Error("offline"))).toBe(true);
});

it("does not offer a retry for something that does not exist", () => {
	expect(isRetryable(new ApiError(404, "x"))).toBe(false);
	expect(isRetryable(new ApiError(503, "x"))).toBe(true);
});
