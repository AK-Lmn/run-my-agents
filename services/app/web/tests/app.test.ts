import { describe, expect, it } from "bun:test";
import { withFliskSans } from "../scripts/demo-fonts";
import { createApp } from "../src/app";
import { RateLimiter, TtlCache } from "../src/guard";

const app = createApp({ publicUrl: "https://tool.test/" });
const rpc = (a: ReturnType<typeof createApp>, body: unknown) =>
	a.request("/mcp", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});

describe("mcp server card", () => {
	it("is served at both well-known paths and lists the tools the server has", async () => {
		const listed = (await (
			await rpc(app, { jsonrpc: "2.0", id: 1, method: "tools/list" })
		).json()) as { result: { tools: { name: string }[] } };
		for (const path of [
			"/.well-known/mcp-server-card.json",
			"/.well-known/mcp/server-card.json",
		]) {
			const res = await app.request(path);
			expect(res.status).toBe(200);
			const card = (await res.json()) as {
				remotes: { url: string }[];
				tools: { name: string }[];
			};
			expect(card.remotes[0]?.url).toBe("https://tool.test/mcp");
			expect(card.tools.map((t) => t.name)).toEqual(
				listed.result.tools.map((t) => t.name),
			);
		}
	});
});

describe("pages", () => {
	it("serves the home page with a policy that allows one script, by hash, and nothing inline", async () => {
		const res = await app.request("/");
		expect(res.status).toBe(200);
		const csp = res.headers.get("content-security-policy") ?? "";
		expect(csp).toContain("default-src 'none'");
		expect(csp.match(/script-src ([^;]*)/)?.[1]).toMatch(
			/^'sha256-[A-Za-z0-9+/=]+' 'sha256-[A-Za-z0-9+/=]+' https:\/\/flisk\.si https:\/\/flisk\.sh$/,
		);
		// the page counts visits (cookieless beacon), so the policy lets the script load and the beacon leave
		expect(csp).toContain(
			"connect-src https://analytics.flisk.si https://flisk.si;",
		);
		expect(await res.text()).toContain(
			'<script src="https://flisk.si/assets/bar.js" data-product="Run My Agents" data-icon="run-my-agents" data-accent="#22c55e" data-text="Run a team of AI coding agents on your own laptop." defer></script>',
		);
		// every other page keeps the strict default: only the Flisk bar script may run
		const about = await app.request("/about");
		expect(
			about.headers
				.get("content-security-policy")
				?.match(/script-src ([^;]*)/)?.[1],
		).toMatch(
			/^'sha256-[A-Za-z0-9+/=]+' https:\/\/flisk\.si https:\/\/flisk\.sh$/,
		);
		expect(about.headers.get("content-security-policy")).toContain(
			"connect-src https://analytics.flisk.si https://flisk.si;",
		);
		expect(await about.text()).toContain(
			'<script defer data-domain="run-my-agents.flisk.si" src="https://flisk.sh/a.js"></script>',
		);
	});

	it("shows the install commands on the home page", async () => {
		const html = await (await app.request("/")).text();
		expect(html).toContain("/plugin marketplace add flisk-sh/run-my-agents");
		expect(html).toContain("/plugin install run-my-agents@run-my-agents");
	});

	it("keeps links and canonical addresses under the prefix a proxy stripped", async () => {
		const local = createApp();
		const headers = { "x-forwarded-prefix": "/api/web" };
		const html = await (
			await local.request("http://api.tool.localhost/", { headers })
		).text();
		expect(html).toContain('href="/api/web/about"');
		expect(html).toContain(
			'<link rel="canonical" href="http://api.tool.localhost/api/web/">',
		);
		const evil = await (
			await local.request("http://api.tool.localhost/", {
				headers: { "x-forwarded-prefix": "//evil.example" },
			})
		).text();
		expect(evil).not.toContain("evil.example");
	});
});

