// The pages, rendered on the server with no JavaScript (the Content-Security-Policy allows none): home, about with
// the FAQ, and not found. Each one passes its own PageMeta to head(), which writes every SEO tag. The look is the
// roadmap.flisk.si one: dark first, Flisk Sans (linked from flisk.si) and JetBrains Mono (both from the shared stylesheet), one green accent.
import { AGENTS, type Agent, avatar } from "./avatars";
import { installSteps } from "./install";
import { DL_SCRIPT, MAC_ZIP as MAC_DOWNLOAD } from "./install-mac";
import { LANG_SCRIPT, langPicker } from "./lang";
import { esc, faqJsonLd, head, type PageMeta } from "./seo";
import { FLISK_SANS_LINK, FONT_NOTE, SITE } from "./site";
import { type Copy, type Lang, ZH } from "./zh";

/** English copy for the strings that have a Chinese twin; SITE holds the rest. */
const EN: Copy = {
	lang: SITE.lang,
	locale: SITE.locale,
	about: "About",
	play: "Play",
	switchLabel: "中文",
	switchTo: "zh",
	switchHref: "zh/",
	tagline: SITE.tagline,
	description: SITE.description,
	pill: "Free Claude Code plugin",
	lede: "Run many Claude Code sessions on one repo, and stop them overwriting each other's work.",
	orPlugin: "Or add the plugin in Claude Code, no app needed:",
	inClaude: "In Claude Code",
	meta: "No server. No account. No keys. Everything stays on your computer.",
	demoNote:
		"That is the real board, running on made-up sessions. Click an agent, answer a question, send a message.",
	demoIntro: "Your agent team, on one repo",
	demoHint:
		"Every agent has its own job. Click one to see what it's working on.",
	termH: "What your agent sees",
	termSub: "Session 2 tries to edit a file session 1 changed two minutes ago.",
	howH: "How it works",
	howSub: "One small hook. A warning, not a lock.",
	steps: [
		[
			"Every edit is noted",
			"Before Claude edits a file, the hook writes down which session touched it.",
		],
		[
			"Overlaps get a warning",
			"If another session edited that file in the last 10 minutes, the edit stops once, with a note.",
		],
		[
			"The agent carries on",
			"It re-reads the file and edits again. A second try always goes through.",
		],
	],
	limitsH: "What it doesn't do yet",
	limits: [
		"It only sees sessions on this computer.",
		"It doesn't see edits made through shell commands like <code>sed</code>.",
		"It matches whole files, not lines.",
	],
	footer: "",
	aboutTitle: "About and FAQ",
	aboutH1: `About ${SITE.name}`,
	aboutDescription:
		`How ${SITE.name} works, what it stores and what it does not catch yet. ${SITE.tagline}.`.slice(
			0,
			160,
		),
	questions: "Questions",
	aiH: "Ask an AI assistant how to install it",
	faq: [...SITE.faq],
};
export const copyFor = (lang: Lang): Copy => (lang === "zh" ? ZH : EN);

