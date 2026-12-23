// Cloudflare Worker entry: the same Hono app as index.ts, served from the edge instead of a Render container.
// Settings come from [vars] in wrangler.toml (PUBLIC_URL, TRUST_PROXY, CALLS_PER_MINUTE). The images are bundled as
// binary modules (the Data rule in wrangler.toml), since a Worker has no disk to read them from.
import { createApp } from "./app";
import { addCall, CallCounter, totalCalls } from "./counter.js";
import { parseProxyMode } from "./guard";
import heroKitchen from "./hero-kitchen.jpg";
import card from "./play-card.png";
import preview from "./preview.gif";

export { CallCounter };

/** The part of a Durable Object namespace that src/counter.js uses. */
interface CounterNamespace {
	idFromName(name: string): unknown;
	// biome-ignore lint/suspicious/noExplicitAny: the id type is the runtime's
	get(id: any): { fetch(url: string, init?: RequestInit): Promise<Response> };
}

interface Env {
	/** The Durable Object that counts MCP tool calls (src/counter.js): a tool name and a number. */
	COUNTER?: CounterNamespace;
	PUBLIC_URL?: string;
	TRUST_PROXY?: string;
	CALLS_PER_MINUTE?: string;
}

let app: ReturnType<typeof createApp> | undefined;
/** The count's Durable Object, taken from the newest request: the app is built once and outlives its first request. */
let counter: CounterNamespace | undefined;

export default {
	fetch(
		request: Request,
		env: Env,
		ctx: unknown,
	): Response | Promise<Response> {
		counter = env.COUNTER;
		app ??= createApp({
			publicUrl: env.PUBLIC_URL || undefined,
			proxy: parseProxyMode(env.TRUST_PROXY),
			callsPerMinute: Number(env.CALLS_PER_MINUTE) || undefined,
			onCall: (tool, run) => {
				if (counter) run.waitUntil(addCall(counter, tool));
			},
			totalCalls: async () => (counter ? totalCalls(counter) : undefined),
			images: {
				preview: new Uint8Array(preview),
				heroKitchen: new Uint8Array(heroKitchen),
				card: new Uint8Array(card),
			},
		});
		return app.fetch(request, env, ctx as never);
	},
};