describe("API and MCP", () => {
	it("answers the install steps as JSON, and 400 for an unknown client", async () => {
		const res = await app.request("/api/install");
		expect(res.status).toBe(200);
		expect((await res.json()).commands).toHaveLength(2);
		expect((await app.request("/api/install?client=vim")).status).toBe(400);
	});

	it("initializes, lists how_to_install and runs it", async () => {
		const init = await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: { protocolVersion: "2025-06-18" },
			})
		).json();
		expect(init.result.serverInfo.title).toBe("Run My Agents");
		const list = await (
			await rpc(app, { jsonrpc: "2.0", id: 2, method: "tools/list" })
		).json();
		expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual([
			"how_to_install",
		]);
		const call = await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 3,
				method: "tools/call",
				params: { name: "how_to_install", arguments: {} },
			})
		).json();
		expect(call.result.isError).toBe(false);
		expect(call.result.content[0].text).toContain(
			"/plugin install run-my-agents@run-my-agents",
		);
	});

	it("answers errors as JSON-RPC, and limits calls per client", async () => {
		const bad = (await (
			await rpc(app, { jsonrpc: "2.0", id: 4, method: "nope" })
		).json()) as {
			error: { code: number };
		};
		expect(bad.error.code).toBe(-32601);
		const tight = createApp({ callsPerMinute: 1 });
		expect((await tight.request("/api/install")).status).toBe(200);
		expect((await tight.request("/api/install")).status).toBe(429);
	});
});

describe("guards", () => {
	it("counts hits per window", () => {
		let t = 0;
		const limiter = new RateLimiter(2, 1000, () => t);
		expect([
			limiter.hit("a"),
			limiter.hit("a"),
			limiter.hit("a") > 0,
			limiter.hit("b"),
		]).toEqual([0, 0, true, 0]);
		t = 1000;
		expect(limiter.hit("a")).toBe(0);
	});

	it("forgets cached entries after their time and beyond the size", () => {
		let t = 0;
		const cache = new TtlCache<number>(100, 2, () => t);
		cache.set("a", 1);
		cache.set("b", 2);
		cache.set("c", 3);
		expect(cache.get("a")).toBeUndefined();
		t = 100;
		expect(cache.get("c")).toBeUndefined();
	});
});

describe("live board demo", () => {
	it("serves the real board page with its own script policy, framed only by this site", async () => {
		const res = await app.request("/demo/");
		expect(res.status).toBe(200);
		expect(res.headers.get("content-security-policy")).toContain(
			"script-src 'unsafe-inline'",
		);
		expect(res.headers.get("content-security-policy")).toContain(
			"frame-ancestors 'self'",
		);
		const html = await res.text();
		expect(html).toContain("Add dark mode to settings");
		expect(html).toContain("This is a demo.");
		// the demo serves no font files: the typeface is Flisk Sans (see fonts.test.ts)
		expect((await app.request("/demo/fonts/geist.woff2")).status).toBe(404);
		// the home page frames the demo and runs one script only, the Download button's (named by its hash)
		const home = await app.request("/");
		const csp = home.headers.get("content-security-policy") ?? "";
		expect(csp).toContain("script-src 'sha256-");
		expect(csp).not.toContain("unsafe-inline'; style");
		expect(csp.match(/script-src ([^;]*)/)?.[1]).not.toContain("unsafe");
		expect(await home.text()).toContain('src="/demo/"');
	});
	it("is built from the current board page, so the site never shows stale CSS", async () => {
		// run `bun run demo` after changing the board page. The board sits outside this package's rootDir, so read it
		// in a child process rather than importing it.
		const PAGE = Bun.spawnSync(
			[
				process.execPath,
				"-e",
				'process.stdout.write(require("../board/src/page").PAGE)',
			],
			// Deploy runs the tests from the repository root.
			{ cwd: `${import.meta.dir}/..` },
		).stdout.toString();
		const web = withFliskSans(PAGE);
		const css = web.slice(web.indexOf("<style>"), web.indexOf("</style>"));
		expect(await (await app.request("/demo/")).text()).toContain(css);
	});
});