const STYLE = `
:root{color-scheme:dark;--bg:${SITE.themeColor.dark};--glow:rgba(34,197,94,.07);--surface:#111117;--text:#ececf1;--muted:rgba(236,236,241,.7);--faint:rgba(236,236,241,.48);--line:rgba(255,255,255,.08);--line-strong:rgba(255,255,255,.2);--accent:#22c55e;--accent-text:#6ee7a0;--accent-tint:rgba(34,197,94,.12);--warn:#f59e0b;--shadow:0 18px 50px rgba(0,0,0,.55),0 2px 8px rgba(0,0,0,.4);--body:"Flisk Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace}
*{box-sizing:border-box}
fieldset{border:0;margin:0;padding:0;min-width:0}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
body{margin:0;background:radial-gradient(60rem 30rem at 85% -10%,var(--glow),transparent 70%),radial-gradient(40rem 24rem at -10% 20%,rgba(14,165,233,.05),transparent 70%),var(--bg);color:var(--text);font:16px/1.55 var(--body);-webkit-font-smoothing:antialiased}
a{color:var(--accent-text)}.wrap{max-width:56rem;margin:0 auto;padding:0 16px}
header.top{position:sticky;top:0;z-index:20;background:rgba(10,10,14,.72);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);border-bottom:1px solid var(--line)}
header.top::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,rgba(34,197,94,.55),rgba(14,165,233,.35),transparent)}
header.top .wrap{display:flex;align-items:center;gap:4px;height:48px}
header.top a{color:var(--muted);text-decoration:none;font-size:.84rem;font-weight:500;padding:5px 10px;border-radius:8px;transition:color .15s,background .15s}header.top a:hover{color:var(--text);background:rgba(255,255,255,.06)}
header.top a.brand{color:var(--text);font-weight:800;font-size:.95rem;letter-spacing:-.01em;display:flex;gap:8px;align-items:center;margin-right:auto;padding-left:0}header.top a.brand:hover{background:none}
header.top a.brand img{filter:drop-shadow(0 0 6px rgba(34,197,94,.55))}
header.top a.play{display:inline-flex;align-items:center;gap:6px;margin-left:6px;padding:5px 13px 5px 10px;border-radius:999px;background:linear-gradient(180deg,#34d572,var(--accent));color:#04130a;font-weight:700;box-shadow:0 0 0 1px rgba(110,231,160,.35),0 6px 18px -4px rgba(34,197,94,.55),inset 0 1px 0 rgba(255,255,255,.35);transition:transform .15s,filter .15s,box-shadow .15s}
header.top a.play:hover{color:#04130a;background:linear-gradient(180deg,#34d572,var(--accent));filter:brightness(1.08);transform:translateY(-1px);box-shadow:0 0 0 1px rgba(110,231,160,.5),0 8px 24px -4px rgba(34,197,94,.7),inset 0 1px 0 rgba(255,255,255,.35)}
header.top a.play svg{width:11px;height:11px}header.top a:focus-visible{outline:2px solid var(--accent-text);outline-offset:2px}
@media (max-width:420px){header.top a{padding:5px 7px}header.top a.brand span{display:none}}
/* The language pill: a globe and the current language, no chevron. It never wraps and never shrinks; its menu drops below. */
header.top .lang{position:relative;flex:none;margin-left:2px}
header.top .lang>summary{list-style:none;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;padding:4px 12px 4px 10px;border:1px solid var(--line-strong);border-radius:999px;background:rgba(255,255,255,.05);color:var(--text);font-size:.78rem;font-weight:500;transition:background .15s,border-color .15s}
header.top .lang>summary::-webkit-details-marker{display:none}
header.top .lang>summary:hover,header.top .lang[open]>summary{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.32)}
header.top .lang>summary:focus-visible{outline:2px solid var(--accent-text);outline-offset:2px}
header.top .lang>summary svg{flex:none}
.lang-menu{position:absolute;right:0;top:calc(100% + 6px);min-width:11rem;padding:6px;display:flex;flex-direction:column;gap:1px;background:var(--surface);border:1px solid var(--line-strong);border-radius:12px;box-shadow:var(--shadow);z-index:30}
header.top .lang-menu a{display:flex;justify-content:space-between;align-items:center;gap:14px;white-space:nowrap;padding:7px 10px;font-size:.86rem;border-radius:8px}
header.top .lang-menu a[aria-current="true"]{color:var(--accent-text)}
header.top .lang-menu a[aria-current="true"]::after{content:"\\2713"}
.hero{padding:72px 0 40px}
.pill{display:inline-block;font:500 .75rem var(--mono);color:var(--accent-text);background:var(--accent-tint);border-radius:999px;padding:4px 12px}
h1{font-size:clamp(2.4rem,7vw,4rem);line-height:1.05;letter-spacing:-.016em;margin:18px 0 16px;font-weight:450}h1 span{color:var(--accent)}
.lede{font-size:1.2rem;color:var(--muted);max-width:38rem;margin:0 0 28px}
.install{background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden}
.install .bar{padding:10px 16px;border-bottom:1px solid var(--line);font-size:.8rem;color:var(--faint)}
pre{margin:0;padding:16px;font:.9rem/1.7 var(--mono);overflow-x:auto}.p{color:var(--faint);user-select:none}
.meta{margin-top:14px;color:var(--faint);font-size:.9rem}
.herobg{position:relative;background:linear-gradient(180deg,rgba(6,6,10,.62),rgba(6,6,10,.78) 55%,var(--bg) 100%),url(/hero-kitchen.jpg) center 40%/cover no-repeat;border-bottom:1px solid var(--line)}
.herobg .hero{padding:80px 16px 48px}.herobg h1,.herobg .lede{text-shadow:0 2px 18px rgba(0,0,0,.6)}.herobg .lede{color:rgba(236,236,241,.86)}
.dl details{margin-top:12px;max-width:44rem;font-size:.88rem;color:rgba(236,236,241,.78)}.dl summary{cursor:pointer;color:var(--accent-text)}.dl details p{margin:10px 0 6px}.dl pre{margin:0;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.45);border:1px solid var(--line);font:12.5px/1.5 var(--mono);white-space:pre-wrap;word-break:break-all;user-select:all}
.dl .dlb{display:inline-flex;flex-direction:column;gap:2px;background:var(--accent);color:#04130a;text-decoration:none;border-radius:16px;padding:18px 34px;box-shadow:0 14px 40px rgba(34,197,94,.35),0 2px 0 rgba(255,255,255,.25) inset;transition:transform .15s,filter .15s}
.dl .dlb b{font-size:1.35rem;font-weight:800;letter-spacing:-.01em}.dl .dlb small{font-size:.85rem;font-weight:500;opacity:.8}
.dl .dlb:hover{filter:brightness(1.08);transform:translateY(-2px)}.dl .dlb:focus-visible{outline:3px solid var(--accent-text);outline-offset:3px}.dl .dlb.copied{background:var(--accent-text)}
.dl .steps{display:none;margin-top:14px;padding:16px 18px;max-width:38rem;border-radius:14px;background:rgba(6,6,10,.78);border:1px solid var(--line-strong)}
.dl .steps:target,.dl .steps.open{display:block}
.dl .ok{margin:0 0 8px;color:var(--accent-text);font-weight:700;font-size:1.05rem}
.dl ol{margin:0 0 12px;padding-left:20px;color:var(--text);font-size:.98rem;line-height:1.75}
.dl .dlcmd{margin:0;padding:14px 16px;border-radius:12px;background:rgba(5,20,10,.85);border:2px solid var(--accent);font:600 .95rem/1.4 var(--mono);color:#eafff1;white-space:pre-wrap;word-break:break-all;user-select:all}
.dl .small{margin:10px 0 0;font-size:.82rem;color:rgba(236,236,241,.6)}
.dl{margin:8px 0 26px}.dl p{color:rgba(236,236,241,.66);font-size:.88rem;max-width:34rem;margin:12px 0 0}
.or{color:var(--faint);font-size:.9rem;margin:0 0 10px}
@media (max-width:640px){.herobg .hero{padding:48px 16px 32px}.dl .dlb{display:flex;width:100%;text-align:center;padding:16px 20px}.dl .dlcmd{font-size:.8rem}}
.shot{display:block;width:100%;max-width:800px;height:auto;margin:28px auto 0;border-radius:14px;box-shadow:0 0 0 1px var(--line,rgba(127,127,127,.25)),0 20px 50px -20px rgba(0,0,0,.6)}
section{padding:40px 0}h2{font-size:1.6rem;font-weight:450;letter-spacing:-.016em;margin:0 0 8px}.sub{color:var(--muted);margin:0 0 24px}
.term{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:18px;font:.85rem/1.7 var(--mono)}
.who{color:var(--faint)}.ok{color:var(--accent-text)}.warn{color:var(--warn)}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:14px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px}
.card .n{font:.8rem var(--mono);color:var(--accent-text)}.card h3{margin:6px 0;font-size:1.05rem;font-weight:450;letter-spacing:-.016em}.card p{margin:0;color:var(--muted);font-size:.95rem}
ul.limits{margin:0;padding-left:20px;color:var(--muted)}
dt{font-weight:700;margin-top:20px;font-size:1.05rem}dd{margin:6px 0 0;color:var(--muted)}
.prose{padding:56px 0 0}
.ava{display:block;flex:none}
.faces{display:flex;gap:6px;margin:0 0 22px;flex-wrap:wrap}
footer .fnote{margin:10px 0 0;font-size:.8rem}footer{margin-top:48px;border-top:1px solid var(--line);padding:24px 0 40px;color:var(--faint);font-size:.85rem}
/* The clickable demo: plain radio buttons and labels, so it works with the page's no-JavaScript CSP. */
.demo{position:relative;display:grid;grid-template-columns:15rem minmax(0,1fr);background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden}
.demo .dr{position:absolute;width:1px;height:1px;opacity:0}
.demo .rows{border-right:1px solid var(--line);padding:6px;display:flex;flex-direction:column;gap:1px}
.drow{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:10px;cursor:pointer;transition:background .15s}
.drow:hover{background:var(--line)}
.drow .ava{flex:none;animation:dbob 3.2s ease-in-out infinite}
.drow .dt{min-width:0}.drow .dt b{display:block;font-size:.86rem}.drow .dt span{display:block;color:var(--faint);font-size:.76rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:9rem}
.ddot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--line-strong)}
.ddot.editing{background:var(--accent);box-shadow:0 0 0 3px var(--accent-tint);animation:dpulse 1.7s ease-in-out infinite}
.ddot.waiting{background:var(--warn)}
.panes{position:relative;padding:18px 20px}
.pane{display:none;flex-direction:column;gap:9px;min-height:15rem}
.phd{display:flex;align-items:center;gap:8px;padding-bottom:11px;margin-bottom:3px;border-bottom:1px solid var(--line)}
.phd b{font-size:.92rem}.phd code{font:.74rem var(--mono);color:var(--faint)}
.pprc{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font:600 .68rem var(--mono);padding:3px 9px;border-radius:999px;background:var(--accent-tint);color:var(--accent-text)}
.pck{width:6px;height:6px;border-radius:50%;background:var(--accent)}
.bub{max-width:78%;padding:8px 12px;border-radius:14px;font-size:.87rem;line-height:1.5;animation:dup .3s ease both}
.bub.you{align-self:flex-end;background:rgba(34,197,94,.13);border:1px solid rgba(34,197,94,.22);border-top-right-radius:4px}
.bub.ag{align-self:flex-start;background:rgba(14,165,233,.11);border:1px solid rgba(14,165,233,.2);border-top-left-radius:4px;animation-delay:.1s}
@keyframes dbob{50%{transform:translateY(-2px)}}
@keyframes dpulse{50%{box-shadow:0 0 0 6px transparent}}
@keyframes dup{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
#demo-0:checked~.rows .dr0,#demo-1:checked~.rows .dr1,#demo-2:checked~.rows .dr2,#demo-3:checked~.rows .dr3,#demo-4:checked~.rows .dr4{background:var(--line-strong)}
#demo-0:checked~.panes .pn0,#demo-1:checked~.panes .pn1,#demo-2:checked~.panes .pn2,#demo-3:checked~.panes .pn3,#demo-4:checked~.panes .pn4{display:flex}
#demo-0:focus-visible~.rows .dr0,#demo-1:focus-visible~.rows .dr1,#demo-2:focus-visible~.rows .dr2,#demo-3:focus-visible~.rows .dr3,#demo-4:focus-visible~.rows .dr4{outline:2px solid var(--accent-text);outline-offset:-2px}
@media (max-width:640px){.demo{grid-template-columns:1fr}.rows{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid var(--line)}.drow{flex:none}.drow .dt span{display:none}}

/* Motion, like the board: a living background, faces that bob and blink, a staggered entrance, sections that rise in. */
body{background-size:140% 140%,140% 140%,auto;animation:bgdrift 18s ease-in-out infinite alternate}
@keyframes bgdrift{to{background-position:30% 20%,70% 60%,0 0}}
.hero>*{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
.hero>*:nth-child(2){animation-delay:.08s}.hero>*:nth-child(3){animation-delay:.16s}.hero>*:nth-child(4){animation-delay:.24s}.hero>*:nth-child(5){animation-delay:.32s}.hero>*:nth-child(6){animation-delay:.4s}.hero>*:nth-child(7){animation-delay:.48s}
@keyframes rise{from{opacity:0;transform:translateY(18px);filter:blur(4px)}}
.faces .ava{animation:fbob 3s ease-in-out infinite,fin .6s cubic-bezier(.3,1.6,.5,1) both;filter:drop-shadow(0 6px 6px rgba(0,0,0,.35));transition:transform .25s}
.faces .ava:nth-child(2n){animation-delay:-1.1s,.05s}.faces .ava:nth-child(3n){animation-delay:-2s,.1s}.faces .ava:nth-child(4n){animation-delay:-.6s,.15s}.faces .ava:nth-child(5n){animation-delay:-1.6s,.2s}
.faces .ava:hover{transform:translateY(-6px) scale(1.15) rotate(-6deg)}
@keyframes fbob{50%{translate:0 -5px}}
@keyframes fin{from{opacity:0;scale:.3}}
.ava circle[fill="#0b0b10"],.ava rect[fill="#0b0b10"],.ava ellipse[fill="#0b0b10"]{transform-box:fill-box;transform-origin:center;animation:blink 5s infinite}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
h1 span{background:linear-gradient(90deg,var(--accent),#6ee7a0,#38bdf8,var(--accent));background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 6s linear infinite}
@keyframes shine{to{background-position:300% 0}}
.pill{animation:rise .7s both,glowp 2.6s ease-in-out infinite 1s}
@keyframes glowp{50%{box-shadow:0 0 0 6px var(--accent-tint)}}
.shot{animation:rise .9s .5s cubic-bezier(.2,.8,.2,1) both,float 6s ease-in-out 1.4s infinite;transition:transform .4s,box-shadow .4s}
.shot:hover{transform:translateY(-4px) scale(1.01);box-shadow:0 0 0 1px var(--accent),0 30px 70px -20px rgba(34,197,94,.45)}
@keyframes float{50%{translate:0 -8px}}
@supports (animation-timeline:view()){section{animation:rise linear both;animation-timeline:view();animation-range:entry 0% entry 40%}}
.steps>*,.limits li{transition:transform .25s,box-shadow .25s}.steps>*:hover{transform:translateY(-4px)}
.copy,button{transition:transform .15s,filter .2s}.copy:hover,button:hover{filter:brightness(1.15)}.copy:active,button:active{transform:scale(.95)}

.mac{margin:30px auto 0;max-width:1100px;border-radius:14px;overflow:hidden;background:#0b0b10;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 40px 90px -30px rgba(34,197,94,.35),0 30px 60px -30px rgba(0,0,0,.8);animation:rise .9s .5s cubic-bezier(.2,.8,.2,1) both}
.mbar{display:flex;align-items:center;gap:7px;padding:10px 14px;background:#16161d;border-bottom:1px solid rgba(255,255,255,.06)}.mbar i{width:11px;height:11px;border-radius:50%;background:#ff5f57}.mbar i:nth-child(2){background:#febc2e}.mbar i:nth-child(3){background:#28c840}.mbar span{flex:1;text-align:center;margin-right:50px;font:500 12px var(--body);color:rgba(236,236,241,.55)}
.live{display:block;width:100%;height:min(78vh,720px);border:0;background:#06060a}
@media (max-width:700px){.live{height:640px}}
`;

