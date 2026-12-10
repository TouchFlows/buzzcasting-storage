import type { IStorageOptions } from "buzzcasting-utils";
import { API, log } from "buzzcasting-utils";
import { describe, expect, it, vi } from "vitest";
import { BuzzcastingStorageManager } from "../src/manager";

// The logger is the only way to see that a failed sweep was handled, so it is
// stubbed. Every other export stays real.
vi.mock("buzzcasting-utils", async (importOriginal) => ({
	...(await importOriginal<typeof import("buzzcasting-utils")>()),
	log: vi.fn(),
}));

function makeManager(): BuzzcastingStorageManager {
	const options: IStorageOptions = {
		app: "test",
		locale: "en",
		presentation: `test-${Math.random()}`,
		// Not a real backend: createStorageClient returns null for it, which
		// keeps construction light. processResponse's routing and its
		// no-backend branches are all reachable that way.
		storage: "none",
		version: "v4",
	};

	return new BuzzcastingStorageManager(options);
}

describe("buzzcastingStorageManager.processResponse", () => {
	it("returns 404 for a query type outside the hash-diff pipeline", async () => {
		const manager = makeManager();
		const result = await manager.processResponse(
			{
				data: {},
				query: { dashboard: "d1", type: "dashboard", widget: "w1" },
				success: true,
			},
			{},
		);

		expect(result.code).toBe(404);
	});

	it("returns 500 for messages when no backend is configured", async () => {
		const manager = makeManager();
		const result = await manager.processResponse(
			{
				data: null,
				message: "unauthorized",
				query: { dashboard: "d1", type: API.MESSAGES, widget: "w1" },
				success: false,
			},
			{},
		);

		expect(result.code).toBe(500);
	});

	it("returns 500 for cloud when no backend is configured", async () => {
		const manager = makeManager();
		const result = await manager.processResponse(
			{
				data: null,
				message: "unauthorized",
				query: { dashboard: "d1", type: API.CLOUD, widget: "w1" },
				success: false,
			},
			{},
		);

		expect(result.code).toBe(500);
	});

	it("does nothing on update() when no backend is configured", async () => {
		const manager = makeManager();
		manager.addSubscriber({
			dashboard: "d1",
			type: API.MESSAGES,
			widget: "w1",
		});

		await expect(manager.update({})).resolves.toBeUndefined();
	});
});

// Caches filled before the per-widget cap existed are trimmed once per tab, on
// the first storage init. The sweep takes no widget, so it covers all of them.
// The prune itself is covered in test/dexie-prune.test.ts; this only asserts
// that the startup path reaches it.
describe("buzzcastingStorageManager.startBroadcastListener", () => {
	it("sweeps the cache once at startup", () => {
		const manager = makeManager();
		const prune = vi.fn(async () => 0);
		(manager as any).sm = { pruneMessages: prune };

		manager.startBroadcastListener();

		expect(prune).toHaveBeenCalledTimes(1);
		expect(prune).toHaveBeenCalledWith();
	});

	it("logs a failed sweep instead of leaving the rejection unhandled", async () => {
		const manager = makeManager();
		const prune = vi.fn(async () => {
			throw new Error("quota exceeded");
		});
		(manager as any).sm = { pruneMessages: prune };
		const logged = vi.mocked(log);
		logged.mockClear();

		manager.startBroadcastListener();
		await Promise.resolve();
		await Promise.resolve();

		expect(prune).toHaveBeenCalledTimes(1);
		expect(logged).toHaveBeenCalledWith(
			2,
			expect.arrayContaining(["quota exceeded"]),
		);
	});
});
