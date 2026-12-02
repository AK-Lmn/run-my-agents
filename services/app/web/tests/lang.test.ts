import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";
import { LANG_SCRIPT, LANG_SCRIPT_HASH, LANGS } from "../src/lang";

const app = createApp({
	publicUrl: "https://tool.test/",
	builtAt: new Date("2026-10-28"),
});

/** The language pill's markup, and each row as [href, hreflang, lang, current, label]. */
const picker = async (path: string) => {
	const html = await (await app.request(path)).text();
	const block = html.match(/<details class="lang">[\s\S]*?<\/details>/)?.[0];
	const rows = [
		...(block ?? "").matchAll(
			/<a href="([^"]+)" hreflang="([^"]+)" lang="([^"]+)"( aria-current="true")?>([^<]+)<\/a>/g,
		),
	].map((m) => ({
		href: m[1],
		hreflang: m[2],
		lang: m[3],
		current: m[4] !== undefined,
		label: m[5],
	}));
	return { html, block: block ?? "", rows };
};

describe("language pill in the header", () => {
	it("is one real details/summary with aria-label Language, and the old text switch is gone", async () => {
		const { html, block } = await picker("/");
		expect(block).toContain('<summary aria-label="Language">');
		expect(html.match(/<details class="lang">/g)?.length).toBe(1);
		// outside the pill, the header carries no other language link (the old plain 中文 link is gone)
		const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
		expect(header.replace(block, "")).not.toContain('hreflang="zh"');
	});

	it("lists exactly the languages the site serves, English first, in their own names", async () => {
		const { rows } = await picker("/");
		expect(rows.map((r) => r.lang)).toEqual(LANGS.map((l) => l.code));
		expect(rows.map((r) => r.lang)).toEqual(["en", "zh"]);
		expect(rows.map((r) => r.label)).toEqual(["English", "中文"]);
		expect(rows.map((r) => r.hreflang)).toEqual(["en", "zh"]);
	});

	it("marks the current language with aria-current on its row only", async () => {
		const en = (await picker("/")).rows;
		expect(en.map((r) => r.current)).toEqual([true, false]);
		const zh = (await picker("/zh/")).rows;
		expect(zh.map((r) => r.current)).toEqual([false, true]);
	});

	it("shows the current language on the pill: EN for English, 中文 for Chinese", async () => {
		expect((await picker("/")).block).toContain("<span>EN</span>");
		expect((await picker("/zh/")).block).toContain("<span>中文</span>");
	});

	it("links each row to the same page in that language when it exists", async () => {
		expect((await picker("/about")).rows.map((r) => r.href)).toEqual([
			"/about",
			"/zh/about",
		]);
		expect((await picker("/zh/about")).rows.map((r) => r.href)).toEqual([
			"/about",
			"/zh/about",
		]);
		expect((await picker("/")).rows.map((r) => r.href)).toEqual(["/", "/zh/"]);
		expect((await picker("/zh/")).rows.map((r) => r.href)).toEqual([
			"/",
			"/zh/",
		]);
	});

	it("links to each language's home page when the page has no translation", async () => {
		const res = await app.request("/nope-not-a-page");
		expect(res.status).toBe(404);
		const { rows } = await picker("/nope-not-a-page");
		expect(rows.map((r) => r.href)).toEqual(["/", "/zh/"]);
	});

	it("loads the menu script by hash, and the policy allows only that hash for it", async () => {
		const { html } = await picker("/about");
		expect(html).toContain(`<script>${LANG_SCRIPT}</script>`);
		const csp = (await app.request("/about")).headers.get(
			"content-security-policy",
		);
		expect(csp).toContain(LANG_SCRIPT_HASH);
		expect(LANG_SCRIPT).not.toContain("</script");
	});

	it("never picks a language from the browser", async () => {
		const res = await app.request("/", {
			headers: { "accept-language": "zh-CN,zh;q=0.9" },
		});
		expect(res.status).toBe(200);
		expect(res.headers.get("location")).toBeNull();
		const html = await res.text();
		expect(html).not.toContain("navigator.language");
		expect(html).toContain('<html lang="en">');
	});
});