function layout(base: string, meta: PageMeta, body: string): string {
	const t = copyFor(meta.lang ?? "en");
	const zhPrefix = meta.lang === "zh" ? "/zh" : "";
	const root = new URL(`${base}/`).pathname.replace(/\/$/, "");
	return `<!doctype html><html lang="${t.lang}"><head>
${head(base, meta)}
${FLISK_SANS_LINK}
<style>${STYLE}</style><script defer data-domain="run-my-agents.flisk.si" src="https://flisk.sh/a.js"></script><script src="https://flisk.si/assets/bar.js" data-product="Run My Agents" data-icon="run-my-agents" data-accent="#22c55e" data-text="Run a team of AI coding agents on your own laptop." defer></script></head><body>
<header class="top"><nav class="wrap" aria-label="Site"><a class="brand" href="${root}${zhPrefix}/"><img src="${root}/icon.svg" alt="" width="20" height="20"><span>${esc(SITE.name)}</span></a><a href="${root}${zhPrefix}/about">${t.about}</a><a href="${SITE.repo}">GitHub</a>${langPicker(root, meta.lang ?? "en", meta.noindex ? null : meta.path.replace(/^zh\/?/, ""))}<a class="play" href="${root}/play"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L3.9 1.1a.6.6 0 0 0-.9.5z" fill="currentColor"/></svg>${t.play}</a></nav></header>
<script>${LANG_SCRIPT}</script>
<main>${body}</main>
<footer><div class="wrap">${meta.lang === "zh" ? `MIT 许可证。由 <a href="${SITE.author.url}">${esc(SITE.author.name)}</a> 制作，通过 <a href="https://github.com/flisk-sh/flisk-cli">Flisk</a> 在本地运行。<a href="${SITE.repo}">GitHub 源码</a>。` : `MIT licensed. Made by <a href="${SITE.author.url}">${esc(SITE.author.name)}</a> and run locally with <a href="https://github.com/flisk-sh/flisk-cli">Flisk</a>. <a href="${SITE.repo}">Source on GitHub</a>.`}<p class="fnote">${meta.lang === "zh" ? FONT_NOTE.zh : FONT_NOTE.en}</p></div></footer>
</body></html>`;
}

