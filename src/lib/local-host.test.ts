import { expect, it } from "vitest";
import { isLocalHostname } from "./local-host";

it.each(["localhost", "LOCALHOST", "ui.localhost", "127.0.0.1", "127.1.2.3", "::1", "[::1]"])(
	"treats %s as local",
	(host) => {
		expect(isLocalHostname(host)).toBe(true);
	},
);

it.each([
	"antasena.cluster.local",
	"localhost.example.com",
	"127.0.0.1.example.com",
	"10.2.220.9",
	"0.0.0.0",
	"",
])("treats %s as not local", (host) => {
	expect(isLocalHostname(host)).toBe(false);
});
