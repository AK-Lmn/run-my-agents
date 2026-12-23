import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";

const app = createApp({
	publicUrl: "https://tool.test/",
	builtAt: new Date("2026-10-28"),
});
const get = async (path: string) => (await app.request(path)).text();
const hreflangs = (html: string) =>
	[
		...html.matchAll(
			/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g,
		),
	].map((m) => [m[1], m[2]]);

describe.each([
	["/", "/zh/"],
	["/about", "/zh/about"],
])("%s and its Chinese twin %s", (en, zh) => {
	it("link to each other with hreflang en, zh and x-default on both", async () => {
		const expected = [
			["en", `https://tool.test${en}`],
			["zh", `https://tool.test${zh}`],
			["x-default", `https://tool.test${en}`],
		];
		expect(hreflangs(await get(en))).toEqual(expected);
		expect(hreflangs(await get(zh))).toEqual(expected);
	});

	it("keeps English at the default path and gives zh its own canonical", async () => {
		const html = await get(en);
		expect(html).toContain('<html lang="en">');
		expect(html).toContain(`rel="canonical" href="https://tool.test${en}"`);
		const cn = await get(zh);
		expect(cn).toContain('<html lang="zh">');
		expect(cn).toContain(`rel="canonical" href="https://tool.test${zh}"`);
		expect(cn).toMatch(/[一-鿿]/);
	});

	it("has a language switch to the other version", async () => {
		expect(await get(en)).toContain(`hreflang="zh"`);
		expect(await get(zh)).toContain(`hreflang="en"`);
	});
});

describe("Chinese routing", () => {
	it("does not redirect English visitors by browser language", async () => {
		const res = await app.request("/", {
			headers: { "accept-language": "zh-CN,zh;q=0.9" },
		});
		expect(res.status).toBe(200);
		expect(res.headers.get("location")).toBeNull();
	});

	it("serves /zh/ under the same CSP as /", async () => {
		const a = await app.request("/");
		const b = await app.request("/zh/");
		expect(b.headers.get("content-security-policy")).toBe(
			a.headers.get("content-security-policy"),
		);
	});

	it("lists both languages in the sitemap with alternates", async () => {
		const xml = await get("/sitemap.xml");
		expect(xml).toContain("<loc>https://tool.test/zh/</loc>");
		expect(xml).toContain("<loc>https://tool.test/zh/about</loc>");
		expect(xml).toContain('hreflang="x-default" href="https://tool.test/"');
	});
});