/** The Mac app: the board in its own window, built in. The app is not notarized, so a browser download is blocked
 * by macOS ("damaged"); the one-line install (install-mac.ts) saves it with curl, which macOS does not block. */
export const MAC_INSTALL_CMD =
	"curl -fsSL https://run-my-agents.flisk.si/install.sh | sh";
export const MAC_UNBLOCK = 'xattr -cr "/Applications/Run My Agents.app"';
function downloadMac(): string {
	return `<div class="dl"><a class="dlb" id="dlb" href="#mac-steps" data-cmd="${esc(MAC_INSTALL_CMD)}"><b>Download for macOS</b><small>Free · Apple Silicon and Intel · macOS 13+</small></a><div class="steps" id="mac-steps"><p class="ok" id="dlok">Do this:</p><ol><li>Open <b>Terminal</b>: press <b>⌘ Space</b>, type Terminal, press <b>Enter</b>.</li><li>Paste with <b>⌘ V</b> and press <b>Enter</b>. The app installs and opens.</li></ol><pre class="dlcmd" id="dlcmd">${esc(MAC_INSTALL_CMD)}</pre><p class="small">Run it again any time to update. macOS blocks apps downloaded in a browser that Apple has not approved, so the app installs from Terminal instead.</p><details><summary>Prefer the zip?</summary><p><a href="${MAC_DOWNLOAD}">Download Run-My-Agents-macOS.zip</a>. After you move it to Applications, run this once:</p><pre>${esc(MAC_UNBLOCK)}</pre></details></div></div>`;
}