describe("Mac install", () => {
	it("copies the install command from the Download button, and shows what to do next", async () => {
		const res = await app.request("/");
		const html = await res.text();
		// the button carries the command; with no JavaScript it links to the steps, which :target shows
		expect(html).toMatch(
			/<a class="dlb" id="dlb" href="#mac-steps" data-cmd="curl -fsSL https:\/\/run-my-agents\.flisk\.si\/install\.sh \| sh"/,
		);
		expect(html).toContain('id="mac-steps"');
		// no JavaScript: the link's own #mac-steps target is what shows the steps
		expect(html).toContain(".dl .steps:target,.dl .steps.open{display:block}");
		expect(html).toContain("Open <b>Terminal</b>");
		// exactly two inline scripts (the language menu's and the Download button's), and the policy allows exactly those by hash
		const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
			(m) => m[1] ?? "",
		);
		expect(scripts).toHaveLength(2);
		const { createHash } = await import("node:crypto");
		const hashOf = (s: string) =>
			`'sha256-${createHash("sha256").update(s).digest("base64")}'`;
		const csp = res.headers.get("content-security-policy") ?? "";
		for (const s of scripts) expect(csp).toContain(hashOf(s));
		const dl = scripts.find((s) => s.includes("navigator.clipboard.writeText"));
		expect(dl).toContain("data-cmd");
	});
	it("keeps the command and the zip as other ways in", async () => {
		const html = await (await app.request("/")).text();
		expect(html).toContain(
			"curl -fsSL https://run-my-agents.flisk.si/install.sh | sh",
		);
		expect(html).toContain(
			'href="https://github.com/flisk-sh/run-my-agents/releases/latest/download/Run-My-Agents-macOS.zip"',
		);
		expect(html).toContain("xattr -cr");
	});
	it("serves an install script that fetches only the GitHub release and clears nothing else", async () => {
		const res = await app.request("/install.sh");
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/plain");
		const sh = await res.text();
		expect(sh.startsWith("#!/bin/sh\n")).toBe(true);
		expect(sh).toContain("set -eu");
		// curl saves with no quarantine flag, so macOS does not block the not-yet-notarized app
		expect(sh).toContain(
			'curl -fsSL "https://github.com/flisk-sh/run-my-agents/releases/latest/download/Run-My-Agents-macOS.zip"',
		);
		expect(sh).toContain('ditto -x -k "$tmp/app.zip" "$dir"');
		expect(sh).toContain('xattr -cr "$app"');
		const urls = [...sh.matchAll(/https?:\/\/[^\s"')]+/g)].map((m) => m[0]);
		expect(
			urls.filter(
				(u) => !u.startsWith("https://github.com/flisk-sh/run-my-agents"),
			),
		).toEqual([]);
	});
});

describe("Kitchen Rush game", () => {
	it("serves the game with a script-only policy and links it from the nav", async () => {
		const res = await app.request("/play");
		expect(res.status).toBe(200);
		expect(res.headers.get("content-security-policy")).toContain(
			"script-src 'unsafe-inline'",
		);
		expect(res.headers.get("content-security-policy")).toContain(
			"script-src 'unsafe-inline' https://flisk.si https://flisk.sh;",
		);
		expect(res.headers.get("content-security-policy")).toContain(
			"connect-src https://analytics.flisk.si https://flisk.si;",
		);
		const html = await res.text();
		expect(html).toContain(
			'<script src="https://flisk.si/assets/bar.js" defer></script>',
		);
		expect(html).toContain("KITCHEN RUSH");
		// shipping is not binary: flaky tests let slip away are counted on the ship screen
		expect(html).toContain("Waved through: flaky test marked done");
		expect(html).toContain("Receipts round: show your work");
		expect(html).toContain("CLEAN SHIP");
		expect(html).toContain('<canvas id="g"');
		expect(html).toContain('name="twitter:card" content="player"');
		expect(html).toContain('"@type":"VideoGame"');
		// a fixed flaky test comes back once, as "marked done?"
		expect(html).toContain("Marked done?");
		// the HUD and end screens show how many returning flaky tests were really fixed
		expect(html).toContain("Catch rate ");
		expect(html).toContain('waved through "+waved');
		expect(html).toContain('content="https://tool.test/play/card.png"');
		expect(res.headers.get("content-security-policy")).toContain(
			"https://x.com",
		);
		const card = await app.request("/play/card.png");
		expect(card.headers.get("content-type")).toBe("image/png");
		expect(await (await app.request("/")).text()).toMatch(
			/<a class="play" href="[^"]*\/play">.*Play<\/a>/,
		);
		expect(await (await app.request("/sitemap.xml")).text()).toContain("/play");
	});
});

describe("Kitchen Rush receipts round (#338)", () => {
	// The page's script, with the receipts helpers pulled out so their logic runs without a canvas.
	const helpers = async () => {
		const html = await (await app.request("/play")).text();
		const from = html.indexOf("const RECEIPTS=");
		const to = html.indexOf("function spawn()");
		expect(from).toBeGreaterThan(0);
		return new Function(
			`${html.slice(from, to)}; return { RECEIPTS, receiptName, receiptBosses, afterClock };`,
		)() as {
			receiptName: (i: number) => string;
			receiptBosses: (
				rec: string[],
				x: number,
				y: number,
				lvl: number,
			) => { k: string; lb: string; hp: number }[];
			afterClock: (rec: string[], round: number) => string;
		};
	};

	it("a clean run ships straight away: no receipts round", async () => {
		const g = await helpers();
		expect(g.afterClock([], 0)).toBe("won");
	});

	it("anything waved through starts a receipts round at 5:00, with one boss per waved-through test, labelled with what it was", async () => {
		const g = await helpers();
		const rec = [g.receiptName(0), g.receiptName(1), g.receiptName(2)];
		expect(g.afterClock(rec, 0)).toBe("receipts");
		const bosses = g.receiptBosses(rec, 0, 0, 4);
		expect(bosses).toHaveLength(3);
		expect(bosses.map((b) => b.lb)).toEqual(rec);
		expect(new Set(bosses.map((b) => b.lb)).size).toBe(3);
		expect(bosses.every((b) => b.k === "receipt" && b.hp > 0)).toBe(true);
		// While the round runs the clock does not end the order again.
		expect(g.afterClock(rec, 1)).toBe("play");
	});

	it("many waved-through tests still get distinct names, and the ship screens name the receipt that ended the run", async () => {
		const g = await helpers();
		expect(
			new Set(Array.from({ length: 14 }, (_, i) => g.receiptName(i))).size,
		).toBe(14);
		const html = await (await app.request("/play")).text();
		expect(html).toContain('"The receipt that got you: "+lostTo');
		expect(html).toContain('panel("CLEAN SHIP"');
		expect(html).toContain("if(e.lb)lostTo=e.lb");
	});
});

describe("images passed in (the Cloudflare Worker has no disk)", () => {
	it("serves the given bytes for the preview, the hero and the game card", async () => {
		const bytes = (n: number) => new Uint8Array([n, n, n]);
		const worker = createApp({
			images: { preview: bytes(1), heroKitchen: bytes(2), card: bytes(3) },
		});
		for (const [path, n, type] of [
			["/preview.gif", 1, "image/gif"],
			["/hero-kitchen.jpg", 2, "image/jpeg"],
			["/play/card.png", 3, "image/png"],
		] as const) {
			const res = await worker.request(path);
			expect(res.status).toBe(200);
			expect(res.headers.get("content-type")).toBe(type);
			expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes(n));
		}
	});
});

