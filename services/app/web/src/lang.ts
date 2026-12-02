// The language pill in the site header: a globe and the current language, opening a menu with one row per language
// the site serves. Routing is by path prefix (English at /, Simplified Chinese under /zh/). Nothing redirects by
// browser language, and there is no cookie. The menu is a real <details>; LANG_SCRIPT only adds Escape and
// click-outside to close it, and its hash is the one extra script the policy allows (see guard.ts and app.ts).
import { createHash } from "node:crypto";
import { esc } from "./seo";
import type { Lang } from "./zh";

/** Every language this site serves, English first. Add one here only when its pages really exist. */
export const LANGS: readonly {
	code: Lang;
	/** The language's own name, shown in the menu. */
	label: string;
	/** What the pill shows when this language is current: EN, or the native name for CJK. */
	short: string;
	/** Path prefix of this language's pages, relative to the site root. */
	prefix: string;
}[] = [
	{ code: "en", label: "English", short: "EN", prefix: "" },
	{ code: "zh", label: "中文", short: "中文", prefix: "zh/" },
];

const GLOBE =
	'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/></svg>';

/**
 * The pill and its menu. `root` is the site's base path without a trailing slash. `enPath` is the English page's
 * path without a leading slash ("" for home, "about"), or null when the page has no translation: each row then
 * links to that language's home page.
 */
export function langPicker(
	root: string,
	current: Lang,
	enPath: string | null,
): string {
	const cur = LANGS.find((l) => l.code === current) ?? LANGS[0];
	const rows = LANGS.map((l) => {
		const href =
			enPath === null ? `${root}/${l.prefix}` : `${root}/${l.prefix}${enPath}`;
		const now = l.code === cur.code ? ' aria-current="true"' : "";
		return `<a href="${esc(href)}" hreflang="${l.code}" lang="${l.code}"${now}>${esc(l.label)}</a>`;
	}).join("");
	return `<details class="lang"><summary aria-label="Language">${GLOBE}<span>${esc(cur.short)}</span></summary><div class="lang-menu">${rows}</div></details>`;
}

/** Closes the language menu on Escape (returning focus to the pill) and on a click outside it. */
export const LANG_SCRIPT = `(function(){var d=document.querySelector("details.lang");if(!d)return;document.addEventListener("click",function(e){if(d.open&&!d.contains(e.target))d.open=false});d.addEventListener("keydown",function(e){if(e.key==="Escape"&&d.open){d.open=false;d.querySelector("summary").focus()}})})();`;

export const LANG_SCRIPT_HASH = `'sha256-${createHash("sha256").update(LANG_SCRIPT).digest("base64")}'`;