function installBox(t: Copy): string {
	const steps = installSteps();
	if (!steps) return "";
	return `<div class="install"><div class="bar">${t.inClaude}</div><pre>${steps.commands
		.map((c) => `<span class="p">&gt; </span>${esc(c)}`)
		.join("\n")}</pre></div>`;
}

/** A short exchange for the clickable demo, keyed to an existing agent in AGENTS by role. */
interface DemoStep {
	role: string;
	you: string;
	agent: string;
	pr?: number;
}

const DEMO: DemoStep[] = [
	{
		role: "Code",
		you: "fix the 500 on checkout",
		agent:
			"Found it — `total` was undefined on an empty cart. Fixed, tests added, pushed.",
		pr: 41,
	},
	{
		role: "Bug",
		you: "why does the app crash on iOS only",
		agent:
			"The crash log points at a race in the auth refresh. Reproducing it now, back in a minute.",
	},
	{
		role: "Refactor",
		you: "split payments.ts, it's 900 lines",
		agent:
			"Split into charge, refund and webhooks, same tests, same behavior. Ready for a look.",
	},
	{
		role: "Feature",
		you: "add dark mode",
		agent:
			"Added a theme toggle and a prefers-color-scheme default. Screenshot in the PR.",
		pr: 52,
	},
	{
		role: "Design",
		you: "the pricing page feels cramped",
		agent:
			"Opened up the spacing and gave the button its own row. Diff is small, want to see it?",
	},
];

