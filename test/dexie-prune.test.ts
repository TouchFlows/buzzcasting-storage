// fake-indexeddb has to be installed as a global before Dexie is imported: Dexie
// captures `indexedDB` from the global scope at module load. Every static
// import runs before the dynamic import below, so this import only has to be
// static, not first.
import type { IQuery, IStorageOptions } from "buzzcasting-utils";
import { API } from "buzzcasting-utils";
import { describe, expect, it } from "vitest";
import "fake-indexeddb/auto";

const { default: DexieClient } = await import("../src/storage/dexie");

type Client = InstanceType<typeof DexieClient>;

/** DexieClient's `db` is private; the tests read the tables it wrote directly. */
function table(client: Client, name: string): any {
	return (client as any).db.table(name);
}

function makeClient(): Client {
	const options: IStorageOptions = {
		// A fresh database per test: the name is the tenant's app id.
		app: `prune-${Math.random().toString(36).slice(2)}`,
		locale: "en",
		presentation: `test-${Math.random()}`,
		storage: "dexie",
		version: "v4",
	};
	return new DexieClient(options);
}

function query(widget: string): IQuery {
	return { dashboard: "d1", type: API.MESSAGES, widget };
}

function topicMessage(id: string, utc: number) {
	return {
		id,
		utc,
		expires: 4102444800,
		topics: [{}],
		dynamics: {},
	};
}

async function store(
	client: Client,
	widget: string,
	messages: Array<[string, number]>,
) {
	await client.setMessages(query(widget), {
		data: {
			title: widget,
			messages: messages.map(([id, utc]) => topicMessage(id, utc)),
			topics: [],
		},
	});
}

function sixtyMessages(prefix = "m"): Array<[string, number]> {
	return Array.from({ length: 60 }, (_, index) => [
		`${prefix}${index + 1}`,
		index + 1,
	]);
}

describe("dexieClient per-widget cap", () => {
	it("keeps only the newest 50 topics and reaps their messages", async () => {
		const client = makeClient();
		await store(client, "w1", sixtyMessages());

		const topics: any[] = await table(client, "topics").toArray();
		expect(topics).toHaveLength(50);
		expect(topics.map((topic) => topic.message_id)).not.toContain("m1");
		expect(topics.map((topic) => topic.message_id)).toContain("m60");

		expect(await table(client, "messages").count()).toBe(50);
		expect(await table(client, "messages").get("m10")).toBeUndefined();
		expect(await table(client, "messages").get("m11")).toBeDefined();
	});

	it("keeps a messages row that another widget still references", async () => {
		const client = makeClient();
		// Written first, so these five messages are shared when w1 is pruned.
		await store(client, "w2", [
			["m1", 1],
			["m2", 2],
			["m3", 3],
			["m4", 4],
			["m5", 5],
		]);
		await store(client, "w1", sixtyMessages());

		expect(await table(client, "messages").get("m1")).toBeDefined();
		expect(await table(client, "messages").get("m5")).toBeDefined();
		// Beyond w2's five: nothing else references m6, so it is reaped.
		expect(await table(client, "messages").get("m6")).toBeUndefined();
		expect(
			await table(client, "topics").where("widget_id").equals("w2").count(),
		).toBe(5);
	});

	it("sweeps every widget when called without a widget id", async () => {
		const client = makeClient();
		// Rows that predate the cap, written behind setMessages' back.
		for (const widget of ["w3", "w4"]) {
			for (let index = 1; index <= 55; index++) {
				await table(client, "messages").put({
					id: `${widget}-${index}`,
					utc: index,
					data: {},
					expires: 4102444800,
				});
				await table(client, "topics").put({
					approved: 1,
					expires: 4102444800,
					message_id: `${widget}-${index}`,
					utc: index,
					visible: 1,
					widget_id: widget,
				});
			}
		}

		expect(await client.pruneMessages()).toBe(10);
		expect(await table(client, "topics").count()).toBe(100);
		expect(await table(client, "messages").count()).toBe(100);
	});
});