describe("baseline security headers", () => {
	it("sends them on pages, JSON and 404s", async () => {
		for (const path of ["/", "/about", "/health", "/robots.txt", "/nope"]) {
			const res = await app.request(path);
			expect(res.headers.get("x-content-type-options")).toBe("nosniff");
			// The home page lets analytics.flisk.si frame it (click heatmap), so it gets no X-Frame-Options.
			expect(res.headers.get("x-frame-options")).toBe(
				path === "/" ? null : "SAMEORIGIN",
			);
			expect(res.headers.get("strict-transport-security")).toBe(
				"max-age=31536000; includeSubDomains",
			);
			expect(res.headers.get("referrer-policy")).toBe(
				"strict-origin-when-cross-origin",
			);
			expect(res.headers.get("permissions-policy")).toBe(
				"camera=(), microphone=(), geolocation=()",
			);
			expect(res.headers.get("content-security-policy")).toContain(
				"frame-ancestors",
			);
		}
	});

	it("leaves out X-Frame-Options where the policy lets X frame the game", async () => {
		const res = await app.request("/play");
		expect(res.headers.get("content-security-policy")).toContain(
			"frame-ancestors 'self' https://x.com",
		);
		expect(res.headers.get("content-security-policy")).toContain(
			"https://games.flisk.si",
		);
		expect(res.headers.has("x-frame-options")).toBe(false);
		expect(res.headers.get("strict-transport-security")).toContain("max-age=");
	});
});