/**
 * A board you can click: plain radio inputs and labels pick which agent's chat shows, matched in the CSS above by
 * id. No JavaScript, so it works under the page's `default-src 'none'` CSP.
 */
function demoBoard(): string {
	const steps = DEMO.map((d) => ({
		...d,
		a: AGENTS.find((a) => a.role === d.role) as Agent,
	}));
	const inputs = steps
		.map(
			(_, i) =>
				`<input type="radio" name="demo" id="demo-${i}" class="dr"${i === 0 ? " checked" : ""}>`,
		)
		.join("");
	const rows = steps
		.map(
			(d, i) =>
				`<label for="demo-${i}" class="drow dr${i}"><span class="ddot ${d.a.state}"></span>${avatar(d.a, 34)}<span class="dt"><b>${esc(d.a.role)}</b><span>${esc(d.a.task)}</span></span></label>`,
		)
		.join("");
	const panes = steps
		.map(
			(d, i) =>
				`<div class="pane pn${i}"><div class="phd">${avatar(d.a, 26)}<b>${esc(d.a.role)}</b><code>${esc(d.a.file)}</code>${d.pr ? `<span class="pprc"><span class="pck"></span>#${d.pr} merged</span>` : ""}</div><div class="bub you">${esc(d.you)}</div><div class="bub ag">${esc(d.agent)}</div></div>`,
		)
		.join("");
	return `<fieldset class="demo"><legend class="sr-only">Click an agent to see its chat</legend>${inputs}<div class="rows">${rows}</div><div class="panes">${panes}</div></fieldset>`;
}

export function homePage(base: string, lang: Lang = "en"): string {
	const t = copyFor(lang);
	const root = lang === "zh" ? "zh/" : "";
	return layout(
		base,
		{
			lang,
			path: root,
			title: `${SITE.name}: ${t.tagline}`,
			description: t.description,
		},
		`<div class="herobg"><div class="wrap hero"><div class="faces">${AGENTS.map((a) => avatar(a, 40)).join("")}</div><span class="pill">${t.pill}</span>
<h1>Run My <span>Agents</span></h1>
<p class="lede">${t.lede}</p>
${downloadMac()}
<p class="or">${t.orPlugin}</p>
${installBox(t)}
<p class="meta">${t.meta}</p></div></div><div class="wrap"><div><div class="mac"><div class="mbar"><i></i><i></i><i></i><span>Run My Agents</span></div><iframe class="live" src="/demo/" title="Run My Agents board, live demo with made-up sessions" loading="lazy"></iframe></div><p class="meta">${t.demoNote}</p></div>
<section><h2>${t.demoIntro}</h2><p class="sub">${t.demoHint}</p>${demoBoard()}</section>
<section><h2>${t.termH}</h2><p class="sub">${t.termSub}</p>
<div class="term"><div><span class="who">session 1 ·</span> Edit api.ts <span class="ok">✓</span></div>
<div><span class="who">session 2 ·</span> Edit api.ts</div>
<div class="warn">⚠ Another Claude session (9d5f2846 on branch fix-login) edited api.ts 2 min ago.</div>
<div class="warn">&nbsp;&nbsp;Read the file again first, or work on a different file.</div>
<div><span class="who">session 2 ·</span> Read api.ts, then Edit api.ts <span class="ok">✓ nothing lost</span></div></div></section>
<section><h2>${t.howH}</h2><p class="sub">${t.howSub}</p><div class="steps">
${t.steps.map(([h, p], i) => `<div class="card"><div class="n">0${i + 1}</div><h3>${h}</h3><p>${p}</p></div>`).join("\n")}</div></section>
<section><h2>${t.limitsH}</h2><ul class="limits">${t.limits.map((l) => `<li>${l}</li>`).join("")}</ul></section></div><script>${DL_SCRIPT}</script>`,
	);
}

export function aboutPage(base: string, lang: Lang = "en"): string {
	const t = copyFor(lang);
	return layout(
		base,
		{
			lang,
			path: lang === "zh" ? "zh/about" : "about",
			title: t.aboutTitle,
			description: t.aboutDescription,
			jsonLd: [faqJsonLd(t.faq)],
			crumbs: [{ name: t.about, path: lang === "zh" ? "zh/about" : "about" }],
		},
		`<div class="wrap prose"><h1>${esc(t.aboutH1)}</h1>
<p class="lede">${esc(t.description)}</p>
${installBox(t)}
<h2 style="margin-top:40px">${t.questions}</h2>
<dl>${t.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl>
<h2 style="margin-top:40px">${t.aiH}</h2>
<div class="install"><pre>claude mcp add --transport http run-my-agents ${esc(base)}/mcp</pre></div></div>`,
	);
}

export function notFoundPage(base: string): string {
	const root = new URL(`${base}/`).pathname.replace(/\/$/, "");
	return layout(
		base,
		{
			path: "404",
			title: "Page not found",
			description: `This address is not a page on ${SITE.name}.`,
			noindex: true,
		},
		`<div class="wrap prose"><h1>Page not found</h1><p class="lede">Go to the <a href="${root}/">home page</a> to install ${esc(SITE.name)}.</p></div>`,
	);
}
