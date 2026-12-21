// The board's one page: a Discord-style sidebar of agents (30%) and the selected agent's channel. It loads
// /api/sessions every 3 seconds and draws everything in the browser, so selection and folds survive refreshes.
//
// Corners are concentric: an inner radius is the outer radius minus the padding between them, so nested
// curves share one centre instead of bulging (r_inner = r_outer - gap). One ladder drives every corner:
//
//   app 22 ─ pad 8 ─► panel 14 ─ pad 6 ─► row 8 ─ pad 4 ─► chip 4

import { KITCHEN_CSS, KITCHEN_HTML, KITCHEN_JS } from "./kitchen/view";
import { renderMarkdown } from "./markdown";
import { EXTRAS } from "../../web/src/avatars";
// A text import, so `bun build --compile` (the Mac app) embeds the file instead of reading node_modules at start.
import PREACT_UMD from "../node_modules/preact/dist/preact.min.js" with { type: "text" };

// Preact's UMD build (defines the global `preact`), inlined so the board works offline.
const PREACT = (PREACT_UMD as unknown as string).replace(/\/\/# sourceMappingURL=.*$/m, "");

export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Run My Agents</title><style>
@font-face{font-family:"Geist";src:url(fonts/geist.woff2) format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:"Geist Mono";src:url(fonts/geist-mono.woff2) format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
:root{color-scheme:dark;--r-app:22px;--p1:8px;--r-panel:calc(var(--r-app) - var(--p1));--p2:6px;--r-row:calc(var(--r-panel) - var(--p2));--p3:4px;--r-chip:calc(var(--r-row) - var(--p3));
--text:#ececf1;--muted:rgba(236,236,241,.55);--line:rgba(255,255,255,.07);--green:#22c55e;--mint:#6ee7a0;--amber:#f59e0b;
--body:"Geist",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"Geist Mono",ui-monospace,Menlo,monospace}
*{box-sizing:border-box}html,body{height:100%;margin:0}
html{font-family:var(--body)}body{background:#06060a;color:var(--text);font:13px/1.5 var(--body);-webkit-font-smoothing:antialiased;padding:var(--p1)}
.app{height:100%;display:grid;grid-template-columns:30% minmax(0,1fr);gap:var(--p1);padding:var(--p1);border-radius:var(--r-app);background:linear-gradient(120deg,#0b0b12,#10101a,#0c1210,#0b0b12);background-size:300% 300%;animation:bg 14s ease infinite;box-shadow:inset 0 0 0 1px var(--line)}
@keyframes bg{50%{background-position:100% 50%}}
.side,.main{border-radius:var(--r-panel);background:rgba(18,18,26,.75);box-shadow:inset 0 0 0 1px var(--line);overflow:auto;padding:var(--p2)}
.main{display:flex;flex-direction:column;padding:0}
.proj{padding:8px 10px;font-weight:600;border-radius:var(--r-row);cursor:pointer;display:flex;justify-content:space-between;transition:background .2s}.proj:hover{background:#1e1e28}.proj small{font:11px var(--mono);color:var(--muted)}
.grp{font:11px var(--mono);color:var(--muted);margin:12px 10px 6px;cursor:pointer;user-select:none;transition:color .2s}.grp:hover{color:var(--text)}
.it{display:flex;align-items:center;gap:10px;padding:8px 10px;min-height:60px;border-radius:var(--r-row);cursor:pointer;transition:background .2s,transform .2s}
.it:hover{background:#1e1e28;transform:translateX(3px)}.it:active{transform:scale(.97)}
.it.sel{background:linear-gradient(90deg,#26263a,#1b1b25);box-shadow:inset 2px 0 0 var(--green)}
button,input,textarea,select{font-family:inherit}.nm::first-letter{font-weight:700;font-size:1.08em;color:var(--mint);letter-spacing:.01em}.it .t{min-width:0;flex:1}.nm{display:block;font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.meta{display:flex;gap:7px;align-items:center;font-size:11px;color:var(--muted);margin:4px 0 0}.md{font:600 10px var(--mono);letter-spacing:.04em;border-radius:var(--r-chip);padding:2px 6px}
.meta{flex-wrap:wrap}
/* Sidebar cards: the session name leads, the badges stay small and quiet. */
.it .nm{font-size:14.5px;font-weight:700;color:#f4f4f8;letter-spacing:-.005em;margin-bottom:2px}
.it .meta{gap:4px;font-size:10px}
.it .ag,.it .md{font-size:8px;padding:0 4px;letter-spacing:.03em}
.it .prc,.it .ach{font-size:9px;padding:0 4px;gap:2px}
.it .prc svg{width:8px;height:8px}.it .ach .ring{width:11px;height:11px}.it .ach.need i{width:5px;height:5px}
.it .rl{font-size:8.5px;padding:0 4px}
.rl{font:600 10px var(--mono);border-radius:var(--r-chip);padding:2px 6px}.it small{display:block;color:var(--muted);font-size:11px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av{position:relative;flex:none;animation:bob 3s ease-in-out infinite;filter:drop-shadow(0 4px 4px rgba(0,0,0,.55));transition:transform .2s;cursor:pointer}
.av:hover{transform:scale(1.15) rotate(6deg)}.av{animation-duration:var(--spin,3s);animation-delay:var(--dl,0s)}
.av.low{animation:shake2 var(--shake,.5s) linear infinite;animation-delay:0s}
.av.wig{animation:wiggle var(--wig,1s) ease-in-out infinite;animation-delay:0s}.av.wig .pup{animation-duration:.9s}
@keyframes shake2{0%,100%{transform:translate(0,0) rotate(0)}15%{transform:translate(-2px,1px) rotate(-7deg)}30%{transform:translate(2px,-1px) rotate(6deg)}45%{transform:translate(-2px,-1px) rotate(-6deg)}60%{transform:translate(2px,1px) rotate(7deg)}75%{transform:translate(-1px,1px) rotate(-5deg)}}
@keyframes wiggle{0%,100%{transform:rotate(0) translateY(0)}25%{transform:rotate(-5deg) translateY(-1px)}75%{transform:rotate(5deg) translateY(-1px)}}
.av.low .pup{animation-duration:.5s}.av.low .lid{animation-duration:1.2s}
.av.low .dot{background:#f43f5e;animation:pulsey .5s infinite}
@keyframes shake{0%,100%{transform:translate(0,0) rotate(0)}20%{transform:translate(-2px,1px) rotate(-6deg)}40%{transform:translate(2px,-1px) rotate(6deg)}60%{transform:translate(-2px,-1px) rotate(-5deg)}80%{transform:translate(2px,1px) rotate(5deg)}}
.av.jump{animation:jump .6s ease}
@keyframes jump{30%{transform:translateY(-12px) scale(1.15) rotate(-10deg)}60%{transform:translateY(0) scale(.95)}}
@keyframes bob{50%{transform:translateY(-3px) rotate(-3deg)}}
.lid{transform-box:fill-box;transform-origin:center;animation:blink calc(var(--spin,3s)*1.5) infinite}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
.pup{animation:look calc(var(--spin,3s)*1.7) ease-in-out infinite}
@keyframes look{0%,100%{transform:translate(0,0)}25%{transform:translate(-3px,0)}50%{transform:translate(3px,-2px)}75%{transform:translate(1px,2px)}}
.idle .pup{animation:none;transform:translate(0,3px)}
.dot{position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;border:2.5px solid #14141c}
.g{background:var(--green);animation:pulse 1.6s infinite}.y{background:var(--amber);animation:pulsey 1s infinite}.z{background:#55555f}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}100%{box-shadow:0 0 0 7px rgba(34,197,94,0)}}
@keyframes pulsey{0%{box-shadow:0 0 0 0 rgba(245,158,11,.7)}100%{box-shadow:0 0 0 8px rgba(245,158,11,0)}}
.badge{margin-left:auto;background:var(--amber);color:#2a1a00;font-size:11px;border-radius:999px;padding:0 6px;animation:pop 1.2s ease-in-out infinite}
@keyframes pop{50%{transform:scale(1.18)}}
.hd{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
.hd small{color:var(--muted);font:11px var(--mono)}
.hb{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.hb span{white-space:nowrap;font-size:11px;padding:4px 10px;border-radius:999px;background:#1d1d27;cursor:pointer;transition:background .2s,transform .2s}.hb span:hover{background:#2a2a38;transform:translateY(-1px)}
.feed{padding:var(--p2) 10px;display:flex;flex-direction:column;gap:4px;flex:1;overflow:auto}
.msg{display:flex;gap:10px;animation:in .4s ease both;padding:8px;border-radius:var(--r-row);cursor:pointer;transition:background .2s}.msg:hover{background:rgba(255,255,255,.04)}
@keyframes in{from{opacity:0;transform:translateY(8px)}}
.msg time{color:var(--muted);font-size:11px;min-width:38px;padding-top:2px}
.msg p{margin:2px 0 0;color:#c9c9d3;white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.msg.open p{-webkit-line-clamp:unset}
/* A run of tool calls reads as the reply going on, not a row of badges dropped under it: one thin rail down the
   left, flush with the text above, one call per line. Only the line still running gets the live pulse. */
.tools{display:flex;flex-direction:column;align-items:flex-start;gap:1px;margin:5px 0 0 2px;padding-left:12px;position:relative}
.tools::before{content:"";position:absolute;left:3px;top:3px;bottom:9px;width:1px;background:linear-gradient(var(--line),transparent 94%)}
.tool{display:inline-flex;align-items:center;gap:6px;max-width:100%;font:11px var(--mono);color:var(--muted);padding:2px 6px;border-radius:6px;cursor:pointer;transition:color .15s,background .15s}.tool:hover{color:var(--text);background:rgba(255,255,255,.045)}
.tool::before{content:"";flex:none;width:5px;height:5px;border-radius:50%;background:#52525b;transition:background .2s}
.tool.bad{color:#f87171}
.tool .chv{width:6px;height:6px;flex:none;margin-left:1px;border-right:1.4px solid currentColor;border-bottom:1.4px solid currentColor;opacity:.4;transform:rotate(45deg);transition:transform .2s,opacity .2s}
.tool.on{color:var(--text);background:rgba(110,231,160,.08)}.tool.on::before{background:#6ee7a0}.tool.on .chv{transform:rotate(-135deg);opacity:.85}
.tools.live .tool:last-child::before{background:#6ee7a0;box-shadow:0 0 0 3px rgba(110,231,160,.18);animation:ldot 1.2s ease-in-out infinite}
/* Expands right under its own line, in the message itself, like Claude Code's own tool-call blocks. */
.tooldet{margin:2px 0 4px 14px;border-radius:10px;background:#0d0d13;box-shadow:inset 0 0 0 1px var(--line);overflow:hidden;animation:lin .22s cubic-bezier(.2,.8,.2,1) both}
.warn{border:1px solid var(--amber);color:var(--amber);border-radius:var(--r-row);padding:8px 10px;font-size:12px;animation:glow 2s ease-in-out infinite;cursor:pointer;display:flex;justify-content:space-between;gap:10px;margin:var(--p2) 10px 0}.warn:hover{background:rgba(245,158,11,.15)}
@keyframes glow{50%{box-shadow:0 0 18px rgba(245,158,11,.35)}}
.typing{display:flex;gap:4px;padding:6px 0 6px 56px}.typing i{width:6px;height:6px;border-radius:50%;background:#8a8a99;animation:ty 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes ty{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-5px);opacity:1}}
.box{margin:var(--p2);background:#1a1a22;border-radius:var(--r-row);padding:10px 12px;color:var(--muted);font:11px var(--mono);cursor:pointer;display:flex;justify-content:space-between;gap:10px;transition:background .2s,color .2s}.box:hover{background:#22222d;color:var(--text)}
.box span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.box b{display:inline-block;width:7px;height:13px;background:var(--mint);vertical-align:-2px;animation:cur 1s steps(1) infinite}@keyframes cur{50%{opacity:0}}
.toast{position:fixed;right:24px;bottom:24px;background:var(--green);color:#04120a;font-size:12px;padding:6px 12px;border-radius:var(--r-row);opacity:0;transform:translateY(6px);transition:opacity .3s,transform .3s;pointer-events:none}.toast.on{opacity:1;transform:none}
.ag{font:600 10px var(--mono);letter-spacing:.04em;border-radius:var(--r-chip);padding:2px 6px;background:#2a2340;color:#c4b5fd}.ag.codex{background:#123028;color:#6ee7b7}.ag.grok{background:#1a1a1a;color:#e5e5e5}
.tok{font:10px var(--mono);color:var(--muted)}
.meter{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--line);font:11px var(--mono);color:var(--muted)}
.bar{flex:1;height:6px;border-radius:999px;background:#1d1d27;overflow:hidden}.bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--green),var(--mint));transition:width .6s;background-size:200% 100%;animation:shim 2.4s linear infinite}
@keyframes shim{to{background-position:-200% 0}}
.bar.hot i{background:linear-gradient(90deg,var(--amber),#fb7185);background-size:200% 100%}
.btn{font:600 11px var(--body);padding:4px 10px;border-radius:999px;background:#1d1d27;color:var(--text);cursor:pointer;border:0;transition:background .2s,transform .2s}.btn:hover{background:#2a2a38;transform:translateY(-1px)}.btn.go{background:var(--amber);color:#2a1a00}.btn.go:hover{background:#fbbf24}
.panel{margin:var(--p2);padding:10px;border-radius:var(--r-row);background:#1a1a22;display:flex;flex-direction:column;gap:8px;font-size:12px;animation:in .3s ease both}
.panel input[type=number]{width:100%;background:#0f0f15;border:1px solid var(--line);border-radius:var(--r-chip);color:var(--text);padding:6px 8px;font:12px var(--mono)}
.panel label{display:flex;gap:8px;align-items:center;cursor:pointer;color:var(--muted)}.panel label:hover{color:var(--text)}
.skills{display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:6px;padding:var(--p2) 10px;border-bottom:1px solid var(--line);animation:in .3s ease both}
.sk{padding:8px 10px;border-radius:var(--r-row);background:#1a1a22;cursor:pointer;transition:background .2s,transform .2s}.sk:hover{background:#23232e;transform:translateY(-2px)}
.sk b{font:600 12px var(--mono);color:var(--mint)}.sk p{margin:2px 0 0;color:var(--muted);font-size:11px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.compose{position:relative;margin:var(--p2);border-radius:var(--r-row);background:#0b0b10;box-shadow:inset 0 0 0 1px var(--line);overflow:hidden;transition:box-shadow .3s}
.compose:focus-within{box-shadow:inset 0 0 0 1px rgba(110,231,183,.35),0 8px 24px -12px rgba(34,197,94,.5)}
.compose .row{position:relative;display:flex;gap:8px;align-items:flex-end;padding:2px 10px 10px 12px}
.compose .row>*{flex:none;height:28px;display:flex;align-items:center}
#msg{flex:1 1 auto;min-width:0;resize:none;border:0;outline:0;margin:0;padding:4px 0;box-sizing:border-box;height:28px;display:block;background:transparent;color:var(--text);font:14px/20px var(--body);max-height:160px;caret-color:var(--mint);overflow-y:auto}
#msg::placeholder{color:var(--muted)}
.glow{position:absolute;top:-30px;left:0;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(167,139,250,.32),rgba(56,189,248,.12) 45%,transparent 70%);pointer-events:none;opacity:0;transition:left .15s ease-out,top .15s ease-out,opacity .3s}
.compose:focus-within .glow{opacity:1}
.line{position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#22c55e,#38bdf8,#a78bfa,#22c55e);background-size:200% 100%;animation:sweep 2.4s linear infinite;opacity:.35;transition:opacity .3s}
.compose:focus-within .line,.compose.hot .line{opacity:1;box-shadow:0 0 12px rgba(56,189,248,.6)}
@keyframes sweep{to{background-position:-200% 0}}
.compose .fill{position:absolute;left:0;bottom:0;height:3px;width:0;background:rgba(255,255,255,.55);mix-blend-mode:overlay;transition:width .15s ease-out;pointer-events:none}
.sh{position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.07) 50%,transparent 70%);background-size:250% 100%;animation:shim2 2.6s linear infinite;pointer-events:none}
@keyframes shim2{from{background-position:150% 0}to{background-position:-100% 0}}
.ch{font:11px var(--mono);color:var(--muted);min-width:26px;justify-content:flex-end}
.eq{gap:3px;align-items:flex-end;padding-bottom:5px}.eq i{width:3px;height:4px;border-radius:2px;background:var(--mint);transition:height .2s}
.compose.hot .eq i{animation:eq .45s ease-in-out infinite alternate}.compose.hot .eq i:nth-child(2){animation-delay:.1s}.compose.hot .eq i:nth-child(3){animation-delay:.2s}.compose.hot .eq i:nth-child(4){animation-delay:.3s}
@keyframes eq{from{height:4px}to{height:18px}}
.sky{position:relative;height:20px;margin:0 10px;pointer-events:none}
.fairy{position:absolute;top:1px;left:0;width:30px;height:24px;scale:.7;transform-origin:left top;pointer-events:none;animation:fx 9s ease-in-out infinite alternate,fy 1.8s ease-in-out infinite alternate}
.fairy.f2{animation-duration:12s,2.3s;animation-delay:-5s,-1s}
@keyframes fx{from{left:0}to{left:calc(100% - 22px)}}@keyframes fy{from{translate:0 0}to{translate:0 3px}}
.fairy b{position:absolute;left:11px;top:10px;width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#fde68a 40%,#f59e0b);box-shadow:0 0 9px 3px rgba(253,230,138,.8)}
.fairy.f2 b{background:radial-gradient(circle at 35% 35%,#fff,#c4b5fd 45%,#8b5cf6);box-shadow:0 0 9px 3px rgba(196,181,253,.8)}
.fairy i{position:absolute;top:0;width:13px;height:17px;border-radius:60% 60% 50% 50%;background:linear-gradient(160deg,rgba(255,255,255,.55),rgba(186,230,253,.15));border:1px solid rgba(255,255,255,.4);transform-origin:bottom center;animation:flap .16s ease-in-out infinite alternate}
.fairy i.wl{left:3px;rotate:-28deg}.fairy i.wr{left:14px;rotate:28deg;animation-delay:.08s}
@keyframes flap{from{scale:1 1}to{scale:.35 1}}
.watch{width:28px;transition:transform .3s}.watch .ava{animation:none;filter:none}
.watch .pup{animation:none;transition:transform .15s ease-out}
.compose:focus-within .watch{transform:translateY(-2px) rotate(-4deg)}
.queue{display:flex;flex-direction:column;gap:4px;margin:0 0 6px}.queue:empty{display:none}.qi{display:flex;align-items:center;gap:8px;padding:5px 6px 5px 12px;border-radius:10px;background:#12121a;box-shadow:inset 0 0 0 1px var(--line);font-size:12px}.qt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}.qnow,.qx{border:0;border-radius:var(--r-chip);padding:4px 10px;font:600 11px var(--body);cursor:pointer;background:rgba(255,255,255,.06);color:var(--text)}.qnow:hover{background:var(--green);color:#04120a}.qx{padding:4px 8px;color:var(--muted)}
.send{border:0;border-radius:var(--r-chip);padding:7px 14px;font:600 12px var(--body);color:#04120a;background:var(--green);cursor:pointer;transition:transform .2s,background .2s}.send:hover{background:var(--mint);transform:translateY(-1px)}.send:disabled{opacity:.5;cursor:wait}
.rs{font:13px var(--mono);color:var(--muted);cursor:pointer;padding:0 4px}.rs:hover{color:var(--text)}
.sent{position:absolute;left:14px;top:10px;right:120px;font:13px/1.5 var(--body);color:var(--mint);white-space:nowrap;overflow:hidden;pointer-events:none;animation:up .6s ease-in forwards}@keyframes up{to{transform:translateY(-20px);opacity:0}}
.btn.new{background:var(--green);color:#04120a}.btn.new:hover{background:var(--mint)}
.side .btns{display:flex;gap:6px;flex-wrap:wrap;padding:0 6px}
.dlg{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center}.dlg[hidden]{display:none}
.dbg{position:absolute;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(3px)}
.dcard{position:relative;width:min(560px,92vw);max-height:92vh;overflow:auto;background:#14141c;border-radius:var(--r-app);padding:var(--p1);box-shadow:inset 0 0 0 1px var(--line),0 30px 80px rgba(0,0,0,.6);animation:in .25s ease both}
.dcard .in{background:#1a1a22;border-radius:var(--r-panel);padding:14px;display:flex;flex-direction:column;gap:10px}
.dcard h3{margin:0;font-size:15px}
.lbl{font:11px var(--mono);color:var(--muted);display:flex;gap:8px;align-items:center}.lbl em{color:var(--mint);font-style:normal}
#ntext{width:100%;resize:vertical;min-height:70px;max-height:200px;background:#0f0f15;border:1px solid var(--line);border-radius:var(--r-row);color:var(--text);padding:10px;font:13px/1.5 var(--body);outline:0}#ntext:focus{border-color:rgba(110,231,183,.45)}
.seg{display:flex;gap:6px;flex-wrap:wrap}.sg{padding:6px 12px;border-radius:var(--r-chip);background:#0f0f15;cursor:pointer;transition:background .2s;font-size:12px;border:1px solid transparent}.sg:hover{background:#23232e}.sg.on{border-color:var(--green);background:rgba(34,197,94,.12)}.sg.off{opacity:.45}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.rc{display:inline-flex;align-items:center;gap:5px;padding:3px 9px 3px 4px;border-radius:999px;background:#0f0f15;cursor:pointer;font-size:12px;border:1px solid transparent;transition:background .2s,transform .2s}.rc:hover{background:#23232e;transform:translateY(-1px)}.rc.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}.rc em{font:600 9px var(--mono);font-style:normal;color:var(--mint);margin-left:2px}
.dcard select,.dcard input.f{background:#0f0f15;border:1px solid var(--line);border-radius:var(--r-row);color:var(--text);padding:7px 9px;font:12px var(--mono);outline:0;width:100%}
.dact{display:flex;gap:8px;justify-content:flex-end}
.roles{display:flex;flex-wrap:wrap;gap:6px;padding:var(--p2) 10px;border-bottom:1px solid var(--line);animation:in .3s ease both}
.cmenu{position:fixed;z-index:60;min-width:240px;max-width:320px;max-height:92vh;overflow:auto;padding:var(--p3);border-radius:var(--r-panel);background:#1a1a22;box-shadow:inset 0 0 0 1px var(--line),0 18px 50px rgba(0,0,0,.6);font-size:12.5px;transform-origin:top left;animation:mpop .14s ease-out both}
@keyframes mpop{from{opacity:0;transform:scale(.94) translateY(-4px)}}
.cmenu .mh{display:flex;gap:8px;align-items:center;padding:6px 8px 8px;margin-bottom:var(--p3);border-bottom:1px solid var(--line);font-weight:600}.cmenu .mh span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mi{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:6px 10px;border-radius:calc(var(--r-panel) - var(--p3));cursor:pointer;transition:background .15s,transform .15s}.mi:hover{background:#2a2a38;transform:translateX(2px)}
.mi em{font:11px var(--mono);color:var(--muted);font-style:normal}.mi.dng{color:#fb7185}
.msep{height:1px;background:var(--line);margin:var(--p3) 6px}
.msub{display:none;flex-wrap:wrap;gap:6px;padding:4px 8px 8px}.msub.on{display:flex}
.gx{--ro:20px;--ri:calc(var(--ro) - var(--p1));--rc:calc(var(--ri) - 6px)}
.gsv{display:block;width:100%;height:auto;overflow:visible}
.gc{border-radius:var(--ri);background:radial-gradient(120% 90% at 50% 0%,#262633,#15151d);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px var(--line);padding:8px 6px;text-align:center;min-width:0;transition:transform .25s,box-shadow .25s}
.gc:hover{transform:translateY(-2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.1),inset 0 0 0 1px rgba(110,231,183,.28),0 10px 24px -12px rgba(56,189,248,.45)}
.gc.off{opacity:.45}
.gcap{font:600 9px var(--mono);letter-spacing:.06em;color:var(--muted);margin-top:2px;text-transform:uppercase}.gcap b{display:block;font-size:12px;color:var(--text);letter-spacing:0}
.arc{stroke-dashoffset:calc(100 - var(--p));transition:stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)}
.gx:not(.live) .arc{--p:0}
.needle{--cur:var(--a);transform-origin:60px 62px;transform:rotate(var(--cur));transition:transform 1s cubic-bezier(.3,1.5,.5,1);filter:drop-shadow(0 0 3px rgba(255,255,255,.55))}
.gx:not(.live) .needle{--cur:-90deg}
.needle line{transform-origin:60px 62px}.needle.idle line{animation:sway 3.2s ease-in-out infinite}
@keyframes sway{50%{transform:rotate(1.8deg)}}
.needle.hot{animation:jit .18s linear infinite}@keyframes jit{50%{translate:.8px -.5px}}
.mdot{cursor:pointer;transform-box:fill-box;transform-origin:center;transition:transform .2s,filter .2s}.mdot:hover{transform:scale(1.6);filter:brightness(1.5)}
.mls{display:flex;justify-content:space-between;gap:4px;margin-top:4px}
.ml{flex:1;font:600 9px var(--mono);letter-spacing:.04em;padding:4px 0;border-radius:var(--rc);cursor:pointer;color:var(--muted);background:#12121a;transition:color .2s,background .2s,transform .2s,box-shadow .2s}.ml:hover{color:var(--text);transform:translateY(-2px);background:#1d1d29}
.ml.on{color:#06060a;background:var(--c);box-shadow:0 0 14px -2px var(--c);animation:glowp 2.2s ease-in-out infinite}@keyframes glowp{50%{box-shadow:0 0 20px 0 var(--c)}}
.leds{display:flex;gap:5px;align-items:flex-end;justify-content:center;height:64px;padding-top:6px}
.led{width:14px;border-radius:5px;background:#33334a;box-shadow:inset 0 1px 0 rgba(255,255,255,.08);cursor:pointer;transition:background .3s,box-shadow .3s,transform .2s;transition-delay:calc(var(--i)*70ms),calc(var(--i)*70ms),0s}
.led.on{background:var(--c);box-shadow:0 0 10px -1px var(--c);animation:ledp 2.4s ease-in-out infinite;animation-delay:calc(var(--i)*.15s)}@keyframes ledp{50%{filter:brightness(1.35)}}
.led:hover{transform:translateY(-3px) scaleY(1.06);filter:brightness(1.4)}
.gx:not(.live) .led.on{background:#33334a;box-shadow:none}
.elab{display:flex;justify-content:center;gap:5px;font:600 8px var(--mono);color:var(--muted);margin-top:3px}.elab span{width:14px;text-align:center;cursor:pointer;transition:color .2s,transform .2s}.elab span:hover{color:var(--text);transform:translateY(-1px)}
.autob{display:inline-block;margin-top:4px;font:600 8px var(--mono);letter-spacing:.06em;padding:2px 8px;border-radius:999px;background:#12121a;color:var(--muted);cursor:pointer;transition:background .2s,color .2s,transform .2s}.autob:hover{background:#23232e;color:var(--text);transform:translateY(-1px)}
.swr{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 9px;border-radius:var(--rc,8px);cursor:pointer;font-size:12px;transition:background .2s,transform .2s}.swr:hover{background:#1f1f2a;transform:translateX(2px)}
.swt{position:relative;flex:none;width:40px;height:22px;border-radius:999px;background:linear-gradient(#0d0d13,#1a1a24);box-shadow:inset 0 2px 4px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.06);transition:background .3s,box-shadow .3s}
.swt b{position:absolute;left:2px;top:2px;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#9aa0b4 55%,#5b6075);box-shadow:0 2px 4px rgba(0,0,0,.6);transition:transform .35s cubic-bezier(.3,1.6,.5,1)}
.swr:hover .swt b{filter:brightness(1.15)}
.swt.on{background:linear-gradient(#16a34a,#22c55e);box-shadow:inset 0 2px 4px rgba(0,0,0,.35),0 0 14px -2px #22c55e;animation:glowg 2.4s ease-in-out infinite}.swt.on b{transform:translateX(18px)}
@keyframes glowg{50%{box-shadow:inset 0 2px 4px rgba(0,0,0,.35),0 0 20px 0 #22c55e}}
.swg,.gcard{border-radius:var(--ri);background:#15151d;box-shadow:inset 0 0 0 1px var(--line);padding:4px}
.gt2{display:flex;flex-wrap:wrap;gap:5px;padding:2px 2px 4px}
.cmenu.gp{--ro:20px;width:min(348px,94vw);min-width:0;max-width:none;padding:var(--p1);border-radius:var(--ro);background:linear-gradient(160deg,#1d1d28,#11111a);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 26px 80px rgba(0,0,0,.75),0 0 60px -20px rgba(56,189,248,.28);display:flex;flex-direction:column;gap:6px;animation:gpop .42s cubic-bezier(.2,1.25,.4,1) both}
@keyframes gpop{from{opacity:0;transform:scale(calc(var(--fit,1) * .86)) translateY(-8px)}}
.gp>*{animation:in .4s ease both}.gp>*:nth-child(2){animation-delay:.05s}.gp>*:nth-child(3){animation-delay:.1s}.gp>*:nth-child(4){animation-delay:.15s}.gp>*:nth-child(5){animation-delay:.2s}.gp>*:nth-child(6){animation-delay:.25s}.gp>*:nth-child(7){animation-delay:.3s}
.gh{display:flex;gap:10px;align-items:center;padding:6px 8px;border-radius:var(--ri);background:linear-gradient(90deg,rgba(255,255,255,.06),transparent);transition:background .3s}.gh:hover{background:linear-gradient(90deg,rgba(110,231,183,.14),transparent)}
.gh b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px}.gh .tags{display:flex;gap:5px;align-items:center;margin-top:3px;flex-wrap:wrap}
.gg2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.tl{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px;border-radius:var(--ri);background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;cursor:pointer;font:600 9px var(--mono);color:var(--muted);transition:transform .15s,box-shadow .15s,color .2s}
.tl:hover{color:var(--mint);transform:translateY(-2px)}.tl:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px var(--line),0 0 0 #0b0b10}.tl svg{width:20px;height:20px;transition:transform .3s}.tl:hover svg{transform:scale(1.2) rotate(-6deg)}
.cpy{display:flex;gap:6px}.cb{flex:1;text-align:center;padding:7px 0;border-radius:var(--rc);background:#15151d;box-shadow:inset 0 0 0 1px var(--line);font:600 10px var(--mono);color:var(--muted);cursor:pointer;transition:background .2s,color .2s,transform .2s}.cb:hover{background:#23232e;color:var(--text);transform:translateY(-2px)}
.dcard{animation:dpop .45s cubic-bezier(.2,1.25,.4,1) both;--ro:var(--r-app)}@keyframes dpop{from{opacity:0;transform:scale(.88) translateY(14px)}}
.dbg{animation:fade .3s ease both}@keyframes fade{from{opacity:0}}
.dhd{display:flex;align-items:baseline;gap:10px}.dsub{font:11px var(--mono);color:var(--muted)}
.tbox,.fbox{position:relative;border-radius:var(--r-row);padding:1px;background:linear-gradient(120deg,#2a2a40,#1f3a2c,#2a2a40);background-size:300% 100%;animation:tflow 8s linear infinite;transition:box-shadow .3s}
.tbox:focus-within,.fbox:focus-within{animation-duration:2.5s;box-shadow:0 0 26px -6px rgba(110,231,183,.55)}
@keyframes tflow{to{background-position:-300% 0}}
.dcard .tbox #ntext{border:0;border-radius:calc(var(--r-row) - 1px);background:#0f0f15}
.dcard .fbox input.f{border:0;border-radius:calc(var(--r-row) - 1px);background:#0f0f15}
.fch{display:flex;flex-wrap:wrap;gap:6px}
.fc{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;background:#0f0f15;font:11px var(--mono);color:var(--muted);cursor:pointer;border:1px solid transparent;transition:background .2s,color .2s,transform .2s,border-color .2s,box-shadow .2s}
.fc:hover{background:#23232e;color:var(--text);transform:translateY(-2px)}.fc.on{border-color:var(--green);color:var(--text);background:rgba(34,197,94,.12);box-shadow:0 0 14px -4px var(--green)}
.nrow{display:grid;grid-template-columns:1.7fr 1fr;gap:8px}
.sg.on{animation:glowg2 2.4s ease-in-out infinite}@keyframes glowg2{50%{box-shadow:0 0 16px -3px var(--green)}}
.btn{position:relative;overflow:hidden}
.btn.new::after,.btn.go::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.45) 50%,transparent 70%);transform:translateX(-120%);transition:transform .6s;pointer-events:none}
.btn.new:hover::after,.btn.go:hover::after{transform:translateX(120%)}
.panel.lp{animation:none}
.lp .lnum{display:flex;align-items:center;justify-content:center;gap:12px}
.lbtn{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;cursor:pointer;font:600 16px var(--mono);user-select:none;transition:transform .15s,box-shadow .15s,color .2s}
.lbtn:hover{transform:translateY(-2px);color:var(--mint)}.lbtn:active{transform:translateY(2px);box-shadow:inset 0 0 0 1px var(--line),0 0 0 #0b0b10}
#limv{font:700 24px var(--mono);min-width:76px;text-align:center;text-shadow:0 0 14px rgba(110,231,183,.4)}#limv.bump{animation:bump .3s ease}@keyframes bump{40%{transform:scale(1.25);color:var(--mint)}}
.lchips{justify-content:center}
.dcard .chips .rc:nth-child(1){animation-delay:0.04s}.dcard .chips .rc:nth-child(2){animation-delay:0.07s}.dcard .chips .rc:nth-child(3){animation-delay:0.11s}.dcard .chips .rc:nth-child(4){animation-delay:0.14s}.dcard .chips .rc:nth-child(5){animation-delay:0.18s}.dcard .chips .rc:nth-child(6){animation-delay:0.21s}.dcard .chips .rc:nth-child(7){animation-delay:0.25s}.dcard .chips .rc:nth-child(8){animation-delay:0.28s}.dcard .chips .rc:nth-child(9){animation-delay:0.32s}.dcard .chips .rc:nth-child(10){animation-delay:0.35s}.dcard .chips .rc:nth-child(11){animation-delay:0.39s}.dcard .chips .rc:nth-child(12){animation-delay:0.42s}
.dcard .chips .rc{animation:in .4s ease both}
.ic{width:13px;height:13px;flex:none;transition:transform .3s}
.btn{display:inline-flex;align-items:center;gap:6px;background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;color:var(--text);border:0;border-radius:999px;padding:7px 13px;font:600 11px var(--body);cursor:pointer;transition:transform .15s,box-shadow .15s,color .2s,filter .2s}
.btn:hover{transform:translateY(-2px);filter:brightness(1.18);background:linear-gradient(#232330,#17171f)}
.btn:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 0 0 #0b0b10}
.btn:hover .ic{transform:scale(1.25) rotate(90deg)}
.btn.new{background:linear-gradient(#34d27a,#22c55e);color:#04120a;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #15803d,0 8px 22px -8px rgba(34,197,94,.75)}.btn.new:hover{background:linear-gradient(#4ade80,#22c55e)}
.btn.go{background:linear-gradient(#fbbf24,#f59e0b);color:#2a1a00;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #b45309,0 8px 22px -8px rgba(245,158,11,.7)}.btn.go:hover{background:linear-gradient(#fcd34d,#f59e0b)}
.proj span{font-weight:700;background:linear-gradient(90deg,#fff,var(--mint),#38bdf8,#fff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:tflow 7s linear infinite}
.cnt{display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:999px;background:#15151d;box-shadow:inset 0 0 0 1px var(--line);transition:color .2s,transform .2s,box-shadow .2s}
.cnt i{width:6px;height:6px;border-radius:50%;background:var(--green);animation:pulse 1.6s infinite}
.proj:hover .cnt{color:var(--text);transform:scale(1.07);box-shadow:inset 0 0 0 1px rgba(110,231,183,.4)}
.hd{position:relative;gap:12px;background:linear-gradient(90deg,rgba(255,255,255,.035),transparent 45%)}
.hd::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,var(--green),#38bdf8,#a78bfa,transparent);background-size:200% 100%;animation:tflow 5s linear infinite;opacity:.75}
.hd .av{filter:drop-shadow(0 0 12px rgba(110,231,183,.45))}
.hd{flex-wrap:wrap;row-gap:8px}.ht{min-width:0;flex:1 1 280px}
.ttl{display:flex;gap:6px;align-items:baseline;font-size:14px;min-width:0}
.ttl b{font-weight:700;background:linear-gradient(90deg,#fff,var(--mint),#38bdf8,#fff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:tflow 7s linear infinite}
.ttl i{color:var(--muted);font-style:normal}.ttl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:color .2s}.ttl:hover span{color:var(--mint)}
.ttl .rnmhit{cursor:text}
.ttl .rnm{font:700 14px var(--body);color:var(--text);background:#1d1d27;border:0;border-radius:8px;padding:3px 9px;width:min(320px,60vw);box-shadow:inset 0 0 0 1px var(--mint)}
.ttl .rnm:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--mint),0 0 0 3px rgba(110,231,160,.18)}
.mchips{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
.mc{display:inline-flex;align-items:center;gap:6px;font:11px var(--mono);color:var(--muted);padding:3px 10px;border-radius:999px;background:#15151d;box-shadow:inset 0 0 0 1px var(--line);cursor:pointer;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:background .2s,color .2s,transform .2s,box-shadow .2s}
.mc:hover{background:#23232e;color:var(--text);transform:translateY(-2px);box-shadow:inset 0 0 0 1px rgba(110,231,183,.38),0 6px 14px -8px rgba(110,231,183,.6)}.mc .ic{width:11px;height:11px}.mc:hover .ic{transform:scale(1.3)}
.hb{gap:7px}
.hb span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font:600 11px var(--body);padding:6px 12px;border-radius:999px;background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;color:var(--muted);cursor:pointer;position:relative;overflow:hidden;transition:transform .15s,box-shadow .15s,color .2s,background .3s}
.hb span::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.3) 50%,transparent 70%);transform:translateX(-120%);transition:transform .6s;pointer-events:none}
.hb span:hover{color:var(--text);transform:translateY(-2px);background:linear-gradient(#232330,#17171f)}.hb span:hover::after{transform:translateX(120%)}
.hb span:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 0 0 #0b0b10}
.hb span:hover .ic{transform:scale(1.25) rotate(-8deg)}
.hb span.on{color:#04120a;background:linear-gradient(var(--mint),var(--green));box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #15803d,0 8px 22px -8px rgba(34,197,94,.75)}
.hb span[data-act="mute"].on{background:linear-gradient(#fbbf24,#f59e0b);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #b45309,0 8px 22px -8px rgba(245,158,11,.7)}
.bar:hover i{filter:brightness(1.35)}
.msg time{transition:color .2s}.msg:hover time{color:var(--text)}
.rl,.ag,.md{transition:transform .2s,filter .2s}.rl:hover,.ag:hover,.md:hover{transform:translateY(-1px);filter:brightness(1.35)}
.clip{position:relative;width:28px;border-radius:50%;justify-content:center;background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 2px 0 #0b0b10;color:var(--muted);cursor:pointer;transition:transform .15s,color .2s,box-shadow .15s}
.clip .ic{width:15px;height:15px}.clip:hover{color:var(--mint);transform:translateY(-2px)}.clip:hover .ic{animation:wig .6s ease}
@keyframes wig{25%{transform:rotate(-18deg)}50%{transform:rotate(14deg)}75%{transform:rotate(-8deg)}}
.clip:active{transform:translateY(1px)}
.clip.has{color:#04120a;background:linear-gradient(var(--mint),var(--green))}
.clip b{position:absolute;top:-5px;right:-5px;min-width:15px;height:15px;padding:0 3px;border-radius:999px;background:var(--amber);color:#2a1a00;font:700 9px var(--mono);display:flex;align-items:center;justify-content:center;animation:pop 1.2s ease-in-out infinite}.clip b[hidden]{display:none}
.natt{display:flex;align-items:center;gap:8px;margin:8px 0 2px}.natt .clip{height:28px;flex:none;display:inline-flex;align-items:center}.natt .atray{padding:0} .atray{display:flex;flex-wrap:wrap;gap:6px;padding:4px 12px 0}.atray:empty{display:none}
.att{position:relative;display:inline-flex;align-items:center;gap:7px;max-width:230px;padding:4px 8px 4px 4px;border-radius:12px;background:#15151d;box-shadow:inset 0 0 0 1px var(--line);font:11px var(--mono);color:var(--text);overflow:hidden;animation:pop2 .35s cubic-bezier(.3,1.6,.5,1) both;transition:transform .2s,box-shadow .2s}
@keyframes pop2{from{opacity:0;transform:scale(.6) translateY(6px)}}
.att:hover{transform:translateY(-2px);box-shadow:inset 0 0 0 1px rgba(110,231,183,.4),0 8px 18px -10px rgba(110,231,183,.6)}
.att .th{width:26px;height:26px;border-radius:8px;background:#23232e center/cover no-repeat;display:flex;align-items:center;justify-content:center;color:var(--mint);flex:none}.att .th .ic{width:14px;height:14px}
.att .nm2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.att small{color:var(--muted);font-size:10px}
.att .x{width:16px;height:16px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--muted);cursor:pointer;flex:none;transition:background .2s,color .2s,transform .2s}.att .x:hover{background:#f43f5e;color:#fff;transform:rotate(90deg)}
.att .pg{position:absolute;left:0;bottom:0;height:2px;background:linear-gradient(90deg,var(--green),#38bdf8);width:var(--w,0%);transition:width .2s}
.att.err{box-shadow:inset 0 0 0 1px #f43f5e}
#drop{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(6,6,10,.7);backdrop-filter:blur(4px);animation:fade .2s ease both}#drop[hidden]{display:none}
.dz{display:flex;flex-direction:column;align-items:center;gap:8px;padding:36px 52px;border-radius:var(--r-app);border:2px dashed var(--mint);background:rgba(34,197,94,.08);color:var(--text);font-weight:600;animation:dzp 1.4s ease-in-out infinite}
.dz svg{width:46px;height:46px;color:var(--mint);animation:dzb 1s ease-in-out infinite}.dz small{color:var(--muted);font-weight:400}
@keyframes dzp{50%{box-shadow:0 0 50px -6px rgba(110,231,183,.55);transform:scale(1.02)}}@keyframes dzb{50%{transform:translateY(-8px) rotate(-10deg)}}
.cmenu.gp{max-height:none;overflow:visible;gap:5px;transform:scale(var(--fit,1));transform-origin:top left}
.gp .gc{padding:5px}.gp .leds{height:52px}.gp .dial{width:60%;margin:0 auto}.gp .tl{padding:6px 2px}.gp .cb{padding:5px 0}.gp .swr{padding:5px 9px}.gp .gh{padding:4px 8px}
.rich{margin-top:2px;color:#c9c9d3;overflow-wrap:anywhere;line-height:1.55}
.rich>*:first-child{margin-top:0}.rich>*:last-child{margin-bottom:0}
.rich p{display:block;-webkit-line-clamp:unset;white-space:normal;margin:0 0 7px;overflow:visible;color:inherit}
.rich strong{color:var(--text);font-weight:700}.rich em{color:#d8d8e4}
.rich code{font:12px var(--mono);background:#1a1a24;padding:1px 6px;border-radius:6px;color:#9ee8c0;transition:background .2s}.rich code:hover{background:#23232f}
.rich pre{position:relative;font-family:var(--mono);margin:6px 0 8px;padding:10px 12px;border-radius:12px;background:#0f0f15;box-shadow:inset 0 0 0 1px var(--line);overflow:auto}.rich pre code{display:block;background:none;padding:0;color:#d8e4dd;white-space:pre}
.rich .cpb{position:absolute;top:6px;right:6px;font:600 9px var(--mono);padding:2px 8px;border-radius:999px;background:#23232e;color:var(--muted);cursor:pointer;opacity:0;transform:translateY(-3px);transition:opacity .2s,transform .2s,background .2s,color .2s}.rich pre:hover .cpb{opacity:1;transform:none}.rich .cpb:hover{background:var(--green);color:#04120a}
.rich ul,.rich ol{margin:2px 0 8px;padding-left:22px}.rich li{margin:2px 0;transition:color .2s}.rich li:hover{color:var(--text)}.rich li::marker{color:var(--mint)}
.rich a{color:var(--mint);text-decoration:none;border-bottom:1px solid rgba(110,231,160,.35);transition:color .2s,border-color .2s}.rich a:hover{color:#fff;border-color:var(--mint)}
.rich blockquote{margin:4px 0 8px;padding:4px 12px;border-left:3px solid var(--green);color:var(--muted);background:rgba(34,197,94,.05);border-radius:0 10px 10px 0}
.rich table{border-collapse:separate;border-spacing:0;margin:6px 0 10px;font-size:12px;max-width:100%;display:block;overflow:auto}.rich th,.rich td{padding:5px 10px;border-bottom:1px solid var(--line);text-align:left}.rich th{color:var(--text);background:#16161e}.rich tr:hover td{background:rgba(255,255,255,.03)}
.rich .mh1,.rich .mh2,.rich .mh3,.rich .mh4{font-weight:700;color:var(--text);margin:8px 0 4px}.rich .mh1{font-size:15px}.rich .mh2{font-size:14px}.rich .mh3,.rich .mh4{font-size:13px}
.chev{margin-left:auto;width:18px;height:18px;border-radius:6px;cursor:pointer;position:relative;background:rgba(255,255,255,.04);transition:background .2s,transform .25s}.chev::before{content:"";position:absolute;left:5px;top:4px;width:5px;height:5px;border-right:1.6px solid var(--muted);border-bottom:1.6px solid var(--muted);transform:rotate(45deg);transition:border-color .2s}.chev:hover{background:rgba(110,231,160,.18)}.chev:hover::before{border-color:var(--mint)}
.msg.col .chev{transform:rotate(-90deg)}.msg.col .rich{max-height:1.55em;overflow:hidden;opacity:.7;-webkit-mask-image:linear-gradient(#000 40%,transparent)}.msg.col .tools,.msg.col .opts{display:none}
.msg.col .rich-prev .rp-more,.msg.col .rich-prev .rich:last-child{display:none}
.msg .rich.long{position:relative}.msg .rich.full{display:none}.rp-more{margin:3px 0;padding:5px 0;text-align:center;font:600 10px var(--mono);color:var(--mint);cursor:pointer;border-top:1px dashed var(--line);border-bottom:1px dashed var(--line);transition:color .15s}.rp-more:hover{color:var(--text)}
.msg.open .rich.full{display:block;margin-top:2px}.msg.open .rich-prev{display:none}
.dz2{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.tl2{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:6px;padding:6px 4px;border-radius:var(--ri);background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;font:600 10px var(--mono);cursor:pointer;color:var(--muted);transition:transform .15s,box-shadow .15s,color .2s,background .3s}
.tl2 .ic{width:13px;height:13px}.tl2:hover{transform:translateY(-2px);color:var(--text)}.tl2:hover .ic{transform:scale(1.25) rotate(-8deg)}.tl2:active{transform:translateY(2px)}
.tl2.amb:hover{color:#fbbf24}.tl2.red:hover{color:#fb7185}.tl2.off{opacity:.5}
.tl2.red.arm{background:linear-gradient(#f43f5e,#be123c);color:#fff;animation:armp .6s ease-in-out infinite alternate}
@keyframes armp{to{box-shadow:0 0 18px 0 rgba(244,63,94,.7),inset 0 0 0 1px var(--line),0 3px 0 #881337}}
.tl2.red.arm::after{content:"";position:absolute;left:0;bottom:0;height:3px;background:#fff;animation:armbar 3s linear forwards}@keyframes armbar{from{width:100%}to{width:0}}
.tl2.nope{animation:nope .4s}@keyframes nope{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.cmenu.gp{width:min(288px,94vw);gap:4px}
.gp .gg2{gap:4px}.gp .gc{padding:3px 4px 4px}.gp .gg2 .gsv{width:78%;margin:0 auto}.gp .dial{width:46%}
.gp .leds{height:40px;gap:4px;padding-top:4px}.gp .led{width:11px}
.gp .gcap{font-size:8px;margin-top:1px}.gp .gcap b{font-size:10px}.gp .ml{font-size:8px;padding:3px 0}.gp .elab{font-size:7px}.gp .autob{font-size:7px;margin-top:2px}
.gp .swr{padding:3px 8px;font-size:11px}.gp .tl{padding:4px 2px;font-size:8px}.gp .tl svg{width:15px;height:15px}.gp .cb{padding:4px 0;font-size:9px}
.gp .gh{padding:3px 6px}.gp .gh b{font-size:12px}.gp .rc{font-size:10px;padding:2px 7px 2px 3px}.gp .gt2{gap:4px;padding:1px 1px 3px}
.feed{gap:10px;padding:var(--p2) 12px}
.msg{padding:0;background:none;display:flex;cursor:pointer}.msg:hover{background:none}
.msg.from-me{justify-content:flex-end}.msg.from-ag{justify-content:flex-start}
.bub{max-width:71%;min-width:0;padding:8px 12px 9px;border-radius:16px;position:relative;transition:transform .2s,box-shadow .2s,filter .2s}
.msg.from-me .bub{background:linear-gradient(#18261f,#131d18);border-top-right-radius:5px;box-shadow:inset 0 0 0 1px rgba(110,231,160,.12)}
.msg.from-ag .bub{background:linear-gradient(#1c1c22,#17171b);border-top-left-radius:5px;box-shadow:inset 0 0 0 1px var(--line)}
.bub:hover{transform:translateY(-1px);filter:brightness(1.1)}
.msg.from-me .bub:hover{box-shadow:inset 0 0 0 1px rgba(110,231,160,.38),0 10px 24px -14px rgba(110,231,160,.7)}.msg.from-ag .bub:hover{box-shadow:inset 0 0 0 1px rgba(255,255,255,.16),0 10px 24px -14px rgba(0,0,0,.6)}
.who{display:flex;gap:8px;align-items:baseline;margin-bottom:3px;font:600 10px var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.msg.from-ag .who{justify-content:flex-end}.who b{font-weight:600;color:var(--text);opacity:.85}.who time{font-weight:400;opacity:.7;min-width:0;padding:0}
.rich{font-size:14px}.rich code{font-size:13px}
.typing{justify-content:flex-end;padding:2px 14px 6px 0}
.cmenu.gp{width:min(252px,94vw);gap:3px}
.gp .gg2 .gsv{width:66%}.gp .dial{width:38%}.gp .leds{height:30px;gap:3px;padding-top:2px}.gp .led{width:9px;border-radius:3px}
.gp .gc{padding:2px 3px 3px}.gp .gcap{font-size:7px}.gp .gcap b{font-size:9px}.gp .ml{font-size:7px;padding:2px 0}.gp .elab{display:none}.gp .autob{font-size:7px;margin-top:1px;padding:1px 6px}
.gp .swr{padding:2px 7px;font-size:10px}.gp .swt{width:32px;height:18px}.gp .swt b{width:14px;height:14px}.gp .swt.on b{transform:translateX(14px)}
.gp .tl{padding:3px 2px;font-size:7px;gap:1px}.gp .tl svg{width:13px;height:13px}.gp .cb{padding:3px 0;font-size:8px}
.gp .gh{padding:2px 5px}.gp .gh b{font-size:11px;max-width:170px}.gp .tl2{padding:4px 3px;font-size:9px}
.gp .gt2{gap:3px}.gp .rc{padding:2px 4px 2px 3px;font-size:9px}.gp .rc .rn{display:none}.gp .rc.on .rn{display:inline}
.it{position:relative;cursor:grab}.it:active{cursor:grabbing}
.it.dragging{opacity:.35;transform:scale(.97)}
.it.drop-before::before,.it.drop-after::after{content:"";position:absolute;left:8px;right:8px;height:3px;border-radius:3px;background:linear-gradient(90deg,var(--green),#38bdf8);box-shadow:0 0 12px var(--green);animation:dropp .5s ease-in-out infinite alternate;pointer-events:none}
.it.drop-before::before{top:-3px}.it.drop-after::after{bottom:-3px}
@keyframes dropp{to{opacity:.5}}
.grp.drop-into{color:var(--text);background:rgba(34,197,94,.12);border-radius:var(--r-row);animation:dropg .6s ease-in-out infinite alternate}
@keyframes dropg{from{box-shadow:0 0 10px -4px var(--green)}to{box-shadow:0 0 26px 0 var(--green)}}
body.dnd .grp[data-grp="Pinned"],body.dnd .grp[data-grp="Closed"]{outline:1px dashed rgba(110,231,160,.5);outline-offset:2px;border-radius:var(--r-row)}
.grp.phold{padding:8px 10px;border:1px dashed var(--line);border-radius:var(--r-row);font:11px var(--mono);color:var(--muted);transition:border-color .2s,color .2s,background .2s}.grp.phold:hover{border-color:rgba(110,231,160,.5);color:var(--text);background:rgba(34,197,94,.06)}
.it.moved{animation:moved .9s ease-out}
@keyframes moved{0%{box-shadow:0 0 0 0 rgba(110,231,160,.85),inset 2px 0 0 var(--green)}100%{box-shadow:0 0 0 16px rgba(110,231,160,0),inset 2px 0 0 var(--green)}}
.feed{gap:6px;padding:var(--p2) 10px}
.bub{max-width:80%;padding:6px 11px 7px;border-radius:14px}
.who{margin-bottom:1px;font-size:9px}
.rich{line-height:1.42}.rich p{margin:0 0 4px}
.rich ul,.rich ol{margin:1px 0 4px;padding-left:20px}.rich li{margin:0}
.rich pre{margin:4px 0 5px;padding:8px 10px}.rich blockquote{margin:2px 0 5px;padding:2px 10px}.rich table{margin:4px 0 6px}
.rich .mh1,.rich .mh2,.rich .mh3,.rich .mh4{margin:5px 0 2px}
.tools{gap:0;margin-top:4px}
.tool{font-size:9px;line-height:1.5;padding:1px 5px}.tool b{margin-left:1px;font-weight:700;opacity:.65}
.typing{padding:0 14px 4px 0}
.md[data-mpick]{cursor:pointer}.md[data-mpick]:hover{filter:brightness(1.45);transform:translateY(-1px)}
.md.nx{background:transparent!important;box-shadow:inset 0 0 0 1px currentColor;animation:glowp 2.2s ease-in-out infinite;--c:currentColor}
.cmenu.mpop{width:216px;padding:8px;border-radius:14px;background:linear-gradient(160deg,#1d1d28,#11111a);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 22px 60px rgba(0,0,0,.7);animation:gpop .3s cubic-bezier(.2,1.25,.4,1) both}
.mpop .mnote{margin-top:6px;font-size:10px;line-height:1.35;color:var(--muted)}
.prpop{position:fixed;z-index:65;width:min(340px,92vw);padding:6px;border-radius:16px;background:linear-gradient(160deg,#1d1d28,#11111a);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 22px 60px rgba(0,0,0,.7);animation:gpop .25s cubic-bezier(.2,1.25,.4,1) both}
.prh{display:flex;align-items:center;gap:8px;padding:6px 8px;font-weight:600;font-size:12px}.prh em{margin-left:auto;font:10px var(--mono);color:var(--muted);font-style:normal;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prb{display:flex;flex-direction:column;gap:3px;max-height:260px;overflow:auto}
.prr{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"i t s" "i m s";gap:0 8px;align-items:center;padding:6px 8px;border-radius:11px;background:#15151d;color:var(--text);text-decoration:none;transition:transform .15s,background .2s;animation:in .3s ease both;animation-delay:calc(var(--i)*50ms)}
.prr:hover{background:#23232e;transform:translateX(3px)}
.prr .ic{grid-area:i;width:15px;height:15px}.prr.open .ic{color:#4ade80}.prr.merged .ic{color:#a78bfa}.prr.closed .ic{color:#f87171}
.prt{grid-area:t;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.prt b{color:var(--mint)}
.prr small{grid-area:m;color:var(--muted);font:10px var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prs{grid-area:s;font:600 9px var(--mono);font-style:normal;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.06)}
.prr.open .prs{color:#4ade80;background:rgba(74,222,128,.12)}.prr.merged .prs{color:#c4b5fd;background:rgba(167,139,250,.14)}.prr.closed .prs{color:#fca5a5;background:rgba(248,113,113,.12)}
.lnr{display:grid;grid-template-columns:22px 1fr;grid-template-areas:'f t' 'f m';gap:1px 8px;align-items:center;padding:7px 9px;border-radius:11px;color:var(--text);text-decoration:none}.lnr:hover,.lnr.on{background:rgba(255,255,255,.06)}.lnr img,.lnr .lnf{grid-area:f;width:18px;height:18px;border-radius:5px;background:rgba(255,255,255,.08);display:grid;place-items:center;font:600 10px var(--mono);color:var(--muted)}.lnr b{grid-area:t;font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lnr small{grid-area:m;font:10px var(--mono);color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lnpv{position:fixed;z-index:66;width:min(300px,90vw);border-radius:14px;overflow:hidden;background:#15151d;box-shadow:inset 0 0 0 1px var(--line),0 18px 50px rgba(0,0,0,.7);pointer-events:none;animation:gpop .2s cubic-bezier(.2,1.25,.4,1) both}.lnpv .lim{aspect-ratio:1.91/1;background:#0d0d14 center/cover no-repeat}.lnpv .lbd{padding:9px 11px 11px}.lnpv em{display:block;font:10px var(--mono);color:var(--muted);font-style:normal}.lnpv b{display:block;margin:3px 0;font-size:13px;line-height:1.3}.lnpv p{margin:0;font-size:11px;line-height:1.4;color:var(--muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.prsk{height:34px;border-radius:11px;background:linear-gradient(90deg,#15151d,#23232e,#15151d);background-size:200% 100%;animation:tflow 1.2s linear infinite}
.pre{padding:10px;color:var(--muted);font-size:12px}
.prn{margin-left:4px;font:600 9px var(--mono);padding:0 5px;border-radius:999px;background:var(--mint);color:#04120a}
.main{position:relative}
.newpill{position:absolute;left:50%;bottom:78px;transform:translate(-50%,10px);opacity:0;pointer-events:none;padding:6px 14px;border-radius:999px;background:linear-gradient(#34d27a,#22c55e);color:#04120a;font:600 11px var(--body);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #15803d,0 10px 24px -8px rgba(34,197,94,.7);cursor:pointer;transition:opacity .25s,transform .25s;z-index:5}
.newpill.on{opacity:1;transform:translate(-50%,0);pointer-events:auto;animation:nbob 1.6s ease-in-out infinite}
@keyframes nbob{50%{transform:translate(-50%,-3px)}}
.opts{margin-top:6px;padding:8px;border-radius:12px;background:rgba(0,0,0,.28);box-shadow:inset 0 0 0 1px var(--line);animation:in .35s ease both}
.orec{color:var(--muted);font-size:13px;line-height:1.4;margin-bottom:6px}.orec p{margin:0}
.oask{font-weight:600;font-size:13px;margin-bottom:6px;color:var(--text)}
.obtns{display:flex;flex-wrap:wrap;gap:6px}
.obtn{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;background:linear-gradient(#232330,#17171f);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 3px 0 #0b0b10;color:var(--text);font:600 12px var(--body);cursor:pointer;position:relative;overflow:hidden;transition:transform .15s,box-shadow .15s,filter .2s,opacity .3s}
.obtn::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.3) 50%,transparent 70%);transform:translateX(-120%);transition:transform .6s;pointer-events:none}
.obtn:hover{transform:translateY(-2px);filter:brightness(1.18)}.obtn:hover::after{transform:translateX(120%)}.obtn:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 0 0 1px var(--line),0 0 0 #0b0b10}
.obtn.first{background:linear-gradient(#34d27a,#22c55e);color:#04120a;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #15803d,0 8px 22px -8px rgba(34,197,94,.75)}
.obtn kbd{font:600 9px var(--mono);padding:1px 5px;border-radius:6px;background:rgba(0,0,0,.22);color:inherit;opacity:.8}
.obtn.done{opacity:.4;pointer-events:none}.obtn.picked{opacity:1;animation:pickd .5s ease}
@keyframes pickd{40%{transform:scale(1.08)}}
.empty{color:var(--muted);text-align:center;margin:auto;padding:40px}
@media (max-width:720px){.app{grid-template-columns:1fr}.side{max-height:40vh}}
@media (max-width:520px){.side{max-height:24vh}.meter{display:none}#hd .hb,#hd .mc{display:none}.chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.chips>*{flex:none}}

/* Chat text reads like the Claude app: system font, larger, airy. */
.msg .rich{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;font-size:13px;line-height:1.4;color:#d4d4d9;letter-spacing:0}.msg .rich p{margin:0 0 6px}.msg .rich ul,.msg .rich ol{margin:2px 0 6px;padding-left:24px}.msg .rich li{margin:2px 0}.msg .rich li::marker{color:#d4d4d9}.msg .rich strong,.msg .rich b{font-weight:600;color:#e1e1e4}.msg .rich :not(pre)>code{font-size:.9em;padding:1px 6px}.msg .rich .mh1,.msg .rich .mh2,.msg .rich .mh3,.msg .rich .mh4{font-size:14px;font-weight:500;margin:10px 0 4px}

.prc.lnc{color:#93c5fd;background:rgba(96,165,250,.14)}.prc.lnc svg{width:10px;height:10px}
.prc{display:inline-flex;align-items:center;gap:4px;font:600 10px var(--mono);border-radius:var(--r-chip);padding:2px 6px;cursor:pointer;color:#6ee7a0;background:rgba(34,197,94,.14)}.prc svg{width:10px;height:10px}.prc.qch{cursor:default;color:#fbbf24;background:rgba(251,191,36,.14)}.prc em{font-style:normal;opacity:.7}.prc.draft{color:#a1a1aa;background:rgba(161,161,170,.14)}.prc.merged{color:#c4b5fd;background:rgba(167,139,250,.16)}.prc.closed{color:#fca5a5;background:rgba(248,113,113,.14)}
.ck{width:6px;height:6px;border-radius:50%;display:inline-block;margin-left:2px}.ck.pass{background:#22c55e}.ck.fail{background:#ef4444}.ck.pending{background:#f59e0b;animation:thp2 1.4s ease-in-out infinite}@keyframes thp2{50%{opacity:.35}}

/* Model picker: readable, centred, each model in its own colour. */
.mpop{width:272px;padding:10px 10px 12px}
.mpop .mls{gap:6px;margin-top:6px}
.mpop .ml{flex:1;font:600 10.5px var(--mono);letter-spacing:.05em;padding:8px 0;text-align:center;border-radius:10px;color:var(--c);background:color-mix(in srgb,var(--c) 9%,#14141c);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 18%,transparent);animation:none}
.mpop .ml:hover{background:color-mix(in srgb,var(--c) 18%,#14141c);transform:translateY(-2px)}
.mpop .ml.on{color:#06060a;background:var(--c);box-shadow:0 0 0 1px var(--c),0 6px 18px -6px var(--c)}
.mpop .mnote{margin-top:9px;font-size:11px;line-height:1.45}
/* Effort bars keep their colours: faint when off, lit when on. AUTO only shows as a reset once a level is set. */
.gp .led{background:color-mix(in srgb,var(--c) 24%,#1f1f29)}
.gp.live .led.on{background:var(--c);box-shadow:0 0 10px -2px var(--c)}
.gp .autob{display:none}
.gp .gc:has(.led.on) .autob{display:inline-block}

.gby{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:10px 10px 0;font:600 10px var(--mono)}.gby span{color:var(--muted);margin-right:2px;text-transform:uppercase;letter-spacing:.06em;font-size:9px}
.gby b{padding:4px 9px;border-radius:999px;color:var(--muted);background:rgba(255,255,255,.04);cursor:pointer;font-weight:600;transition:color .2s,background .2s,transform .15s}.gby b:hover{color:var(--text);background:rgba(255,255,255,.08)}.gby b:active{transform:scale(.94)}
.gby b.on{color:#04120a;background:var(--mint);box-shadow:0 0 12px -3px var(--mint)}

/* The role sits under the face, like a name tag. */
.avc{display:flex;flex-direction:column;align-items:center;gap:4px;flex:none;width:54px}.avc .rl{font-size:9px;padding:2px 6px;max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Activity chips and popovers */
.mc.act{cursor:pointer;transition:transform .15s,background .2s,box-shadow .2s}.mc.act:hover{transform:translateY(-1px);background:rgba(255,255,255,.08)}
.mc.act.live{color:#d1fae5;box-shadow:inset 0 0 0 1px rgba(110,231,160,.35);animation:actp 2s ease-in-out infinite}
@keyframes actp{50%{box-shadow:inset 0 0 0 1px rgba(110,231,160,.7),0 0 12px -3px rgba(110,231,160,.6)}}
.mc.act.bad{color:#fca5a5;box-shadow:inset 0 0 0 1px rgba(248,113,113,.4)}
.mc.act.mode{color:var(--mc);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--mc) 40%,transparent)}
.ach{display:inline-flex;align-items:center;gap:4px;font:600 10px var(--mono);border-radius:var(--r-chip);padding:2px 6px;color:var(--muted);background:rgba(255,255,255,.05);cursor:pointer}.ach .ic{width:10px;height:10px}.ach.live{color:#a7f3d0;background:rgba(34,197,94,.12)}
.ring .rf{stroke-dashoffset:var(--off);transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)}.live .ring{animation:spin 3s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.apop{width:300px;animation:gpop .25s cubic-bezier(.2,1.25,.4,1) both}
.apop .pbar{height:4px;border-radius:4px;background:rgba(255,255,255,.08);margin:2px 10px 8px;overflow:hidden}.apop .pbar i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#6ee7a0);border-radius:4px;animation:grow .8s cubic-bezier(.2,.8,.2,1) both}@keyframes grow{from{width:0}}
.plist{list-style:none;margin:0;padding:0 10px 10px;display:flex;flex-direction:column;gap:5px}.plist li{display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:1.35;color:var(--muted);animation:lin .35s both;animation-delay:calc(var(--i)*45ms)}
@keyframes lin{from{opacity:0;transform:translateX(-6px)}}
.plist li b{flex:none;width:12px;height:12px;margin-top:1px;border-radius:50%;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.25)}
.plist li.completed{color:rgba(236,236,241,.45);text-decoration:line-through}.plist li.completed b{background:#22c55e;box-shadow:none}
.plist li.in_progress{color:var(--text);font-weight:600}.plist li.in_progress b{box-shadow:inset 0 0 0 1.5px #6ee7a0;animation:ldot 1.2s ease-in-out infinite}@keyframes ldot{50%{box-shadow:inset 0 0 0 1.5px #6ee7a0,0 0 0 4px rgba(110,231,160,.18)}}
.alist{display:flex;flex-direction:column;gap:2px;padding:0 6px 8px}.ai{display:flex;gap:8px;align-items:center;padding:5px 6px;border-radius:8px;font-size:12px;animation:lin .35s both;animation-delay:calc(var(--i)*45ms)}.ai:hover{background:rgba(255,255,255,.05)}
.ai i{flex:none;width:7px;height:7px;border-radius:50%;background:#52525b}.ai.run i{background:#6ee7a0;animation:ldot 1.2s infinite}.ai span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.ai small{display:block;color:var(--muted);font-size:10.5px}.ai em{font:600 9.5px var(--mono);font-style:normal;color:var(--muted)}.ai.run em{color:#6ee7a0}
.hstat{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 10px 8px}.hstat div{border-radius:10px;background:rgba(255,255,255,.04);padding:8px;text-align:center;font-size:11px;color:var(--muted)}.hstat b{display:block;font:700 18px var(--mono);color:var(--text)}.hstat .bad b{color:#f87171}
.pnote{margin:0 10px 8px;font-size:11.5px;color:var(--muted)}
.mlist{display:flex;flex-direction:column;gap:3px;padding:0 6px 8px}.mopt{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;font-size:12px;cursor:pointer;transition:background .15s}.mopt:hover{background:rgba(255,255,255,.06)}.mopt i{width:8px;height:8px;border-radius:50%;background:var(--mc)}.mopt.on{background:color-mix(in srgb,var(--mc) 16%,transparent);color:var(--text);font-weight:600}

/* Keyboard focus is always visible. */
:focus-visible{outline:2px solid #6ee7a0;outline-offset:2px;border-radius:8px}
.it:focus-visible{outline-offset:-2px}
.keys{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(4,4,8,.6);backdrop-filter:blur(6px);animation:fadein .2s both}@keyframes fadein{from{opacity:0}}
.kbox{width:min(420px,92vw);padding:18px 18px 14px;border-radius:18px;background:linear-gradient(160deg,#1d1d28,#11111a);box-shadow:inset 0 0 0 1px var(--line),0 30px 80px rgba(0,0,0,.7);animation:gpop .3s cubic-bezier(.2,1.25,.4,1) both}
.kbox h3{margin:0 0 10px;font-size:15px}.kbox div{display:flex;align-items:center;gap:12px;padding:5px 0;font-size:13px;color:var(--muted)}.kbox kbd{min-width:92px;font:600 11px var(--mono);color:var(--text);background:rgba(255,255,255,.07);border-radius:6px;padding:3px 7px;text-align:center}.kbox p{margin:10px 0 0;font-size:11.5px;color:var(--muted)}
#tip{position:fixed;z-index:9999;max-width:240px;padding:6px 9px;border-radius:8px;background:#0b0b10;color:var(--text);font:500 11px/1.35 var(--sans,system-ui);box-shadow:inset 0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.6);pointer-events:none;opacity:0;transform:translateY(3px);transition:opacity .12s,transform .12s}#tip.on{opacity:1;transform:none}#tip b{font-family:var(--mono);color:#6ee7a0}
.gp .gpct{display:block;font:700 9px var(--mono);color:var(--muted);margin-top:1px}.gp .gpct.hot{color:#fb923c}.gp .gpct.over{color:#f43f5e}
.gp .mdot{cursor:pointer;transition:r .15s}.gp .mdot:hover{r:7}.gp .led{cursor:pointer}.gp .led:hover{filter:brightness(1.35)}
.dsw{display:flex;gap:2px;margin:12px 10px 0;padding:2px;border-radius:999px;background:rgba(255,255,255,.04);font:600 10px var(--body)}.dsw b{flex:1;text-align:center;padding:3px 0;border-radius:999px;color:var(--muted);cursor:pointer}.dsw b.on{background:#2a2a36;color:var(--text)}

/* Cursors say what a click will do: text you can select shows the text cursor, things that act show a hand,
   copy chips show copy, rows you can drag show grab, and buttons that are busy show not-allowed. */
.msg,.bub{cursor:default}
.msg .rich,.msg .rich *,.msg p,.orec,.oask,.qt{cursor:text}
.msg .rich a,.msg .rich a *,.cpb,.chev,.rp-more{cursor:pointer}
[role="button"],[data-act],[data-opt],[data-pick],[data-gby],[data-qnow],[data-qdrop],[data-col],[data-pop],[data-prs],[data-links],[data-mpick],[data-face],[data-setmode],[data-effort],[data-skill],.obtn,.tool,.btn,.send,.qnow,.qx,.mopt,.ml,.gby b,.grp{cursor:pointer}
[data-ctext]{cursor:copy}
.it[draggable="true"]{cursor:pointer}.it[draggable="true"]:active,body.dnd,body.dnd *{cursor:grabbing}
button:disabled,.obtn.done,.gc.off,.gc.off *{cursor:not-allowed}
.who,.who *,.msg time,.gcap,.prh,.pnote,.hstat{cursor:default}
.who .chev,.who [data-col]{cursor:pointer}
textarea,input[type="text"],input:not([type]),.rnm{cursor:text}

/* Batch 2: working timer, needs-you, context, changes, palette, UMUX-Lite */
.spin{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid rgba(110,231,160,.25);border-top-color:#6ee7a0;animation:spin .8s linear infinite;flex:none}
.mc.act.work{color:#d1fae5;gap:6px}.mc.act.work b{font-weight:600}.mc.act.work [data-since]{font-variant-numeric:tabular-nums;opacity:.8}
.vin{animation:vin .35s cubic-bezier(.2,.8,.2,1)}@keyframes vin{from{opacity:0;transform:translateY(4px)}}
.need i,.ach.need i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#fbbf24;box-shadow:0 0 0 0 rgba(251,191,36,.6);animation:needp 1.4s ease-out infinite}@keyframes needp{70%{box-shadow:0 0 0 7px rgba(251,191,36,0)}100%{box-shadow:0 0 0 0 rgba(251,191,36,0)}}
.mc.act.need{color:#fde68a;box-shadow:inset 0 0 0 1px rgba(251,191,36,.45);gap:6px}.ach.need{color:#fde68a;background:rgba(251,191,36,.12);gap:5px}
.dadd{color:#4ade80;font-weight:700;margin-right:3px}.ddel{color:#f87171;font-weight:700;margin-right:5px}
.ai.fch{cursor:copy;position:relative}.ai.fch em{white-space:nowrap}.dbar{position:absolute;left:6px;right:6px;bottom:1px;height:2px;border-radius:2px;background:linear-gradient(90deg,#4ade80 calc(var(--a)/(var(--a) + var(--d) + .001)*100%),#f87171 0);opacity:.35}
.pal{width:min(520px,94vw);padding:10px}.pal input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:0;background:#0d0d14;color:var(--text);font:500 14px var(--body);box-shadow:inset 0 0 0 1px var(--line);outline:none}.pal input:focus{box-shadow:inset 0 0 0 1.5px #6ee7a0}
.pal-l{display:flex;flex-direction:column;gap:2px;margin-top:8px;max-height:52vh;overflow:auto}.pi{display:flex;align-items:center;gap:10px;padding:7px 9px;border-radius:10px;cursor:pointer;font-size:13px;animation:lin .25s both;animation-delay:calc(var(--i)*25ms)}.pi small{display:block;color:var(--muted);font-size:11px}.pi.on{background:rgba(110,231,160,.12);box-shadow:inset 0 0 0 1px rgba(110,231,160,.3)}.pk{width:22px;height:22px;display:grid;place-items:center;border-radius:7px;background:rgba(255,255,255,.06)}
.umux{display:inline-flex;align-items:center;gap:6px;margin:10px 10px 4px;padding:4px 10px;border-radius:999px;font:600 10.5px var(--mono);color:var(--muted);background:rgba(255,255,255,.04);cursor:pointer;transition:color .2s,background .2s,transform .15s}.umux:hover{color:var(--text);background:rgba(255,255,255,.08);transform:translateY(-1px)}.umux .ic{width:12px;height:12px}
.umux.due{color:#fde68a;background:rgba(251,191,36,.1);animation:glowp 2.6s ease-in-out infinite}
.umpop{width:330px}.uq{margin:4px 12px 6px;font-size:12.5px;color:var(--text)}
.usc{display:flex;gap:5px;padding:0 12px}.uo{flex:1;text-align:center;padding:7px 0;border-radius:9px;font:600 12px var(--mono);color:var(--muted);background:rgba(255,255,255,.05);cursor:pointer;transition:transform .15s,background .2s,color .2s;animation:lin .3s both;animation-delay:calc(var(--i)*30ms)}.uo:hover{transform:translateY(-2px);color:var(--text)}
.uo.fill{background:color-mix(in srgb,#6ee7a0 calc(var(--i)*9%),#1a1a24);color:#04120a}.uo.on{box-shadow:0 0 0 2px #6ee7a0,0 6px 16px -6px #6ee7a0;transform:translateY(-2px)}
.uends{display:flex;justify-content:space-between;padding:3px 12px 8px;font-size:10px;color:var(--muted)}
.ufoot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 12px 12px;font-size:11.5px;color:var(--muted)}.ufoot b{color:var(--text)}
.ures{text-align:center;padding:4px 12px 14px}.ures b{display:block;font:800 40px var(--mono);color:#6ee7a0;text-shadow:0 0 24px rgba(110,231,160,.5)}.ures span{display:block;font-size:12px;color:var(--text)}.ures small{display:block;margin-top:3px;color:var(--muted);font-size:11px}

.actbar{display:flex;flex-wrap:wrap;gap:8px;padding:10px 16px;border-bottom:1px solid var(--line);animation:lin .3s both}.actbar[hidden]{display:none}
.actbar .mc{font-size:11px}
/* Plain panel: a settings list with text buttons in place of the dial, LEDs and tiles. */
.gp.pp{width:min(320px,94vw);gap:0;padding:0;font:13px/1.4 var(--body)}
.pp .ph{display:flex;gap:10px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line)}.pp .ph b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pp .ph small{color:var(--muted);font-size:12px}
.pp .ps{padding:10px 14px;border-bottom:1px solid var(--line)}.pp .ps:last-child{border-bottom:0}
.pp .pl{display:flex;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:6px}.pp .pl span{color:var(--text)}
.pp .pbar{height:6px;border-radius:3px;background:#262630;overflow:hidden}.pp .pbar i{display:block;height:100%;background:var(--green)}.pp .pbar.hot i{background:#f59e0b}.pp .pbar.over i{background:#ef4444}
.pp .pseg{display:flex;flex-wrap:wrap;gap:4px}.pp .pseg b,.pp .pbtn{font-weight:500;font-size:12px;padding:4px 9px;border-radius:6px;background:#1f1f27;color:var(--text);cursor:pointer;box-shadow:inset 0 0 0 1px var(--line)}
.pp .pseg b:hover,.pp .pbtn:hover{background:#2a2a34}.pp .pseg b.on{background:#e5e7eb;color:#111}
.pp .off{opacity:.45;pointer-events:none}
.pp .pck{display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer}.pp .pck .swt{width:14px;height:14px;border-radius:4px;background:#1f1f27;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);animation:none}.pp .pck .swt b{display:none}.pp .pck .swt.on{background:var(--green);box-shadow:none}.pp .pck .swt.on::after{content:"";display:block;width:4px;height:8px;margin:1px 0 0 4.5px;border:solid #04120a;border-width:0 2px 2px 0;transform:rotate(45deg)}
.pp .prow{display:flex;flex-wrap:wrap;gap:6px}
.pp .pfoot{display:flex;justify-content:space-between}.pp .pbtn.dng{color:#f87171}.pp .pbtn.dng.arm{background:#b91c1c;color:#fff}.pp .pbtn.dng.off{opacity:.45}
/* Plain design: a light, GitHub-style developer UI. System font, grey borders, no mascots, glow, gradient or motion.
   Every background is cleared first, then each surface gets one flat colour. */
body.plain{--text:#1f2328;--muted:#59636e;--line:#d1d9e0;--green:#1a7f37;--mint:#1a7f37;--body:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,monospace;color-scheme:light;background:#fff;color:var(--text);padding:0;font-family:var(--body)}
body.plain *,body.plain *::before,body.plain *::after{animation:none!important;transition:none!important;text-shadow:none!important;box-shadow:none!important;filter:none!important}
body.plain :where(*:not(.th,.dot,.badge,.swt,.pbar i)){background:transparent!important}
body.plain *{-webkit-text-fill-color:initial}
body.plain .rich,body.plain .bub,body.plain .nm,body.plain .proj span{color:var(--text)!important}body.plain .it small,body.plain .meter{color:var(--muted)}body.plain .rich strong,body.plain .rich b,body.plain .rich h1,body.plain .rich h2,body.plain .rich h3,body.plain .ttl b,body.plain .ttl span,body.plain .dhd h3,body.plain .lbl{color:var(--text)!important}
body.plain .typing i{animation:ty 1.2s infinite!important;background:#8c959f!important}
body.plain .app{border-radius:0;padding:0;gap:0;background:#fff!important}
body.plain .side{background:#f6f8fa!important;border-right:1px solid var(--line);border-radius:0;padding:8px}
body.plain .main{border-radius:0}
body.plain .proj{font-size:14px}body.plain .cnt{color:var(--muted)}
body.plain .av,body.plain .watch,body.plain .sky,body.plain .eq,body.plain .compose .glow,body.plain .compose .sh,body.plain .compose .line,body.plain .compose .fill{display:none!important}
body.plain .it{min-height:0;padding:8px 10px;border-radius:6px;transform:none!important}
body.plain .it:hover{background:#eaeef2!important}body.plain .it.sel{background:#fff!important;outline:1px solid var(--line)}
body.plain .nm::first-letter{font:inherit;color:inherit}
body.plain .grp,body.plain .gby,body.plain .gby span{font:600 12px var(--body);color:var(--muted);text-transform:none;letter-spacing:0}
body.plain .rl,body.plain .ag,body.plain .md,body.plain .prc,body.plain .ach,body.plain .mc,body.plain .tool,body.plain .rf{color:var(--muted)!important;font:12px var(--body);padding:0 6px 0 0;border:0;letter-spacing:0;text-transform:none}
body.plain .avc .rl{padding:0;font-size:11px}
body.plain .btn,body.plain .hb span,body.plain .gby b,body.plain .dsw b,body.plain .lbtn,body.plain .qnow,body.plain .cpb,body.plain .chev{background:#f6f8fa!important;color:var(--text);border:1px solid var(--line);border-radius:6px;font:500 12px var(--body)}
body.plain .btn:hover,body.plain .hb span:hover,body.plain .gby b:hover,body.plain .dsw b:hover{background:#eaeef2!important}
body.plain .gby b.on,body.plain .dsw b.on,body.plain .hb span.on{background:#ddf4ff!important;border-color:#54aeff;color:#0969da}
body.plain .dsw{background:transparent!important;gap:4px;padding:0}
body.plain .btn.new,body.plain .send{background:#1f883d!important;color:#fff!important;border:1px solid rgba(31,35,40,.15);border-radius:6px}
body.plain .hd{border-bottom:1px solid var(--line);flex-wrap:wrap;row-gap:8px}body.plain .ht{flex:1 1 280px;min-width:0}body.plain .ttl{font-size:15px}body.plain .mchips{gap:4px 12px}body.plain .hb{gap:6px}body.plain .hb span{padding:4px 10px}
body.plain kbd{display:inline-block;border:1px solid var(--line);border-bottom-width:2px;border-radius:4px;padding:0 5px;background:#f6f8fa!important;color:var(--text);font:11px/18px var(--mono)}
body.plain .sk b{color:#0969da;font-family:var(--mono)}body.plain .sk{border:1px solid var(--line);border-radius:6px}body.plain .sk:hover{background:#f6f8fa!important}
body.plain .bar{background:#eaeef2!important;border-radius:3px}body.plain .bar i{background:#1f883d!important}body.plain .bar.hot i{background:#cf222e!important}
body.plain .bub{background:#fff!important;border:1px solid var(--line);border-radius:6px;max-width:80%}
body.plain .from-me .bub{background:#ddf4ff!important;border-color:#b6e3ff}
body.plain .who b{color:var(--text)}body.plain .who time{color:var(--muted)}
body.plain .rich a{color:#0969da}
body.plain .rich code{background:#eff2f5!important;color:var(--text);font:12px var(--mono)}
body.plain .rich pre{background:#f6f8fa!important;border:1px solid var(--line);border-radius:6px}body.plain .rich pre code{background:transparent!important}
body.plain .tool{border:1px solid var(--line);border-radius:12px;padding:0 8px;font:11px var(--mono)}
body.plain .tooldet{background:#f6f8fa!important;border:1px solid var(--line);border-radius:8px;box-shadow:none}
body.plain .ci{background:#fff!important;box-shadow:inset 0 0 0 1px var(--line)}body.plain .ci code{color:var(--text)}
body.plain .compose{background:#fff!important;border:1px solid var(--line);border-radius:6px}
body.plain #msg{color:var(--text);font-family:var(--body)}
body.plain .sent{display:none}
body.plain .newpill{background:#0969da!important;color:#fff;border-radius:6px}
body.plain .toast{background:#1f2328!important;color:#fff;border-radius:6px}
body.plain .badge{background:#0969da!important;color:#fff}
body.plain .dot{box-shadow:none}
body.plain #tip{background:#1f2328!important;color:#fff}body.plain #tip b{color:#fff}
body.plain .cmenu,body.plain .dcard,body.plain .prpop{background:#fff!important;border:1px solid var(--line);border-radius:8px;box-shadow:0 8px 24px rgba(140,149,159,.2)!important;color:var(--text)}
body.plain .f,body.plain textarea,body.plain input{background:#fff!important;border:1px solid var(--line);border-radius:6px;color:var(--text)}
body.plain .pp .ph svg{display:none}
body.plain .kbox{background:#fff!important;border:1px solid var(--line);border-radius:8px;box-shadow:0 8px 24px rgba(140,149,159,.25)!important;color:var(--text)}body.plain .kbox.pal{text-align:left}body.plain .pal-l{align-items:stretch}body.plain .pal-l .pi{width:100%;box-sizing:border-box;transform:none!important;opacity:1!important;text-align:left;border-radius:6px}body.plain .pal-l .pi svg,body.plain .pal-l .pi .ic{display:none}
body.plain .umux,body.plain .umux.due{color:#9a6700;font:500 12px var(--body)}body.plain .pal input:focus{outline:2px solid #0969da;outline-offset:-1px}body.plain .pal-l>*:hover,body.plain .pal-l>.on{background:#ddf4ff!important;color:#0969da}
body.plain .pp .pseg b,body.plain .pp .pbtn{background:#f6f8fa!important;color:var(--text);border:1px solid var(--line);border-radius:6px}
body.plain .pp .pseg b:hover,body.plain .pp .pbtn:hover{background:#eaeef2!important}
body.plain .pp .pseg b.on{background:#ddf4ff!important;border-color:#54aeff;color:#0969da}
body.plain .pp .pbar{background:#eaeef2!important}body.plain .pp .pbar i{background:#1f883d}body.plain .pp .pbar.hot i{background:#bf8700}body.plain .pp .pbar.over i{background:#cf222e}
body.plain .pp .pck .swt{background:#fff;border:1px solid #8c959f}body.plain .pp .pck .swt.on{background:#0969da;border-color:#0969da}body.plain .pp .pck .swt.on::after{border-color:#fff}
body.plain .pp .pbtn.dng{color:#cf222e}body.plain .pp .pbtn.dng.arm{background:#cf222e!important;color:#fff}

.md.nx.board{background:none;box-shadow:inset 0 0 0 1px currentColor;border-style:dashed;opacity:.85}

.clist{display:flex;flex-direction:column;gap:4px;padding:8px;max-height:min(50vh,360px);overflow:auto}
.ci{padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.035);box-shadow:inset 0 0 0 1px var(--line);cursor:copy;transition:background .15s,transform .15s;animation:lin .3s both;animation-delay:calc(var(--i)*35ms)}.ci:hover{background:rgba(110,231,160,.08);transform:translateX(2px)}
.ci small{display:block;color:var(--muted);font:500 11px var(--body);margin-bottom:3px}.ci code{display:block;font:11.5px/1.45 var(--mono);color:#d8e4dd;white-space:pre-wrap;word-break:break-all}
.apop:has(.clist){width:min(460px,92vw)}

.apop:has(.bowl){width:min(380px,94vw)}.bowl{position:relative;height:210px;margin:-2px -2px 6px;border-radius:12px 12px 0 0;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,#1d1d28,#0e0e14);cursor:pointer}.bowl:empty::after{content:"Setting up the lane…";display:grid;place-items:center;height:100%;font:500 11px var(--mono);color:var(--muted)}

.bowl .bball{position:absolute;left:0;top:0;width:64px;height:64px;transform-origin:32px 40px;pointer-events:none;will-change:transform}.bowl .bball .av{cursor:default}.bowl .bball .dot{display:none}
.bowl .bres{position:absolute;left:50%;top:12px;transform:translate(-50%,-6px);padding:4px 12px;border-radius:999px;font:600 12px var(--body);color:#fff;background:rgba(12,12,18,.7);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);opacity:0;transition:opacity .3s,transform .3s;pointer-events:none}.bowl .bres.on{opacity:1;transform:translate(-50%,0)}.bowl .bres.strike{color:#04120a;background:#6ee7a0;animation:glowp 1.6s ease-in-out infinite}
.apop:has(.bowl){width:min(360px,94vw)}.bowl{height:190px;margin:-2px -2px 6px;border-radius:12px 12px 0 0;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,#1d1d28,#0e0e14);cursor:pointer}.bowl:empty::after{content:"Setting up the lane…";display:grid;place-items:center;height:100%;font:500 11px var(--mono);color:var(--muted)}
.tooldet .pre{padding:9px 10px;font-size:11.5px;color:var(--muted)}
${KITCHEN_CSS}</style></head><body><div id="tip" role="tooltip"></div>
<svg width="0" height="0" style="position:absolute"><defs>
<radialGradient id="sh" cx="35%" cy="28%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<radialGradient id="eye" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfd3e0"/></radialGradient>
<linearGradient id="gz" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="110" y2="0"><stop offset="0" stop-color="#22c55e"/><stop offset=".55" stop-color="#6ee7a0"/><stop offset=".72" stop-color="#f59e0b"/><stop offset="1" stop-color="#f43f5e"/></linearGradient>
<linearGradient id="gm" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="110" y2="0"><stop offset="0" stop-color="#a1a1b3"/><stop offset=".3" stop-color="#6ee7a0"/><stop offset=".65" stop-color="#38bdf8"/><stop offset="1" stop-color="#fbbf24"/></linearGradient>
<radialGradient id="hub" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#8a90a6"/><stop offset="1" stop-color="#3a3f52"/></radialGradient>
</defs></svg>
<div class="app"><nav class="side" id="side"></nav><main class="main">${KITCHEN_HTML}<div class="hd" id="hd"></div><div id="meter"></div><div id="skills"></div><div id="roles"></div><div id="warns"></div><div class="feed" id="feed"></div><div class="newpill" id="newpill" data-act="tobottom">\u2193 New messages</div><div class="queue" id="queue"></div><div id="boxhost" style="display:contents"></div></main></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="dlg" id="dlg" hidden></div>
<div id="drop" hidden><div class="dz"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg><span id="dzt">Drop files to attach</span><small>up to 10 files, 25 MB each</small></div></div>
<input type="file" id="fin" multiple hidden>
<script>
${PREACT}
const renderMarkdown=${renderMarkdown.toString()};
const XT=${JSON.stringify(EXTRAS)};
const SH={circle:c=>'<circle cx="32" cy="32" r="28" fill="'+c+'"/><circle cx="32" cy="32" r="28" fill="url(#sh)"/>',
square:c=>'<rect x="5" y="5" width="54" height="54" rx="12" fill="'+c+'"/><rect x="5" y="5" width="54" height="54" rx="12" fill="url(#sh)"/>',
pill:c=>'<rect x="2" y="12" width="60" height="40" rx="20" fill="'+c+'"/><rect x="2" y="12" width="60" height="40" rx="20" fill="url(#sh)"/>',
tall:c=>'<rect x="12" y="2" width="40" height="60" rx="10" fill="'+c+'"/><rect x="12" y="2" width="40" height="60" rx="10" fill="url(#sh)"/>',
blob:c=>'<path d="M32 4c14 0 28 8 27 26s-9 30-27 30S4 50 5 30 18 4 32 4z" fill="'+c+'"/><path d="M32 4c14 0 28 8 27 26s-9 30-27 30S4 50 5 30 18 4 32 4z" fill="url(#sh)"/>'};
const K='#0b0b10',W='url(#eye)';
const EY={dots:'<g class="lid"><g class="pup"><circle cx="22" cy="30" r="4.5" fill="'+K+'"/><circle cx="42" cy="30" r="4.5" fill="'+K+'"/></g></g>',
wide:'<g class="lid"><circle cx="22" cy="30" r="8" fill="'+W+'"/><circle cx="42" cy="30" r="8" fill="'+W+'"/><g class="pup"><circle cx="22" cy="30" r="3.5" fill="'+K+'"/><circle cx="42" cy="30" r="3.5" fill="'+K+'"/></g></g>',
ovals:'<g class="lid"><ellipse cx="22" cy="30" rx="6" ry="9" fill="'+W+'"/><ellipse cx="42" cy="30" rx="6" ry="9" fill="'+W+'"/><g class="pup"><ellipse cx="22" cy="30" rx="3" ry="4.5" fill="'+K+'"/><ellipse cx="42" cy="30" rx="3" ry="4.5" fill="'+K+'"/><circle cx="23" cy="28" r="1.1" fill="#fff"/><circle cx="43" cy="28" r="1.1" fill="#fff"/></g></g>',
sleepy:'<path d="M15 30h14v3a7 5 0 0 1-14 0z" fill="'+W+'"/><path d="M35 30h14v3a7 5 0 0 1-14 0z" fill="'+W+'"/><g class="pup"><circle cx="22" cy="33" r="2.5" fill="'+K+'"/><circle cx="42" cy="33" r="2.5" fill="'+K+'"/></g><path d="M14 30h16M34 30h16" stroke="'+K+'" stroke-width="2.5" stroke-linecap="round"/>',
visor:'<rect x="12" y="22" width="40" height="16" rx="8" fill="'+K+'"/><g class="pup"><rect x="18" y="27" width="8" height="6" rx="2" fill="#7dd3fc"/><rect x="38" y="27" width="8" height="6" rx="2" fill="#7dd3fc"/></g>',
cyclops:'<g class="lid"><circle cx="32" cy="30" r="12" fill="'+W+'"/><g class="pup"><circle cx="32" cy="30" r="5.5" fill="'+K+'"/><circle cx="34" cy="28" r="1.6" fill="#fff"/></g></g>',
happy:'<g class="pup"><path d="M16 32q6-9 12 0M36 32q6-9 12 0" fill="none" stroke="'+K+'" stroke-width="3.5" stroke-linecap="round"/></g>',
bars:'<g class="lid"><g class="pup"><rect x="20" y="23" width="4" height="13" rx="2" fill="'+K+'"/><rect x="40" y="23" width="4" height="13" rx="2" fill="'+K+'"/></g></g>',
squint:'<g class="lid"><rect x="15" y="27" width="14" height="7" rx="3.5" fill="'+W+'"/><rect x="35" y="27" width="14" height="7" rx="3.5" fill="'+W+'"/><g class="pup"><rect x="20" y="28" width="4" height="5" rx="1.5" fill="'+K+'"/><rect x="40" y="28" width="4" height="5" rx="1.5" fill="'+K+'"/></g></g>'};
let BUILD0="",composerFor="",S=[],C=[],L={sessionTokens:0,autoDowngrade:false},showLimits=false,showSkills=false,last="",feedKey="",sel=localStorage.getItem("rma-sel"),fold={Closed:true},seen={},paused={},muted={},first=true,renaming=false;
const $=id=>document.getElementById(id);
let design="current";try{design=localStorage.getItem("rma-design")||"current"}catch{}document.body.classList.toggle("plain",design==="plain");
const P=(cur,plain)=>design==="plain"?plain:cur;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const ago=ms=>{const s=Math.round(ms/1e3);return s<60?s+"s":s<3600?Math.round(s/60)+" min":Math.round(s/3600)+" h"};
const limLabel=n=>n>=1e6?(n%1e5===0?(n/1e6).toFixed(1):(n/1e6).toFixed(2))+"M":n>=1e3?Math.round(n/1e3)+"k":String(n);
const kt=n=>n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?Math.round(n/1e3)+"k":String(n);
const post=(u,b)=>fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
const TIER={opus:"#fbbf24",sonnet:"#38bdf8",haiku:"#6ee7a0"};
function mdl(m){m=(m||"").toLowerCase();const t=/opus|sonnet|haiku/.exec(m);if(t)return{label:t[0].toUpperCase(),color:TIER[t[0]]};const x=/grok(-[\\w.]+)?/.exec(m);if(x)return{label:"GROK"+(x[1]?x[1].toUpperCase():""),color:"#f59e0b"};const g=/gpt-?(\\d+)/.exec(m);return m?{label:g?"GPT-"+g[1]:m.slice(0,8).toUpperCase(),color:"#6ee7b7"}:null}
const AGENT_BADGE={claude:"CLAUDE",codex:"CODEX",grok:"GROK"};
const AGENT_LABEL={claude:"Claude Code",codex:"Codex",grok:"Grok Build"};
function mtag(s){const m=mdl(s.model),want=s.tune&&s.tune.model,tier=/opus|sonnet|haiku/.exec((s.model||"").toLowerCase());
 const base=m?H("span",{class:"md","data-mpick":s.id,title:s.model+" · click to change",style:"color:"+m.color+";background:color-mix(in srgb,"+m.color+" 16%,transparent)"},m.label):null;
 /* In the Claude app the session keeps its own model; only messages sent from the board use the pick. Say so. */
 const app=s.viaApp!==false,now=tier?tier[0]:"its model";
 const next=want&&(!tier||tier[0]!==want)?H("span",{class:"md nx"+(app?" board":""),"data-mpick":s.id,title:app?"Only messages you send from the board use "+want+". The Claude app stays on "+now+" until you run /model "+want+" in it.":"The next message you send from the board uses "+want,style:"color:"+(TIER[want]||"#fff")},(app?"board: ":"→ ")+want.toUpperCase()):null;
 return base||next?H(Frag,null,base,next):null}
function motion(s){const h=[...s.id].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);const age=Date.now()-s.updatedAt;
 /* every agent has its own base rate; recent work speeds it up, idling slows it down */
 const base=2.2+(h%20)/10,act=age<10000?.5:age<120000?.8:1.7;
 /* tokens spent against the limit, or against 2M when none is set, so a busy agent shows it without a limit too */
 const p=s.tokens.used/(L.sessionTokens||2000000);
 /* from 30% it wiggles, faster as it fills; from 70% it shakes: 1s at 70%, 0.4s from 400% on */
 const low=p>=.7,wig=!low&&p>=.3,shake=Math.max(.4,1-Math.min(1,(p-.7)/3.3)*.6),wg=Math.max(1.2,2.4-Math.min(1,(p-.3)/.4)*1.2);
 return{style:"--spin:"+(base*act).toFixed(2)+"s;--dl:-"+((h%37)/10).toFixed(1)+"s;"+(low?"--shake:"+shake.toFixed(2)+"s;":"")+(wig?"--wig:"+wg.toFixed(2)+"s;":""),low,wig}}
const hm=t=>new Date(t).toTimeString().slice(0,5);
function toast(t){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),1400)}
const state=s=>C.some(c=>c.sessions.includes(s.id))?"y":Date.now()-s.updatedAt<120000?"g":"z";
const GROUPS=[["Pinned",s=>!s.hidden&&s.pinned],["Working",s=>!s.hidden&&!s.pinned&&s.viaApp!==false&&state(s)!=="z"],["Idle",s=>!s.hidden&&!s.pinned&&s.viaApp!==false&&state(s)==="z"],["Not in the Claude app",s=>!s.hidden&&!s.pinned&&s.viaApp===false],["Closed",s=>s.hidden]];
const groupName=s=>(GROUPS.find(g=>g[1](s))||[""])[0];
// Group by: Status is the board's own grouping; the others group open sessions by one field, Closed stays last.
const GBY=[["status","Status"],["type","Type"],["model","Model"],["folder","Folder"],["branch","Branch"],["pr","Pull request"]];
let gby=(()=>{try{return localStorage.getItem("rma-group")||"status"}catch(e){return"status"}})();
const GKEY={type:s=>s.role||"Code",model:s=>{const m=mdl((s.tune&&s.tune.model)||s.model);return m?m.label:"Unknown"},folder:s=>(s.cwd||"").split("/").filter(Boolean).pop()||"No folder",branch:s=>s.branch||"No branch",pr:s=>{const p=s.prs||[];if(!p.length)return"No pull request";const o=p.find(x=>x.state==="OPEN");return o?(o.draft?"Draft PR":o.checks==="fail"?"Open, checks failing":"Open PR"):p.some(x=>x.state==="MERGED")?"Merged":"Closed PR"}};
function groupList(){if(gby==="status"||!GKEY[gby])return GROUPS;const k=GKEY[gby],names=[...new Set(S.filter(s=>!s.hidden).map(k))].sort((a,b)=>S.filter(s=>!s.hidden&&k(s)===b).length-S.filter(s=>!s.hidden&&k(s)===a).length||a.localeCompare(b));return names.map(n=>[n,s=>!s.hidden&&k(s)===n]).concat([["Closed",s=>s.hidden]])}
function face(s,n){const f=s.face,m=motion(s);return H("div",{class:"av"+(m.low?" low":m.wig?" wig":""),"data-face":s.id,style:"width:"+n+"px;height:"+n+"px;"+m.style},mini(f,n),n>32?H("span",{class:"dot "+state(s)}):null)}
// The sidebar is a Preact component (preact is inlined above); the rest of the page still draws HTML strings.
const{h:H,Fragment:Frag,render:pRender}=preact;
const Html=x=>H("span",{style:"display:contents",dangerouslySetInnerHTML:{__html:x}});
const Ic=p=>ico(p);
function SideRow({s}){const unread=!(s.id in seen)?0:s.feed.filter(x=>x.at>seen[s.id]).length;
 return H("div",{class:"it "+(s.id===sel?"sel ":"")+(state(s)==="z"?"idle ":"")+(s.id===movedId?"moved":""),"data-sel":s.id,draggable:"true"},
 H("div",{class:"avc"},face(s,36),H("span",{class:"rl",style:"color:"+s.face.color+";background:color-mix(in srgb,"+s.face.color+" 18%,transparent)"},s.role)),
 H("div",{class:"t"},H("b",{class:"nm"},s.title||"Untitled session"),
  H("span",{class:"meta"},H("span",{class:"ag "+s.agent},AGENT_BADGE[s.agent]),mtag(s),ago(Date.now()-s.updatedAt),prRow(s),
   (s.queue&&s.queue.length)?H("span",{class:"prc qch","data-qchip":s.id,title:s.queue.length+" message"+(s.queue.length>1?"s":"")+" waiting to be sent to this agent"},s.queue.length+" queued"):null,
   s.links?H("span",{class:"prc lnc","data-links":s.id,title:s.links+" link"+(s.links>1?"s":"")+" in this chat. Hover to see them"},ico(IC.link),s.links):null,rowAct(s)),
  H("small",null,[s.doing||"",kt(s.tokens.used)+" tok"+(limFor(s)?" / "+kt(limFor(s)):"")].filter(Boolean).join(" · "))),
 unread>0&&s.id!==sel?H("span",{class:"badge"},unread):null)}
function SideGroup({g,f}){const xs=ordSort(S.filter(f));
 if(!xs.length)return g==="Pinned"?H("div",{class:"grp phold","data-grp":"Pinned"},"Drag an agent here to pin it"):null;
 return H(Frag,null,H("div",{class:"grp","data-grp":g},(fold[g]?"▸":"▾")+" "+g+" · "+xs.length),fold[g]?null:xs.map(s=>H(SideRow,{s,key:s.id})))}
function Side({groups}){const newBtn=H("button",{class:"btn new","data-act":"newopen"},ico(IC.plus),"New session");
 if(!groups)return H(Frag,null,H("div",{class:"proj"},"Run My Agents"),H("div",{class:"btns"},newBtn));
 return H(Frag,null,
 H("div",{class:"proj","data-act":"proj"},H("span",null,"Run My Agents"),H("small",{class:"cnt"},H("i",null),S.filter(s=>!s.hidden).length+" agents")),
 H("div",{class:"btns"},newBtn,H("button",{class:"btn","data-act":"limits"},ico(IC.gauge),L.sessionTokens?"Limit "+limLabel(L.sessionTokens)+" per session":"Set token limit")),
 showLimits?limPanel():null,
 H("div",{class:"dsw","data-tip":"Switch between the current design and a plain one with no glow or animation"},[["current","Current design"],["plain","Plain design"]].map(([k,l])=>H("b",{key:k,class:k===design?"on":"","data-design":k},l))),
 H("div",{class:"gby"},H("span",null,"Group by"),GBY.map(([k,l])=>H("b",{key:k,class:k===gby?"on":"","data-gby":k},l))),
 umuxChip(),
 groups.map(([g,f])=>H(SideGroup,{g,f,key:g})))}
function drawSide(groups){pRender(H(Side,{groups}),$("side"))}
function Head({s}){const t=s.title||"";return H(Frag,null,face(s,34),
 H("div",{class:"ht"},H("div",{class:"ttl"},renaming?H("input",{class:"rnm",id:"rnmIn",maxlength:"120",placeholder:"Session name",defaultValue:t})
  :H(Frag,null,H("b",null,s.role),H("i",null,"·"),H("span",{class:"rnmhit",title:"Double-click to rename"},t||"Untitled"))),
 H("div",{class:"mchips"},
  s.branch||(s.prs&&s.prs.length)?H("span",{class:"mc","data-ctext":s.branch||"","data-prs":s.id,title:"Click to copy the branch. Hover for pull requests"},ico(IC.branch),s.branch||"pull requests",s.prs&&s.prs.length?H("b",{class:"prn"},s.prs.length+" PR"+(s.prs.length>1?"s":"")):null):null,
  H("span",{class:"mc","data-links":s.id,title:"Hover for the links said in this chat"},ico(IC.link),"links"),
  H("span",{class:"mc","data-ctext":s.cwd,title:"Copy folder path"},ico(IC.folder),s.cwd.split("/").pop()||""),
  H("span",{class:"mc","data-ctext":s.id,title:"Copy session ID"},ico(IC.hash),"session "+s.id.slice(0,8)))),
 H("div",{class:"hb"},hb("rename","Rename",ico(IC.edit),renaming),hb("pin",s.pinned?"Unpin":"Pin",ico(IC.pin),s.pinned),hb("roles","Type: "+s.role,mini(s.face,14),showRoles),hb("skills","Skills",ico(IC.star),showSkills),hb("files","Files",ico(IC.files),false),hb("mute",muted[s.id]?"Unmute":"Mute",ico(IC.bell),muted[s.id])))}
function Meter({s}){const lim=limFor(s),over=lim&&s.tokens.used>=lim,pct=lim?Math.min(100,s.tokens.used/lim*100):0,tag=mtag(s);
 return H("div",{class:"meter"},tag||H("span",null,s.agent),
 lim?H(Frag,null,H("div",{class:"bar"+(over?" hot":"")},H("i",{style:"width:"+pct+"%"})),H("span",null,kt(s.tokens.used)+" / "+kt(lim)))
  :H("span",{style:"flex:1"},kt(s.tokens.used)+" tokens · "+kt(s.tokens.cached)+" cached"),
 s.lower?H("button",{class:"btn"+(over?" go":""),"data-act":"down"},"Move to "+s.lower):null)}
const Skills=({s})=>showSkills?H("div",{class:"skills"},s.skills.map(k=>H("div",{key:k.name,class:"sk","data-skill":k.name,title:k.source+"/"+k.path},H("b",null,"/"+k.name),H("p",null,k.what)))):null;
const Roles=({s})=>showRoles&&OPT?H("div",{class:"roles"},H("span",{class:"rc"+(s.roleSet?"":" on"),"data-act":"setrole","data-role":"",style:"--c:#8a8a99"},"Auto"),chips(s.roleSet?s.role:"","","setrole")):null;
function Warns({s}){return H(Frag,null,C.filter(c=>c.sessions.includes(s.id)&&!muted[s.id]).map(c=>{const other=c.sessions.filter(x=>x!==s.id).map(x=>(S.find(y=>y.id===x)||{role:"another session"}).role).join(", ");
 return H("div",{key:c.file,class:"warn","data-act":"go","data-file":c.file,"data-other":c.sessions.find(x=>x!==s.id)},H("span",null,"⚠ "+other+" also edited "+c.file.split("/").pop()+" in the last 10 min"),H("span",null,"Open "+other))}))}
function drawHead(s){pRender(H(Head,{s}),$("hd"));pRender(H(Meter,{s}),$("meter"));pRender(H(Skills,{s}),$("skills"));pRender(H(Roles,{s}),$("roles"));pRender(H(Warns,{s}),$("warns"))}
// A session's key remounts the feed on a switch, so classes toggled by hand on one agent's messages never carry to another's.
function Msg({s,m,mi}){const ck=s.id+":"+(m.t0||m.at),me=m.who==="you";
 return H("div",{class:"msg "+(me?"from-me":"from-ag")+(COL.has(ck)?" col":"")+(EXP.has(ck)?" open":""),"data-msg":ck},H("div",{class:"bub"},
  H("div",{class:"who"},H("b",null,me?kSender(m.text):s.role),H("time",null,hm(m.at)),m.who==="agent"?H("span",{class:"chev","data-col":ck,title:"Collapse or expand this reply"}):null),
  richHtml(m),
  m.tools.length?H("div",{class:"tools"},toolRuns(m.calls&&m.calls.length?m.calls.map(c=>c.label):m.tools,s.id,mi,m.calls)):null,
  m.options&&mi===s.feed.length-1&&!s.sending?optsHtml(m.options):null))}
const Feed=({s})=>H(Frag,null,s.feed.map((m,mi)=>H(Msg,{key:m.t0||m.at||mi,s,m,mi})),state(s)==="g"?H("div",{class:"typing"},H("i"),H("i"),H("i")):null);
function drawFeed(s){pRender(H(Feed,{s,key:s.id}),$("feed"))}
// The message box is mounted once per agent (keyed by session id); its textarea is uncontrolled and the draft,
// attachment tray and effects are still filled in by hand after the mount.
const Fairy=({cls})=>H("div",{class:"fairy"+(cls||"")},H("i",{class:"wl"}),H("i",{class:"wr"}),H("b"));
function Composer({s}){const via=s.viaApp===true;
 return H("div",{class:"compose",id:"box"},H("i",{class:"glow"}),H("i",{class:"sh"}),H("i",{class:"line"}),H("i",{class:"fill"}),
 H("div",{class:"sky"},H(Fairy),H(Fairy,{cls:" f2"})),H("div",{class:"atray",id:"atray"}),
 H("div",{class:"row"},H("div",{class:"watch"},face(s,28)),
  H("span",{class:"clip","data-act":"attach",title:"Attach files (or drop them anywhere)"},ico(IC.clip),H("b",{id:"clipn",hidden:true},"0")),
  H("textarea",{id:"msg",rows:"1",placeholder:"Message "+s.role+(s.agent!=="claude"?" ("+AGENT_LABEL[s.agent]+")":"")+(via?" · separate copy":"")+"…",title:via?"This session is open in the Claude app. A message from here runs a separate copy of it, which the app does not show live.":"Message this agent"}),
  H("span",{class:"ch",id:"ch"},"0"),H("div",{class:"eq"},H("i"),H("i"),H("i"),H("i")),
  H("span",{class:"rs","data-act":"resume",title:"Copy the resume command"},"⧉"),H("button",{class:"send","data-act":"send"},"Send")))}
const Queue=({q})=>H(Frag,null,q.map(x=>H("div",{key:x.qid,class:"qi"},H("span",{class:"qt"},x.text),H("button",{class:"qnow","data-qnow":x.qid},"Send now"),H("button",{class:"qx","data-qdrop":x.qid,title:"Remove from queue"},"×"))));
function drawComposer(s){pRender(H(Composer,{s,key:s.id}),$("boxhost"))}
function render(){
 if(!S.length){drawSide();pRender(null,$("hd"));pRender(null,$("warns"));pRender(null,$("meter"));pRender(null,$("skills"));pRender(null,$("roles"));pRender(H("p",{class:"empty"},"No Claude Code sessions in the last hour. Start one and it shows up here."),$("feed"));pRender(null,$("boxhost"));pRender(null,$("queue"));return}
 if(!S.find(s=>s.id===sel))sel=S[0].id;
 const groups=groupList();
 const oldRows=snapRows();
 drawSide(groups);
 flip(oldRows);if(movedId){const mv=movedId;movedId="";setTimeout(()=>{const r=document.querySelector('#side .it[data-sel="'+mv+'"]');if(r)r.classList.remove("moved")},900)}
 const s=S.find(x=>x.id===sel);seen[s.id]=s.feed.at(-1)?.at??0;
 drawHead(s);
 {let ab=$("actbar");if(!ab){ab=document.createElement("div");ab.id="actbar";ab.className="actbar";$("hd").after(ab)}const it=actChips(s);ab.hidden=!it.length;pRender(H(Frag,null,it),ab)}
 if(renaming){const ri=$("rnmIn");if(ri&&document.activeElement!==ri){ri.focus();ri.select()}}
 const feed=$("feed"),stick=feed.scrollTop+feed.clientHeight>=feed.scrollHeight-40;
 const key=s.id+":"+s.feed.length+":"+(s.feed.at(-1)?.at??0)+":"+COL.size+":"+OPEN.size+":"+state(s)+":"+(s.sending?1:0);
 if(key!==feedKey){const sc=feedKey.split(":")[0]!==s.id;feedKey=key;
 drawFeed(s);
 if(stick||first||sc)feed.scrollTop=feed.scrollHeight;else armScroll()}
 if(composerFor!==s.id){composerFor=s.id;drawComposer(s);restoreDraft(s.id);drawTray()}
 const sb=document.querySelector(".send");if(sb){sb.disabled=false;sb.textContent=s.sending?"Queue":"Send"}
 pRender(H(Queue,{q:s.queue||[]}),$("queue"));
 first=false;
}
function applySessions(t){if(dragId||renaming||(showLimits&&document.activeElement?.id==="lim"))return;if(t===last)return;last=t;const j=JSON.parse(t);if(j.build){if(!BUILD0)BUILD0=j.build;else if(j.build!==BUILD0){location.reload();return}}S=j.sessions;C=j.clashes;L=j.limits;ORDER=j.order||[];if(wantSel&&S.find(x=>x.id===wantSel)){sel=wantSel;first=true;wantSel=""}render()}
async function load(){if(dragId||renaming||(showLimits&&document.activeElement?.id==="lim"))return;try{const r=await fetch("api/sessions");applySessions(await r.text())}catch{}}
document.addEventListener("click",e=>{
 const dz=e.target.closest("[data-design]");if(dz){design=dz.dataset.design;try{localStorage.setItem("rma-design",design)}catch{}document.body.classList.toggle("plain",design==="plain");last="";render();return}
 const mp=e.target.closest("[data-mpick]");if(mp){e.stopImmediatePropagation();const s0=S.find(x=>x.id===mp.dataset.mpick);if(!s0)return;if(s0.agent!=="claude"){toast("Model applies to Claude Code agents");return}showModelPick(mp,s0);return}
 const f=e.target.closest("[data-face]");if(f){f.classList.remove("jump");void f.offsetWidth;f.classList.add("jump");const s=S.find(x=>x.id===f.dataset.face);if(s)toast(s.role+": "+(s.doing||"here"));e.stopPropagation();return}
 const it=e.target.closest("[data-sel]");if(it){sel=it.dataset.sel;renaming=false;try{localStorage.setItem("rma-sel",sel)}catch{}kChat();first=true;render();return}
 const g=e.target.closest("[data-grp]");if(g){fold[g.dataset.grp]=!fold[g.dataset.grp];render();return}
 const s=S.find(x=>x.id===sel),a=e.target.closest("[data-act]");
 if(a){const k=a.dataset.act;
  if(k==="umux"){e.stopImmediatePropagation();showUmux(a);return}
  if(k==="go"){sel=a.dataset.other;first=true;render()}
  else if(k==="mute"){muted[s.id]=!muted[s.id];render();toast(muted[s.id]?"Clash warnings hidden for "+s.role:"Clash warnings shown")}
  else if(k==="files"){const fs=[...new Set(s.edits.map(x=>x.file.split("/").pop()))];toast(fs.length?s.role+" edited "+fs.slice(-5).join(", "):s.role+" hasn't edited files")}
  else if(k==="toolx"){const tk=a.dataset.tk;if(OPEN.has(tk))OPEN.delete(tk);else OPEN.add(tk);render()}
  else if(k==="proj"){last="";load();toast("Refreshed")}
  else if(k==="limits"){showLimits=!showLimits;if(showLimits)LIM={tokens:L.sessionTokens,auto:L.autoDowngrade};render()}
  else if(k==="save"){post("api/limits",{sessionTokens:LIM.tokens,autoDowngrade:LIM.auto}).then(l=>{L=l;showLimits=false;last="";render();toast(l.sessionTokens?"Limit set: "+kt(l.sessionTokens)+" per session":"No token limit")})}
  else if(k==="resume"){navigator.clipboard?.writeText("cd "+s.cwd+" && "+(s.agent==="codex"?"codex resume ":s.agent==="grok"?"grok --resume ":"claude --resume ")+s.id).catch(()=>{});toast("Copied resume command")}
  else if(k==="send"){sendMsg()}
  else if(k==="rename"){if(!renaming){renaming=true;render()}}
  else if(k==="pin"){pinSession(s.id,!s.pinned)}
  else if(k==="attach"){attFor="";$("fin").click()}
  else if(k==="newopen"){openNew()}
  else if(k==="newcancel"){$("dlg").hidden=true}
  else if(k==="newgo"){startNew()}
  else if(k==="newagent"){if(OPT.agents[a.dataset.agent]){ND.agent=a.dataset.agent;ND.agentManual=true;drawNew()}else toast("Not installed on this computer")}
  else if(k==="newrole"){ND.role=a.dataset.role;ND.manual=true;drawNew()}
  else if(k==="roles"){showRoles=!showRoles;opts().then(render)}
  else if(k==="setrole"){post("api/role",{id:s.id,role:a.dataset.role}).then(()=>{last="";load();toast(a.dataset.role?"Now a "+a.dataset.role+" agent":"Back to automatic")})}
  else if(k==="tobottom"){const f=$("feed");f.scrollTo({top:f.scrollHeight,behavior:"smooth"});setTimeout(updatePill,700)}
  else if(k==="skills"){showSkills=!showSkills;render()}
  else if(k==="down"){post("api/downgrade",{id:s.id}).then(r=>{if(r.error){toast(r.error);return}navigator.clipboard?.writeText("/model "+r.model).catch(()=>{});s.tune=Object.assign({},s.tune,{model:r.model});s.lower=r.next;last="";render();toast(s.viaApp!==false?"Board messages and new sessions here use "+r.model+". In the Claude app, paste /model "+r.model+" (copied)":"Moved to "+r.model+". Copied /model "+r.model)})}
  return}
 const lb=e.target.closest("[data-lim]");if(lb){LIM.tokens=Math.max(0,LIM.tokens+Number(lb.dataset.lim));renderLim();return}
 const ls=e.target.closest("[data-limset]");if(ls){LIM.tokens=Number(ls.dataset.limset);renderLim();return}
 const lw=e.target.closest("#lp [data-sw]");if(lw){LIM.auto=!LIM.auto;renderLim();return}
 const ct=e.target.closest("[data-ctext]");if(ct){if(ct.dataset.ctext)cp(ct.dataset.ctext);return}
 const rm=e.target.closest("[data-rmatt]");if(rm){const a=ATT[rm.dataset.rmkey||composerFor]||[];a.splice(Number(rm.dataset.rmatt),1);drawTray();return}
 const ob=e.target.closest("[data-opt]");if(ob){answer(ob.dataset.opt);return}
 const sk=e.target.closest("[data-skill]");if(sk){navigator.clipboard?.writeText("/"+sk.dataset.skill).catch(()=>{});toast("Copied /"+sk.dataset.skill);return}
 const cc=e.target.closest("[data-copycode]");if(cc){cp(cc.parentElement.querySelector("code").textContent);return}
 const qn=e.target.closest("[data-qnow]");if(qn){queueAct("api/queue/now",qn.dataset.qnow);return}
 const qd=e.target.closest("[data-qdrop]");if(qd){queueAct("api/queue/drop",qd.dataset.qdrop);return}
 const gb=e.target.closest("[data-gby]");if(gb){gby=gb.dataset.gby;try{localStorage.setItem("rma-group",gby)}catch(_){}last="";render();return}
 const cl=e.target.closest("[data-col]");if(cl){const k=cl.dataset.col;if(COL.has(k))COL.delete(k);else COL.add(k);render();return}
 if(e.target.closest("a"))return;
 const m=e.target.closest("[data-msg]");if(m){if(String(getSelection()).length)return;{const k=m.dataset.msg;if(k&&k!=="true")EXP.has(k)?EXP.delete(k):EXP.add(k);m.classList.toggle("open");return}}

});
document.addEventListener("dblclick",e=>{if(e.target.closest(".rnmhit")){renaming=true;render()}});
function saveRename(raw){const id=sel;renaming=false;const val=String(raw||"").trim();if(val.length>120){toast("Keep it under 120 characters");render();return}render();post("api/name",{id,name:val}).then(r=>{if(r.error){toast(r.error);return}last="";load()}).catch(()=>toast("Could not rename"))}
document.addEventListener("keydown",e=>{if(e.target.id!=="rnmIn")return;if(e.key==="Enter"){e.preventDefault();saveRename(e.target.value)}else if(e.key==="Escape"){e.preventDefault();renaming=false;render()}});
document.addEventListener("blur",e=>{if(e.target.id==="rnmIn"&&renaming)saveRename(e.target.value)},true);
function fx(cls,x,y,txt,vars){const c=$("box");if(!c)return;const el=document.createElement("span");el.className=cls;el.style.left=x+"px";el.style.top=y+"px";if(txt)el.textContent=txt;for(const k in vars||{})el.style.setProperty(k,vars[k]);c.appendChild(el);el.addEventListener("animationend",()=>el.remove())}
function caretXY(){const t=$("msg"),r=t.getBoundingClientRect(),c=$("box").getBoundingClientRect();const lines=t.value.slice(0,t.selectionStart).split("\\n");const w=Math.max(1,r.width);const col=lines.at(-1).length*7.6;return{x:r.left-c.left+(col%w),y:r.top-c.top+Math.min(r.height,(lines.length-1+Math.floor(col/w))*20)+14}}
document.addEventListener("input",e=>{if(e.target.id!=="msg")return;saveDraft(composerFor,e.target.value);const t=e.target;t.style.height="28px";t.style.height=Math.min(160,Math.max(28,t.scrollHeight))+"px";follow();const c=$("box");c.classList.add("hot");clearTimeout(c._t);c._t=setTimeout(()=>c.classList.remove("hot"),700)});
document.addEventListener("selectionchange",()=>{if(document.activeElement?.id==="msg")follow()});
function follow(){const t=$("msg"),p=caretXY(),w=t.getBoundingClientRect().width;const g=document.querySelector(".compose .glow");if(g){g.style.left=(p.x-45)+"px";g.style.top=(p.y-45)+"px"}
 const l=document.querySelector(".compose .fill");if(l)l.style.width=Math.min(w+40,t.value.length*7.6)+"px";const ch=$("ch");if(ch)ch.textContent=t.value.length;
 const pu=document.querySelector(".watch .pup");if(pu){const dx=Math.max(-3,Math.min(3,(p.x/w)*6-3));pu.style.transform="translate("+(dx+3)+"px,2px)"}}
document.addEventListener("keydown",e=>{if(e.target.id==="msg"&&e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendMsg()}});
async function sendMsg(){const t=$("msg"),s=S.find(x=>x.id===sel);if(!t||!s)return;const text=t.value.trim(),att=ATT[s.id]||[];
 if(att.some(f=>!f.path&&!f.err)){toast("Still uploading\u2026");return}
 const files=att.filter(f=>f.path).map(f=>f.path);
 if(!text&&!files.length){toast("Type a message first");t.focus();return}
 const r=await post("api/send",{id:s.id,text,files}).catch(()=>({error:"The board is not answering."}));if(r.error){toast(r.error);return}
 ATT[s.id]=[];drawTray();
 fx("sent",0,0,text.replace(/\\s+/g," "));
 if(text)pushHist(s.id,text); t.value="";saveDraft(s.id,"");t.style.height="28px";follow();if(r.queued){s.queue=[...(s.queue||[]),{qid:r.qid,text:text||"(attached files)"}];toast("Queued for "+s.role)}else{s.sending=true;toast("Sent to "+s.role)}last="";render()}
async function queueAct(path,qid){const r=await post(path,{id:sel,qid}).catch(()=>({error:"The board is not answering."}));if(r.error){toast(r.error);return}const s=S.find(x=>x.id===sel);if(s){s.queue=(s.queue||[]).filter(x=>x.qid!==qid);if(r.sent){s.sending=true;toast("Sent to "+s.role)}}last="";render()}
let OPT=null,ND=null,wantSel="",showRoles=false,dt=0,LIM={tokens:0,auto:false},ORDER=[],dragId="",movedId="";
const dk=id=>"rma-draft-"+id;
const COL=new Set();
/** Messages expanded by a click, by "sid:time": a feed that grows must not move the expansion to another message (#274). */
const EXP=new Set();
/** Tool-call groups expanded inline, like Claude Code's own transcript: "sid:msgIndex:groupStart" keys. */
const OPEN=new Set();
const hk=id=>"rma-hist-"+id;let hpos=-1,hstash="",hsel="";
function readHist(id){try{const a=JSON.parse(localStorage.getItem(hk(id))||"[]");return Array.isArray(a)?a.map(String):[]}catch(e){return[]}}
function pushHist(id,v){try{const a=readHist(id).filter(x=>x!==v);a.push(v);localStorage.setItem(hk(id),JSON.stringify(a.slice(-50)))}catch(e){}hpos=-1}
function showHist(t,v){t.value=v;t.style.height="28px";t.style.height=Math.min(160,Math.max(28,t.scrollHeight))+"px";t.setSelectionRange(v.length,v.length);saveDraft(sel,v)}
document.addEventListener("keydown",e=>{const t=e.target;if(!t||t.id!=="msg"||e.shiftKey||e.altKey||e.metaKey||e.ctrlKey)return;if(hsel!==sel){hsel=sel;hpos=-1}
 if(e.key==="ArrowUp"&&t.selectionStart===0&&t.selectionEnd===0){const h=readHist(sel);if(!h.length)return;e.preventDefault();if(hpos===-1){hstash=t.value;hpos=h.length}if(hpos>0){hpos--;showHist(t,h[hpos]);t.setSelectionRange(0,0)}}
 else if(e.key==="ArrowDown"&&hpos!==-1&&(t.selectionStart===t.value.length||t.selectionStart===0)){e.preventDefault();const h=readHist(sel);hpos++;if(hpos>=h.length){hpos=-1;showHist(t,hstash)}else showHist(t,h[hpos])}});
function saveDraft(id,v){try{if(v)localStorage.setItem(dk(id),v);else localStorage.removeItem(dk(id))}catch(e){}}
function loadDraft(id){try{return localStorage.getItem(dk(id))||""}catch(e){return""}}
function restoreDraft(id){const t=$("msg");if(!t)return;t.value=loadDraft(id);if(t.value){t.style.height="28px";t.style.height=Math.min(160,Math.max(28,t.scrollHeight))+"px";follow()}}
// A face with a prop (feelers, wrench, spark) gets a margin so the prop stays inside the box.
const vb=f=>XT[f.extra]?"-6 -6 76 76":"0 0 64 64";
function mini(f,n){return H("svg",{width:n,height:n,viewBox:vb(f),dangerouslySetInnerHTML:{__html:SH[f.shape](f.color)+EY[f.eyes]+(XT[f.extra]||"")}})}
const EFFORTS=["low","medium","high","xhigh","max"],ECOL=["#22c55e","#6ee7a0","#fbbf24","#fb923c","#f43f5e"],ELAB={low:"L",medium:"M",high:"H",xhigh:"X",max:"MAX"};
const EDESC={low:"fastest, fewest tokens",medium:"balanced",high:"thinks longer",xhigh:"thinks much longer",max:"deepest thinking, most tokens"},MDESC={"":"Claude picks the model",haiku:"fastest and cheapest",sonnet:"fast, strong for most coding",opus:"most capable, slowest"};
const MODELS=[["","AUTO",-72,"#a1a1b3"],["haiku","HAIKU",-24,"#6ee7a0"],["sonnet","SONNET",24,"#38bdf8"],["opus","OPUS",72,"#fbbf24"]];
const ico=p=>H("svg",{class:"ic",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"2","stroke-linecap":"round","stroke-linejoin":"round",dangerouslySetInnerHTML:{__html:p}});
const IC={plus:'<path d="M12 5v14M5 12h14"/>',gauge:'<path d="M5 17a7 7 0 1 1 14 0"/><path d="M12 17l4-5"/>',pin:'<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3H7l3-3z"/>',files:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',star:'<path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6-5-2.8-5 2.8 1.1-5.6L4 8.9l5.6-.7z"/>',branch:'<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 8v8M18 10c0 5-12 2-12 6"/>',folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',hash:'<path d="M5 9h14M5 15h14M10 4l-2 16M16 4l-2 16"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="M3 3l18 18M10.6 6.2A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.8A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4-.9"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',clip:'<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',link:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'};
function hb(act,label,svg,on){return H("span",{"data-act":act,class:on?"on":""},svg,label)}
function polar(a,r){const t=a*Math.PI/180;return[60+r*Math.sin(t),62-r*Math.cos(t)]}
function dialHtml(cur){const d=MODELS.find(m=>m[0]===cur)||MODELS[0];
 return H(Frag,null,H("svg",{viewBox:"0 0 120 70",class:"gsv dial"},H("path",{d:"M10 62A50 50 0 0 1 110 62",fill:"none",stroke:"url(#gm)","stroke-width":"5","stroke-linecap":"round",opacity:".5"}),
  Array.from({length:13},(_,i)=>{const a=-90+15*i,p1=polar(a,39),p2=polar(a,i%3?37:34);return H("line",{key:i,x1:p1[0].toFixed(1),y1:p1[1].toFixed(1),x2:p2[0].toFixed(1),y2:p2[1].toFixed(1),stroke:"#3a3a48","stroke-width":"1"})}),
  MODELS.map(([k,l,a,c])=>{const p=polar(a,46);return H("circle",{key:k,class:"mdot","data-tip":"<b>"+l+"</b> "+MDESC[k],"data-model":k,"data-k":k,"data-c":c,cx:p[0].toFixed(1),cy:p[1].toFixed(1),r:"5",fill:k===cur?c:"#2c2c3a"})}),
  H("g",{class:"needle idle","data-needle":"1",style:"--a:"+d[2]+"deg"},H("line",{x1:"60",y1:"62",x2:"60",y2:"25",stroke:"#fff","stroke-width":"2","stroke-linecap":"round"})),H("circle",{cx:"60",cy:"62",r:"6",fill:"url(#hub)"})),
 H("div",{class:"mls"},MODELS.map(([k,l,a,c])=>H("span",{key:k,class:"ml"+(k===cur?" on":""),"data-tip":"<b>"+l+"</b> "+MDESC[k],"data-model":k,style:"--c:"+c},l))))}
function updateDial(root,m){const d=MODELS.find(x=>x[0]===m)||MODELS[0];const nd=root.querySelector("[data-needle]");if(nd)nd.style.setProperty("--a",d[2]+"deg");root.querySelectorAll(".pseg [data-model]").forEach(b=>b.classList.toggle("on",b.dataset.model===m));root.querySelectorAll(".mdot").forEach(c=>c.setAttribute("fill",c.dataset.k===m?c.dataset.c:"#2c2c3a"));root.querySelectorAll(".ml").forEach(l=>l.classList.toggle("on",l.dataset.model===m))}
function ledsHtml(cur){const ci=EFFORTS.indexOf(cur);return H(Frag,null,H("div",{class:"leds"},EFFORTS.map((e,i)=>H("i",{key:e,class:"led"+(i<=ci?" on":""),"data-effort":e,"data-tip":"<b>"+e.toUpperCase()+"</b> effort: "+EDESC[e],style:"--i:"+i+";--c:"+ECOL[i]+";height:"+(14+i*7)+"px"}))),
 H("div",{class:"elab"},EFFORTS.map(e=>H("span",{key:e,"data-effort":e,"data-tip":"<b>"+e.toUpperCase()+"</b> effort: "+EDESC[e]},ELAB[e]))),H("div",{class:"gcap"},"effort",H("b",{"data-ecap":true},cur?cur.toUpperCase():"AUTO")),H("span",{class:"autob","data-effort":"","data-tip":"Let Claude pick the effort again"},"AUTO"))}
function updateLeds(root,ef){const i=EFFORTS.indexOf(ef);root.querySelectorAll(".led").forEach((l,j)=>l.classList.toggle("on",j<=i));const cap=root.querySelector("[data-ecap]");if(cap)cap.textContent=ef?ef.toUpperCase():"AUTO";root.querySelectorAll(".pseg [data-effort]").forEach(b=>b.classList.toggle("on",b.dataset.effort===ef))}
async function opts(){if(!OPT)OPT=await fetch("api/options").then(r=>r.json());return OPT}
function chips(cur,auto,act){return OPT.roles.map(o=>H("span",{key:o.role,class:"rc"+(o.role===cur?" on":""),"data-act":act,"data-role":o.role,style:"--c:"+o.color},mini(o,20),o.role,auto&&o.role===auto?H("em",null,"AUTO"):null))}
function folderName(p){const a=p.split("/").filter(Boolean);return a.slice(-2).join("/")||p}
function markFolders(){const v=$("ncwd")?$("ncwd").value.trim():"";document.querySelectorAll("#nfold .fc").forEach(c=>c.classList.toggle("on",c.dataset.folder===v))}
function drawNew(){const o=OPT;
 pRender(H(Frag,null,[["claude","Claude Code"],["codex","Codex"],["grok","Grok Build"]].map(([k,l])=>H("span",{key:k,class:"sg"+(ND.agent===k?" on":"")+(o.agents[k]?"":" off"),"data-act":"newagent","data-agent":k},l+(o.agents[k]?"":" (not installed)")))),$("nagent"));
 pRender(H(Frag,null,chips(ND.role,ND.manual?"":ND.role,"newrole")),$("nrole"));
 $("nauto").textContent=ND.manual?"you picked":"detected from your text";
 $("nmrow").style.display=ND.agent==="claude"?"":"none";markFolders()}
function NewDlg(){return H(Frag,null,H("div",{class:"dbg","data-act":"newcancel"}),H("div",{class:"dcard gx"},H("div",{class:"in"},
 H("div",{class:"dhd"},H("h3",null,"New session"),H("span",{class:"dsub"},"the board starts it for you")),
 H("div",{class:"tbox"},H("textarea",{id:"ntext",placeholder:"What should the agent do?"})),H("div",{class:"natt"},H("span",{class:"clip","data-attfor":"new",title:"Attach files (or drop them here)"},ico(IC.clip)),H("div",{class:"atray",id:"ntray"})),
 H("div",{class:"lbl"},"AI"),H("div",{class:"seg",id:"nagent"}),
 H("div",{class:"lbl"},"Agent type ",H("em",{id:"nauto"})),H("div",{class:"chips",id:"nrole"}),
 H("div",{class:"lbl"},"Folder"),H("div",{class:"fch",id:"nfold"},OPT.folders.map(f=>H("span",{key:f,class:"fc","data-folder":f,title:f},folderName(f)))),
 H("div",{class:"fbox"},H("input",{class:"f",id:"ncwd",autocomplete:"off",spellcheck:false,placeholder:"/path/to/project"})),
 H("div",{id:"nmrow",class:"nrow"},design==="plain"?H("div",{class:"pp",style:"flex:1"},H(PlainTune,{cm:"",ce:""})):[H("div",{class:"gc",key:"m"},H("div",{class:"gcap",style:"margin:0 0 2px"},"model"),dialHtml("")),H("div",{class:"gc",key:"e"},ledsHtml(""))]),
 H("div",{class:"dact"},H("button",{class:"btn","data-act":"newcancel"},"Cancel"),H("button",{class:"btn new","data-act":"newgo"},"Start")))))}
async function openNew(){await opts();const cur=S.find(x=>x.id===sel)||S[0]||{};
 ND={agent:OPT.defaultAgent,role:"Code",manual:false,agentManual:false,model:"",effort:""};
 const d=$("dlg");d.hidden=false;
 pRender(null,d);pRender(H(NewDlg),d);
 $("ncwd").value=/^[\/~]/.test(cur.cwd||"")?cur.cwd:(OPT.folders[0]||"");$("ntext").value=loadDraft("new");drawNew();$("ntext").focus();
 const card=d.querySelector(".dcard");requestAnimationFrame(()=>requestAnimationFrame(()=>card.classList.add("live")))}
$("dlg").addEventListener("click",e=>{const t=e.target;let el;
 if(el=t.closest("[data-model]")){ND.model=el.dataset.model;updateDial($("dlg"),ND.model);e.stopPropagation();return}
 if(el=t.closest("[data-effort]")){ND.effort=el.dataset.effort;updateLeds($("dlg"),ND.effort);e.stopPropagation();return}
 if(el=t.closest("[data-folder]")){$("ncwd").value=el.dataset.folder;markFolders();e.stopPropagation();return}});
document.addEventListener("input",e=>{if(e.target.id==="ncwd")markFolders()});
document.addEventListener("input",e=>{if(e.target.id!=="ntext")return;saveDraft("new",e.target.value);clearTimeout(dt);dt=setTimeout(async()=>{const t=$("ntext")&&$("ntext").value;if(!t||!ND)return;const r=await fetch("api/detect?text="+encodeURIComponent(t)).then(r=>r.json()).catch(()=>null);if(!r||!ND)return;if(!ND.manual)ND.role=r.role;if(!ND.agentManual&&r.agent)ND.agent=r.agent;drawNew()},200)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){hideMenu();if(!$("dlg").hidden)$("dlg").hidden=true;if(showLimits){showLimits=false;render()}}if(e.target.id==="ntext"&&e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();startNew()}});
async function startNew(){const text=$("ntext").value.trim();if(!text){toast("Describe the task first");$("ntext").focus();return}
 const natt=ATT.new||[];if(natt.some(f=>!f.path&&!f.err)){toast("Still uploading\u2026");return}const files=natt.filter(f=>f.path).map(f=>f.path);
 const r=await post("api/new",{agent:ND.agent,cwd:$("ncwd").value.trim(),text,role:ND.manual?ND.role:"",model:ND.agent==="claude"?ND.model:"",effort:ND.agent==="claude"?ND.effort:"",files}).catch(()=>({error:"The board is not answering."}));
 if(r.error){toast(r.error);return}
 ATT.new=[];$("dlg").hidden=true;saveDraft("new","");wantSel=r.id||"";toast("Started a "+ND.role+" agent on "+AGENT_LABEL[ND.agent]);[1500,5000,12000].forEach(t=>setTimeout(()=>{last="";load()},t))}
function limPanel(){const pre=[[0,"OFF"],[500000,"500k"],[1000000,"1M"],[2000000,"2M"],[5000000,"5M"]];
 return H("div",{class:"panel lp gx live",id:"lp"},H("div",{class:"lbl"},"Token limit per session"),H("div",{class:"lnum"},H("span",{class:"lbtn","data-lim":"-250000"},"−"),H("b",{id:"limv"},LIM.tokens?limLabel(LIM.tokens):"OFF"),H("span",{class:"lbtn","data-lim":"250000"},"+")),
  H("div",{class:"fch lchips"},pre.map(([v,l])=>H("span",{key:v,class:"fc"+(LIM.tokens===v?" on":""),"data-limset":v},l))),
  H("div",{class:"swr","data-sw":"auto"},H("span",null,"At the limit, move new sessions to a cheaper model"),H("i",{class:"swt"+(LIM.auto?" on":"")},H("b"))),
  H("div",{class:"lbl",style:"font-size:10px"},"Models only move down: Opus, then Sonnet, then Haiku."),H("button",{class:"btn go","data-act":"save"},"Save"))}
function renderLim(){const p=$("lp");if(!p)return;const v=$("limv");v.textContent=LIM.tokens?limLabel(LIM.tokens):"OFF";v.classList.remove("bump");void v.offsetWidth;v.classList.add("bump");p.querySelectorAll("[data-limset]").forEach(c=>c.classList.toggle("on",Number(c.dataset.limset)===LIM.tokens));p.querySelector(".swt").classList.toggle("on",LIM.auto)}
const ATT={};
function fmtSize(n){return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
/* Files wait in a tray per place: the chat's agent, "new" (the New session dialog) and "order" (the Kitchen's
   new-order box). Before a session or an order exists, its files go to that bucket on the board. */
let attFor="";
function trayItems(key){return (ATT[key]||[]).map((f,i)=>H("span",{key:i,class:"att"+(f.err?" err":""),"data-att":i},H("span",Object.assign({class:"th"},f.thumb?{style:"background-image:url("+f.thumb+")"}:{}),f.thumb?null:ico(IC.files)),H("span",{class:"nm2",title:f.name},f.name),H("small",null,fmtSize(f.size)),H("span",{class:"x","data-rmatt":i,"data-rmkey":key,title:"Remove"},"\u00d7"),f.path||f.err?null:H("i",{class:"pg",style:"--w:"+(f.pct||0)+"%"})))}
function drawTray(){const t=$("atray"),a=ATT[composerFor]||[];if(t)pRender(H(Frag,null,trayItems(composerFor)),t);
 const c=document.querySelector(".row .clip"),n=$("clipn");if(c)c.classList.toggle("has",a.length>0);if(n){n.hidden=!a.length;n.textContent=a.length}
 const nt=$("ntray");if(nt)pRender(H(Frag,null,trayItems("new")),nt);
 for(const k of ["new","order"]){const b=document.querySelector('[data-attfor="'+k+'"]');if(b)b.classList.toggle(k==="order"?"kfull":"has",(ATT[k]||[]).length>0)}
 if($("ktray")&&typeof kDraw==="function")kDraw()}
function attachFiles(list,key){key=key||composerFor;const bucket=key==="new"||key==="order",s=bucket?null:S.find(x=>x.id===key);if(!bucket&&!s){toast("Select an agent first");return}const a=ATT[key]=ATT[key]||[];
 for(const file of list){if(a.length>=10){toast("Up to 10 files per message");break}if(!file.size){toast(file.name+" is empty");continue}if(file.size>26214400){toast(file.name+" is over 25 MB");continue}
  const f={name:file.name,size:file.size,pct:0,thumb:/^image\\//.test(file.type)?URL.createObjectURL(file):""};a.push(f);
  const x=new XMLHttpRequest();x.open("POST","api/upload?id="+encodeURIComponent(key)+"&name="+encodeURIComponent(file.name));x.setRequestHeader("x-run-my-agents","1");
  x.upload.onprogress=ev=>{f.pct=ev.lengthComputable?Math.round(ev.loaded/ev.total*100):50;const el=document.querySelector('#atray [data-att="'+a.indexOf(f)+'"] .pg');if(el)el.style.setProperty("--w",f.pct+"%")};
  x.onload=()=>{try{const r=JSON.parse(x.responseText);if(x.status===200&&r.path)f.path=r.path;else{f.err=true;toast(r.error||"Upload failed")}}catch(e){f.err=true}drawTray()};
  x.onerror=()=>{f.err=true;drawTray();toast("Upload failed")};x.send(file)}
 drawTray()}
$("fin").addEventListener("change",e=>{attachFiles([...e.target.files],attFor);attFor="";e.target.value=""});
document.addEventListener("click",e=>{const b=e.target.closest("[data-attfor]");if(!b)return;e.preventDefault();attFor=b.dataset.attfor;$("fin").click()});
/* Where a dropped or pasted file goes: the open New session dialog, the Kitchen's new-order box, else the chat. */
const dropKey=()=>!$("dlg").hidden&&$("ntext")?"new":$("ktitle")?"order":"";
const hasFiles=e=>e.dataTransfer&&[...e.dataTransfer.types].includes("Files");
document.addEventListener("dragenter",e=>{if(!hasFiles(e))return;e.preventDefault();const s=S.find(x=>x.id===composerFor);const dk=dropKey();$("dzt").textContent=dk==="new"?"Drop to attach to the new session":dk==="order"?"Drop to attach to the new order":s?"Drop to attach to "+s.role:"Drop files to attach";$("drop").hidden=false});
document.addEventListener("dragover",e=>{if(hasFiles(e))e.preventDefault()});
document.addEventListener("dragleave",e=>{if(!e.relatedTarget)$("drop").hidden=true});
document.addEventListener("drop",e=>{if(!hasFiles(e))return;e.preventDefault();$("drop").hidden=true;attachFiles([...e.dataTransfer.files],dropKey())});
document.addEventListener("paste",e=>{const key={msg:"",ntext:"new",ktitle:"order"}[e.target.id];if(key===undefined)return;const fs=[...((e.clipboardData&&e.clipboardData.files)||[])];if(fs.length){e.preventDefault();attachFiles(fs,key)}});
function ordSort(xs){const o=new Map(ORDER.map((id,i)=>[id,i]));return xs.slice().sort((a,b)=>(o.has(a.id)?o.get(a.id):-1)-(o.has(b.id)?o.get(b.id):-1))}
function snapRows(){const m=new Map();document.querySelectorAll("#side .it[data-sel]").forEach(r=>m.set(r.dataset.sel,r.getBoundingClientRect().top));return m}
function flip(old){document.querySelectorAll("#side .it[data-sel]").forEach(r=>{const o=old.get(r.dataset.sel);if(o===undefined)return;const d=o-r.getBoundingClientRect().top;if(Math.abs(d)<2)return;r.style.transition="none";r.style.transform="translateY("+d+"px)";void r.offsetWidth;r.style.transition="transform .5s cubic-bezier(.2,.9,.3,1.15),background .2s";r.style.transform="";setTimeout(()=>{r.style.transition=""},560)})}
function clearDrop(){document.querySelectorAll(".drop-before,.drop-after,.drop-into").forEach(x=>x.classList.remove("drop-before","drop-after","drop-into"))}
document.addEventListener("dragstart",e=>{const r=e.target.closest&&e.target.closest("#side .it[data-sel]");if(!r)return;dragId=r.dataset.sel;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",dragId);r.classList.add("dragging");document.body.classList.add("dnd")});
document.addEventListener("dragend",()=>{clearDrop();dragId="";document.body.classList.remove("dnd");document.querySelectorAll(".dragging").forEach(x=>x.classList.remove("dragging"))});
document.addEventListener("dragover",e=>{if(!dragId)return;const t=e.target.closest("#side .it[data-sel],#side .grp[data-grp]");if(!t)return;e.preventDefault();e.dataTransfer.dropEffect="move";clearDrop();if(t.classList.contains("grp"))t.classList.add("drop-into");else if(t.dataset.sel!==dragId){const r=t.getBoundingClientRect();t.classList.add(e.clientY<r.top+r.height/2?"drop-before":"drop-after")}});
document.addEventListener("drop",e=>{if(!dragId)return;const t=e.target.closest("#side .it[data-sel],#side .grp[data-grp]");if(!t)return;e.preventDefault();const id=dragId;dragId="";clearDrop();
 if(t.classList.contains("grp"))return dropAgent(id,t.dataset.grp,{});
 if(t.dataset.sel===id)return;const r=t.getBoundingClientRect();dropAgent(id,groupName(S.find(x=>x.id===t.dataset.sel)),{target:t.dataset.sel,after:e.clientY>=r.top+r.height/2})});
/* Dropping on Pinned pins, out of Pinned unpins, into Closed closes, out of Closed reopens. The rest only changes the order. */
function dropAgent(id,gname,where){const s=S.find(x=>x.id===id);if(!s)return;
 if(gname==="Closed"){if(!s.hidden){s.hidden=true;post("api/hide",{id,hidden:true})}}
 else{if(s.hidden){s.hidden=false;post("api/hide",{id,hidden:false})}
  // in the other group-by views a drop only reorders, it never pins or unpins
  if(gby==="status"){if(gname==="Pinned"&&!s.pinned){s.pinned=true;post("api/pin",{id,pinned:true})}
  else if(gname!=="Pinned"&&s.pinned){s.pinned=false;post("api/pin",{id,pinned:false})}}}
 const flat=[];for(const g of GROUPS)for(const x of ordSort(S.filter(g[1])))flat.push(x.id);
 flat.splice(flat.indexOf(id),1);
 let at;if(where.target)at=flat.indexOf(where.target)+(where.after?1:0);else{const first=flat.findIndex(x=>groupName(S.find(y=>y.id===x))===gname);at=first<0?flat.length:first}
 flat.splice(at,0,id);ORDER=flat;movedId=id;post("api/order",{ids:flat});render();
 toast(gname==="Pinned"?"Pinned":gname==="Closed"?"Closed":"Moved")}
let PRC={},prT=0,prEl=null;
function prIcon(st){return st==="MERGED"?ico('<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M6 8v6a4 4 0 0 0 4 4h6M13 11l5 5"/>'):st==="CLOSED"?ico('<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'):ico('<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="M6 8v8M18 16V9a3 3 0 0 0-3-3h-3"/>')}
/* Activity: what Claude Code, Codex and T3 Code show about a running agent: its plan, subagents, background
   commands, hooks and permission mode. Chips sit in the header and the sidebar; hover, focus or click one for detail. */
const MODE={default:["Supervised","#a1a1b3"],acceptEdits:["Auto-accept edits","#38bdf8"],auto:["Auto","#a78bfa"],plan:["Plan","#2dd4bf"],bypassPermissions:["Full access","#f87171"]};
const AIC={plan:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2"/><circle cx="5" cy="18" r="1"/>',agents:'<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6 8v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8M12 12v4"/>',bg:'<path d="M4 17l6-6-6-6M12 19h8"/>',hooks:'<path d="M7 4v9a5 5 0 0 0 10 0v-2"/><path d="M14 8l3 3 3-3"/>',mode:'<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>'};
function planStat(s){const p=s.plan||[];return{done:p.filter(x=>x.status==="completed").length,all:p.length,now:p.find(x=>x.status==="in_progress")}}
function ring(f,c){const r=7,l=2*Math.PI*r;return H("svg",{class:"ring",viewBox:"0 0 18 18",width:"14",height:"14"},H("circle",{cx:"9",cy:"9",r,fill:"none",stroke:"rgba(255,255,255,.12)","stroke-width":"2.5"}),H("circle",{class:"rf",cx:"9",cy:"9",r,fill:"none",stroke:c,"stroke-width":"2.5","stroke-linecap":"round","stroke-dasharray":l.toFixed(1),style:"--off:"+(l*(1-f)).toFixed(1),transform:"rotate(-90 9 9)"}))}
function rowAct(s){const ps=planStat(s),ra=(s.agents||[]).filter(a=>!a.done).length;return H(Frag,null,
 s.awaiting?H("span",{class:"ach need","data-pop":"work","data-sid":s.id,"aria-label":"Needs your answer"},H("i"),"Needs you"):null,
 ps.all?H("span",{class:"ach"+(ps.now?" live":""),"data-pop":"plan","data-sid":s.id,"aria-label":"Plan: "+ps.done+" of "+ps.all+" done"},ring(ps.done/ps.all,"#6ee7a0"),ps.done+"/"+ps.all):null,
 ra?H("span",{class:"ach live","data-pop":"agents","data-sid":s.id,"aria-label":ra+" subagents running"},ico(AIC.agents),ra):null)}
function ctxInfo(s){const used=s.context||0,win=(s.ctxPeak||0)>200000||/\[1m\]/i.test(s.model||"")?1000000:200000;return{used,win,f:Math.min(1,used/win)}}
function ctxColor(f){return f>=.85?"#f43f5e":f>=.6?"#fbbf24":"#6ee7a0"}
function fileStats(s){const m=new Map();for(const e of s.edits||[]){const o=m.get(e.file)||{file:e.file,add:0,del:0,n:0,at:0};o.add+=e.add||0;o.del+=e.del||0;o.n++;o.at=Math.max(o.at,e.at);m.set(e.file,o)}return[...m.values()].sort((a,b)=>b.at-a.at)}
function clock(ms){const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0")}
function workVerb(s){const d=s.doing||"";return /^Ran .*(bun test|npm test|vitest|jest|pytest|go test|cargo test)/.test(d)?"Testing":/^Read/.test(d)?"Reading":/^Edited/.test(d)?"Editing":/^Searched/.test(d)?"Searching":"Working"}
function limFor(s){return s.limited?L.sessionTokens:0}
function actChips(s){const fs=fileStats(s),ps=planStat(s),ra=(s.agents||[]).filter(a=>!a.done).length,m=MODE[(s.tune&&s.tune.mode)||s.mode],c=s.context?ctxInfo(s):null,A=(cls,pop,...kids)=>H("span",{class:"mc act"+cls,"data-pop":pop,"data-sid":s.id},...kids);
 return [
 state(s)==="g"&&s.asked&&!s.awaiting?H("span",{key:"w",class:"mc act work","data-pop":"work","data-sid":s.id},H("i",{class:"spin"}),H("b",null,workVerb(s)),H("span",{"data-since":s.asked},clock(Date.now()-s.asked))):null,
 s.awaiting?H("span",{key:"n",class:"mc act need","data-pop":"work","data-sid":s.id},H("i"),"Needs your answer"):null,
 c?H("span",{key:"c",class:"mc act","data-pop":"ctx","data-sid":s.id},ring(c.f,ctxColor(c.f)),"Context "+Math.round(c.f*100)+"%"):null,
 fs.length||s.diff?H("span",{key:"f",class:"mc act","data-pop":"changes","data-sid":s.id},ico(IC.files),H("b",{class:"dadd"},"+"+(s.diff?s.diff.add:fs.reduce((t,x)=>t+x.add,0))),H("b",{class:"ddel"},"−"+(s.diff?s.diff.del:fs.reduce((t,x)=>t+x.del,0))),fs.length?" "+fs.length+" file"+(fs.length>1?"s":""):""):null,
 ps.all?H("span",{key:"p",class:"mc act"+(ps.now?" live":""),"data-pop":"plan","data-sid":s.id},ring(ps.done/ps.all,"#6ee7a0"),"Plan "+ps.done+"/"+ps.all):null,
 s.agents&&s.agents.length?H("span",{key:"a",class:"mc act"+(ra?" live":""),"data-pop":"agents","data-sid":s.id},ico(AIC.agents),ra?ra+" running":s.agents.length+" subagents"):null,
 s.bg&&s.bg.length?H("span",{key:"b",class:"mc act","data-pop":"bg","data-sid":s.id},ico(AIC.bg),s.bg.length+" background"):null,
 s.hooks&&s.hooks.runs?H("span",{key:"h",class:"mc act"+(s.hooks.errors?" bad":""),"data-pop":"hooks","data-sid":s.id},ico(AIC.hooks),"Hooks "+s.hooks.runs+(s.hooks.errors?" · "+s.hooks.errors+" failed":"")):null,
 m&&s.agent==="claude"?H("span",{key:"m",class:"mc act mode","data-pop":"mode","data-sid":s.id,style:"--mc:"+m[1]},ico(AIC.mode),m[0]):null].filter(Boolean)}
function popView(kind,s){const ago2=t=>ago(Date.now()-t);
 if(kind==="ctx"){const c=ctxInfo(s);return H(Frag,null,H("div",{class:"prh"},ring(c.f,ctxColor(c.f)),H("span",null,"Context window"),H("em",null,kt(c.used)+" of "+kt(c.win))),H("div",{class:"pbar"},H("i",{style:"width:"+(c.f*100).toFixed(1)+"%;background:"+ctxColor(c.f)})),H("div",{class:"hstat"},H("div",null,H("b",null,Math.round(c.f*100)+"%"),"full"),H("div",null,H("b",null,s.compacts||0),"compactions")),H("p",{class:"pnote"},c.f>=.85?["Nearly full: Claude Code will compact soon. Send ",H("code",null,"/compact")," to do it now, or start a fresh session."]:c.f>=.6?"Filling up. A focused next task keeps it lean.":"Plenty of room."))}
 if(kind==="changes"){const fs=fileStats(s);return H(Frag,null,H("div",{class:"prh"},Ic(IC.files),H("span",null,"Changes"),H("em",null,fs.length+" files · click to copy a path")),H("div",{class:"alist"},fs.slice(0,12).map((f,i)=>H("div",{key:f.file,class:"ai fch",style:"--i:"+i,"data-ctext":f.file},H("span",null,f.file.split("/").pop(),H("small",null,f.file.split("/").slice(-3,-1).join("/")+" · "+f.n+" edit"+(f.n>1?"s":""))),H("em",null,H("b",{class:"dadd"},"+"+f.add)," ",H("b",{class:"ddel"},"−"+f.del)),H("i",{class:"dbar",style:"--a:"+f.add+";--d:"+f.del})))))}
 if(kind==="work"){const last=(s.feed||[]).filter(m=>m.who==="you").pop();return H(Frag,null,H("div",{class:"prh"},H("i",{class:"spin"}),H("span",null,s.awaiting?"Waiting for you":"Working"),H("em",null,s.asked?"since "+clock(Date.now()-s.asked)+" ago":"")),H("p",{class:"pnote"},s.awaiting?"It asked a question. Pick an answer in the chat or press ⌘ Enter.":["Doing: ",H("b",null,s.doing||"thinking")]),last?H("p",{class:"pnote"},"Your last message: “"+last.text.slice(0,140)+"”"):null)}
 if(kind==="plan"){const ps=planStat(s);return H(Frag,null,H("div",{class:"bowl","data-bowl":s.id,title:"Click to roll again"}),H("div",{class:"prh"},Ic(AIC.plan),H("span",null,"Plan"),H("em",null,ps.done+" of "+ps.all+" done")),H("div",{class:"pbar"},H("i",{style:"width:"+(ps.all?ps.done/ps.all*100:0)+"%"})),H("ol",{class:"plist"},(s.plan||[]).map((x,i)=>H("li",{key:i,class:x.status,style:"--i:"+i},H("b"),x.text))))}
 if(kind==="agents")return H(Frag,null,H("div",{class:"prh"},Ic(AIC.agents),H("span",null,"Subagents"),H("em",null,(s.agents||[]).filter(a=>!a.done).length+" running")),H("div",{class:"alist"},(s.agents||[]).slice().reverse().map((a,i)=>H("div",{key:i,class:"ai"+(a.done?"":" run"),style:"--i:"+i},H("i"),H("span",null,a.what,H("small",null,a.kind+" · "+ago2(a.at))),H("em",null,a.done?"done":"running")))));
 if(kind==="bg")return H(Frag,null,H("div",{class:"prh"},Ic(AIC.bg),H("span",null,"Background commands"),H("em",null,"started by the agent")),H("div",{class:"alist"},(s.bg||[]).slice().reverse().map((b,i)=>H("div",{key:i,class:"ai",style:"--i:"+i},H("i"),H("span",null,b.what,H("small",null,ago2(b.at)))))));
 if(kind==="hooks"){const h=s.hooks||{runs:0,errors:0};return H(Frag,null,H("div",{class:"prh"},Ic(AIC.hooks),H("span",null,"Hooks"),H("em",null,"after each turn")),H("div",{class:"hstat"},H("div",null,H("b",null,h.runs),"runs"),H("div",h.errors?{class:"bad"}:null,H("b",null,h.errors),"with errors")),h.last?H("p",{class:"pnote"},"Last hook: ",H("code",null,h.last)):null)}
 if(kind==="mode"){const cur=(s.tune&&s.tune.mode)||"";return H(Frag,null,H("div",{class:"prh"},Ic(AIC.mode),H("span",null,"Permissions"),H("em",null,(MODE[s.mode]||["unknown"])[0]+" in the session")),H("p",{class:"pnote"},"For messages you send from the board:"),H("div",{class:"mlist"},[["","Same as the session ("+((MODE[s.mode&&s.mode!=="plan"&&s.mode!=="default"?s.mode:"acceptEdits"]||MODE.acceptEdits)[0])+")"],["default","Supervised"],["acceptEdits","Auto-accept edits"],["auto","Auto"],["bypassPermissions","Full access"]].map(([k,l])=>H("span",{key:k,class:"mopt"+(k===cur?" on":""),"data-setmode":k,style:"--mc:"+((MODE[k]||MODE.acceptEdits)[1])},H("i"),l))))}
 return null}
/* Plan bowling: the agent's own mascot rolls down a 3D lane at its plan's tasks; finished tasks fall. three.js loads
   from cdnjs the first time a plan popover opens, and the scene stops when the popover closes. */
let THREEP=null;const BOWL={};
function three(){return THREEP||(THREEP=new Promise((ok,no)=>{if(window.THREE)return ok(window.THREE);const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";sc.onload=()=>ok(window.THREE);sc.onerror=()=>{THREEP=null;no()};document.head.appendChild(sc)}))}
function mascotTex(f,T){const c=document.createElement("canvas");c.width=c.height=512;const t=new T.CanvasTexture(c);const defs=(document.querySelector("svg defs")||{}).innerHTML||"";const img=new Image();img.onload=()=>{c.getContext("2d").drawImage(img,0,0,512,512);t.needsUpdate=true};img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="'+vb(f)+'"><defs>'+defs+"</defs>"+SH[f.shape](f.color)+EY[f.eyes]+(XT[f.extra]||"")+"</svg>");return t}
async function bowl(el,s0){const T=await three();if(!el.isConnected)return;const cur=()=>S.find(x=>x.id===s0.id)||s0;const w=el.clientWidth||360,h=210;
 const R=new T.WebGLRenderer({antialias:true,alpha:true});R.setSize(w,h);R.setPixelRatio(Math.min(2,devicePixelRatio));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;el.appendChild(R.domElement);
 /* The ball is the board's own animated mascot (same element as the sidebar: blink, bob, wiggle), laid over the 3D scene. */
 const ov=document.createElement("div");ov.className="bball";pRender(face(cur(),64),ov);el.appendChild(ov);const res=document.createElement("div");res.className="bres";el.appendChild(res);
 const SC=new T.Scene();SC.fog=new T.Fog(0x0e0e14,16,34);const C=new T.PerspectiveCamera(38,w/h,.1,80);
 SC.add(new T.HemisphereLight(0xfff6e8,0x2a1d12,.55));
 const key=new T.SpotLight(0xfff1dc,1.15,40,.42,.6);key.position.set(0,8,-20);key.target.position.set(0,0,-26);key.castShadow=true;key.shadow.mapSize.set(1024,1024);SC.add(key,key.target);
 const fill=new T.PointLight(0xffe2c0,.5,18);fill.position.set(0,3,0);SC.add(fill);
 const wc=document.createElement("canvas");wc.width=256;wc.height=1024;const x=wc.getContext("2d");for(let i=0;i<16;i++){x.fillStyle="hsl("+(28+i%3*4)+",48%,"+(50+(i*37%8))+"%)";x.fillRect(i*16,0,16,1024);x.fillStyle="rgba(0,0,0,.12)";x.fillRect(i*16,0,1,1024)}
 x.fillStyle="#3a2412";for(let k=-3;k<=3;k++){const ax=128+k*22,ay=640+Math.abs(k)*20;x.beginPath();x.moveTo(ax,ay-14);x.lineTo(ax-6,ay+8);x.lineTo(ax+6,ay+8);x.fill()}
 const wt=new T.CanvasTexture(wc);wt.anisotropy=8;
 const lane=new T.Mesh(new T.PlaneGeometry(3,40),new T.MeshStandardMaterial({map:wt,roughness:.12,metalness:.15}));lane.rotation.x=-Math.PI/2;lane.position.z=-12;lane.receiveShadow=true;SC.add(lane);
 const deck=new T.Mesh(new T.PlaneGeometry(3,4),new T.MeshStandardMaterial({color:0xb08a58,roughness:.35}));deck.rotation.x=-Math.PI/2;deck.position.set(0,.002,-26.6);deck.receiveShadow=true;SC.add(deck);
 const gm=new T.MeshStandardMaterial({color:0x17171d,roughness:.5});[-1.85,1.85].forEach(gx=>{const g=new T.Mesh(new T.CylinderGeometry(.35,.35,40,16,1,true,0,Math.PI),gm);g.rotation.x=Math.PI/2;g.rotation.z=gx<0?Math.PI/2:-Math.PI/2;g.position.set(gx,0,-12);SC.add(g)});
 const pit=new T.Mesh(new T.PlaneGeometry(5,3),new T.MeshStandardMaterial({color:0x08080b}));pit.position.set(0,1.2,-29.2);SC.add(pit);
 const pg=new T.LatheGeometry([[0,0],[.19,.02],[.27,.25],[.26,.55],[.17,.85],[.11,1.05],[.13,1.25],[.12,1.4],[.06,1.5],[0,1.52]].map(a=>new T.Vector2(a[0],a[1])),28),pm=new T.MeshStandardMaterial({color:0xf8f6f0,roughness:.18,metalness:.05}),sm=new T.MeshStandardMaterial({color:0xd63a3a,roughness:.3});
 const SP=[[0,0],[-.32,-.55],[.32,-.55],[-.64,-1.1],[0,-1.1],[.64,-1.1],[-.96,-1.65],[-.32,-1.65],[.32,-1.65],[.96,-1.65]];
 const lab=t=>{const c=document.createElement("canvas");c.width=320;c.height=72;const g=c.getContext("2d");g.fillStyle="rgba(12,12,18,.82)";g.beginPath();g.roundRect?g.roundRect(0,0,320,72,18):g.rect(0,0,320,72);g.fill();g.fillStyle="#fff";g.font="600 32px -apple-system,system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(t.length>16?t.slice(0,15)+"…":t,160,38);const m=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));m.scale.set(1.15,.26,1);return m};
 let pins=[],shadow,st,bp=new T.Vector3();
 const setup=()=>{pins.forEach(q=>SC.remove(q.g));if(shadow)SC.remove(shadow);pins=[];const plan=(cur().plan||[]).slice(0,10);
  plan.forEach((t,i)=>{const g=new T.Group();const m=new T.Mesh(pg,pm);m.castShadow=true;g.add(m);const sb=new T.Mesh(new T.CylinderGeometry(.115,.12,.07,24),sm);sb.position.y=1.12;g.add(sb);const l=lab(t.text);l.position.y=2.0;SC.add(l);g.position.set(SP[i][0],0,-26+SP[i][1]);SC.add(g);
   pins.push({g,l,home:g.position.clone(),done:t.status==="completed",state:0,ang:0,av:0,axis:new T.Vector3(1,0,0),slide:new T.Vector3(),q0:new T.Quaternion()})});
  shadow=new T.Mesh(new T.CircleGeometry(.45,32),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.4,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.005;SC.add(shadow);
  const done=plan.filter(t=>t.status==="completed").length;st={t:0,z:2,x:.45,v:0,hit:-9,roll:true,all:plan.length>0&&done===plan.length,done,total:plan.length,end:0};BOWL[s0.id]=planStat(cur()).done;res.className="bres";res.textContent=""};
 /* A pin tips from its base, away from what hit it, slides a little and lies down; while falling it can knock a finished neighbour. */
 const knock=(q,fx,fz,power)=>{if(q.state||!q.done)return;const d=new T.Vector3(fx,0,fz);if(d.lengthSq()<1e-4)d.set(0,0,-1);d.normalize();q.axis.set(-d.z,0,d.x);q.state=1;q.av=2.5+power*3;q.slide.copy(d).multiplyScalar(.6+power*.8);q.q0.copy(q.g.quaternion)};
 setup();el.addEventListener("click",e=>{e.stopPropagation();setup()});
 const clock=new T.Clock(),qx=new T.Quaternion(),cam=new T.Vector3(0,1.5,5.5),look=new T.Vector3(0,.4,-4);C.position.copy(cam);
 /* Physics runs in fixed 1/120 s steps on real elapsed time, so a slow or throttled window shows the same roll and never
    lets the ball pass through a pin. */
 const step=dt=>{st.t+=dt;
  if(planStat(cur()).done>(BOWL[s0.id]||0))setup();
  if(st.roll){st.v=Math.min(13,st.v+30*dt);st.z-=st.v*dt;const k=Math.min(1,(2-st.z)/28);st.x=.45-Math.pow(k,2.2)*.45;
   pins.forEach(q=>{if(q.state||!q.done)return;const dx=q.g.position.x-st.x,dz=q.g.position.z-st.z;const dist=Math.hypot(dx,dz);if(dist<.72||(st.all&&st.z<q.g.position.z+.3)){knock(q,dx*.6,-1,1);st.hit=st.t;st.v*=.93}});
   if(st.z<-28.6){st.roll=false;st.end=st.t}}
  bp.set(st.x,.42,st.z);shadow.position.set(st.x,.005,st.z);shadow.visible=st.z>-28.4;
  pins.forEach(q=>{if(q.state!==1)return;q.ang=Math.min(Math.PI/2,q.ang+q.av*dt);q.av+=7*dt;qx.setFromAxisAngle(q.axis,q.ang);q.g.quaternion.copy(qx).multiply(q.q0);q.g.position.addScaledVector(q.slide,dt);q.slide.multiplyScalar(.92);
   const tip=new T.Vector3(0,1.4,0).applyQuaternion(q.g.quaternion).add(q.g.position);pins.forEach(o=>{if(o!==q&&!o.state&&o.done&&Math.hypot(o.g.position.x-tip.x,o.g.position.z-tip.z)<.32)knock(o,o.g.position.x-q.g.position.x,o.g.position.z-q.g.position.z,.6)});
   if(q.ang>=Math.PI/2-1e-3){q.state=2;q.l.material.opacity=.35}});
  pins.forEach(q=>{q.l.position.set(q.g.position.x,q.state?.55:2.0,q.g.position.z)});
  if(!st.roll&&st.end&&!res.textContent){const down=pins.filter(q=>q.state).length;res.textContent=st.all?"Strike! Plan done":down+" of "+st.total+" done";res.className="bres on"+(st.all?" strike":"")}
  const follow=st.roll?Math.max(-21,st.z+5.2):-20;cam.set(0,st.roll?1.35:2.6,follow);C.position.lerp(cam,1-Math.pow(st.roll?.0006:.04,dt));look.set(0,st.roll?.35:.55,st.roll?Math.max(-27,st.z-8):-26.6);C.lookAt(look);
 };
 (function tick(){if(!el.isConnected){R.dispose();return}let left=Math.min(.5,clock.getDelta());while(left>1e-6){const d=Math.min(1/120,left);step(d);left-=d}
  R.render(SC,C);
  const pp=bp.clone().project(C),sx=(pp.x+1)/2*w,sy=(1-pp.y)/2*h,dist=C.position.distanceTo(bp),size=Math.max(10,Math.min(90,70*4.2/dist)),sq=1+Math.max(0,.18-(st.t-st.hit))*1.4;
  ov.style.opacity=st.z<-28.4?"0":"1";ov.style.transform="translate("+(sx-size/2)+"px,"+(sy-size*.62)+"px) scale("+(size/64)+") scale("+sq+","+(1/sq)+") rotate("+(-(2-st.z)*38)+"deg)";
  requestAnimationFrame(tick)})()}
let apEl=null,apT=0;
function showAct(chip){hideAct();const s=S.find(x=>x.id===chip.dataset.sid);if(!s)return;const v=popView(chip.dataset.pop,s);if(!v)return;const p=document.createElement("div");p.className="prpop apop";p._chip=chip;pRender(v,p);p.addEventListener("mouseenter",()=>clearTimeout(apT));
 // A bowling lane takes a couple of seconds to roll; losing the hover for a moment used to close it before any
 // pin fell. While it is playing, only a click elsewhere, the chip again, or Escape closes it.
 p.addEventListener("mouseleave",()=>{if(p.querySelector(".bowl canvas"))return;apT=setTimeout(hideAct,250)});
 p.addEventListener("click",e=>{const o=e.target.closest("[data-setmode]");if(!o)return;e.stopPropagation();tune(s,{mode:o.dataset.setmode}).then(r=>{if(r&&r.error)return;toast("Board messages to "+s.role+" run in "+(o.dataset.setmode?MODE[o.dataset.setmode][0]:"the session's own mode"));last="";render();hideAct()})});
 document.body.appendChild(p);placeBelow(p,chip);apEl=p;const bw=p.querySelector("[data-bowl]");if(bw)bowl(bw,s).then(()=>{if(p.isConnected)placeBelow(p,chip)}).catch(()=>bw.remove())}
function hideAct(){if(apEl){apEl.remove();apEl=null}}
document.addEventListener("mouseover",e=>{const c=e.target.closest&&e.target.closest("[data-pop]");if(c){clearTimeout(apT);if(!apEl||apEl._chip!==c)apT=setTimeout(()=>showAct(c),120)}else if(apEl&&!e.target.closest(".apop")&&!apEl.querySelector(".bowl canvas")){clearTimeout(apT);apT=setTimeout(hideAct,250)}});
document.addEventListener("focusin",e=>{const c=e.target.closest&&e.target.closest("[data-pop]");if(c)showAct(c)});
document.addEventListener("click",e=>{const c=e.target.closest("[data-pop]");if(c){e.stopPropagation();if(apEl&&apEl._chip===c)hideAct();else showAct(c)}},true);
document.addEventListener("click",e=>{if(apEl&&!e.target.closest(".apop")&&!e.target.closest("[data-pop]"))hideAct()});
/* Accessibility: every clickable chip, row and option works from the keyboard and is announced as a button. */
const CLICKABLE='[data-act],[data-sel],[data-opt],[data-pick],[data-gby],[data-qnow],[data-qdrop],[data-col],[data-prs],[data-pop],[data-mpick],[data-ctext],[data-face],[data-setmode],[data-effort],[data-think]';
function a11y(root){root.querySelectorAll(CLICKABLE).forEach(el=>{if(el.matches("button,a,input,textarea,select"))return;if(!el.hasAttribute("tabindex"))el.tabIndex=0;if(!el.hasAttribute("role"))el.setAttribute("role","button");if(!el.hasAttribute("aria-label")){const l=el.getAttribute("title")||(el.dataset.face?((S.find(x=>x.id===el.dataset.face)||{}).role||"Agent")+" agent":"");if(l)el.setAttribute("aria-label",l)}});
 root.querySelectorAll(".it[data-sel]").forEach(el=>el.setAttribute("aria-current",el.classList.contains("sel")?"true":"false"))}
new MutationObserver(()=>a11y(document.body)).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener("keydown",e=>{const t=e.target;if((e.key==="Enter"||e.key===" ")&&t&&t.getAttribute&&t.getAttribute("role")==="button"&&!t.matches("button,a,input,textarea,select")){e.preventDefault();t.click()}});
/* Shortcuts: ? lists them, Alt+Up/Down moves between agents, / jumps to the message box, Esc closes popovers. */
function goAgent(d){const ids=[...document.querySelectorAll("#side .it[data-sel]")].map(x=>x.dataset.sel);if(!ids.length)return;const i=ids.indexOf(sel);const n=ids[(i+d+ids.length)%ids.length];const row=document.querySelector('#side .it[data-sel="'+n+'"]');if(row){row.click();row.focus()}}
function showKeys(){let k=$("keys");if(k){k.remove();return}k=document.createElement("div");k.id="keys";k.className="keys";k.setAttribute("role","dialog");k.setAttribute("aria-label","Keyboard shortcuts");
 pRender(H("div",{class:"kbox"},H("h3",null,"Keyboard shortcuts"),[["?","Show or hide this list"],["⌘ K","Jump to any agent or action"],["⌥ ↑ / ⌥ ↓","Previous or next agent"],["/","Write a message"],["Enter","Send (or queue while the agent is busy)"],["⌘ Enter","Pick the highlighted answer"],["↑ in the message box","Your earlier messages"],["Tab, then Enter","Use any chip, row or button"],["Esc","Close popovers and dialogs"]].map(([a,b])=>H("div",{key:a},H("kbd",null,a),H("span",null,b))),H("p",null,"Every chip with a dot or ring opens details on hover, focus or click.")),k);
 k.addEventListener("click",e=>{if(e.target===k)k.remove()});document.body.appendChild(k)}
document.addEventListener("keydown",e=>{const typing=e.target&&e.target.matches&&e.target.matches("input,textarea,[contenteditable]");
 if(e.key==="Escape"){hideAct();const k=$("keys");if(k)k.remove()}
 if(e.altKey&&(e.key==="ArrowUp"||e.key==="ArrowDown")&&(!typing||e.target.id==="msg")){e.preventDefault();goAgent(e.key==="ArrowUp"?-1:1);return}
 if(typing||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==="?"){e.preventDefault();showKeys()}else if(e.key==="/"){const m=$("msg");if(m){e.preventDefault();m.focus()}}});
setInterval(()=>{document.querySelectorAll("[data-since]").forEach(e=>{e.textContent=clock(Date.now()-Number(e.dataset.since))})},1000);
/* ⌘K: jump to any agent or action by typing a few letters. */
function palItems(){const acts=[["New session",()=>document.querySelector('[data-act="newopen"]')?.click()],["Keyboard shortcuts",()=>showKeys()],["Rate the board (UMUX-Lite)",()=>showUmux(document.querySelector(".umux")||document.body)]].concat(GBY.map(([k,l])=>["Group by "+l,()=>{gby=k;try{localStorage.setItem("rma-group",k)}catch(_){}last="";render()}]));
 return S.filter(s=>!s.hidden).map(s=>({label:s.title||"Untitled",sub:s.role+" · "+(s.branch||s.cwd.split("/").pop()),face:s.face,run:()=>{sel=s.id;try{localStorage.setItem("rma-sel",sel)}catch(_){}kChat();first=true;render()}})).concat(acts.map(([l,f])=>({label:l,sub:"Action",run:f})))}
function fuzzy(q,t){q=q.toLowerCase();t=t.toLowerCase();let i=0;for(const ch of t)if(ch===q[i])i++;return i===q.length}
function PalList({items,hi}){return items.length?items.map((x,j)=>H("div",{key:j,class:"pi"+(j===hi?" on":""),role:"option","aria-selected":String(j===hi),"data-pi":j,style:"--i:"+j},x.face?mini(x.face,22):H("span",{class:"pk"},Ic(IC.star)),H("span",null,x.label,H("small",null,x.sub)))):H("div",{class:"pre"},"Nothing matches.")}
function showPal(){let el=$("pal");if(el){el.remove();return}el=document.createElement("div");el.id="pal";el.className="keys";el.setAttribute("role","dialog");el.setAttribute("aria-label","Command palette");
 pRender(H("div",{class:"kbox pal"},H("input",{id:"palIn",placeholder:"Jump to an agent or action…",autocomplete:"off","aria-label":"Search agents and actions"}),H("div",{class:"pal-l",id:"palList",role:"listbox"})),el);document.body.appendChild(el);let hi=0,items=[];
 const draw=()=>{const q=$("palIn").value.trim();items=palItems().filter(x=>!q||fuzzy(q,x.label+" "+x.sub)).slice(0,9);hi=Math.min(hi,Math.max(0,items.length-1));pRender(H(PalList,{items,hi}),$("palList"))};
 const go=i=>{const x=items[i];el.remove();if(x)x.run()};
 el.addEventListener("click",e=>{if(e.target===el){el.remove();return}const it=e.target.closest("[data-pi]");if(it)go(+it.dataset.pi)});
 el.addEventListener("mousemove",e=>{const it=e.target.closest("[data-pi]");if(it&&+it.dataset.pi!==hi){hi=+it.dataset.pi;draw()}});
 $("palIn").addEventListener("input",()=>{hi=0;draw()});
 $("palIn").addEventListener("keydown",e=>{if(e.key==="ArrowDown"){e.preventDefault();hi=(hi+1)%Math.max(1,items.length);draw()}else if(e.key==="ArrowUp"){e.preventDefault();hi=(hi-1+items.length)%Math.max(1,items.length);draw()}else if(e.key==="Enter"){e.preventDefault();go(hi)}else if(e.key==="Escape"){el.remove()}});
 draw();$("palIn").focus()}
document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();showPal()}});
/* UMUX-Lite: the two standard questions on a 1-7 scale. Score = ((q1-1)+(q2-1))/12*100; SUS-equivalent = 0.65*score+22.9. */
let UM=null;const umScore=r=>((r.q1-1)+(r.q2-1))/12*100;
async function umuxLoad(){try{UM=(await fetch("api/umux").then(r=>r.json())).ratings||[]}catch(e){UM=[]}render()}
function umuxChip(){if(!UM)return H("span",{class:"umux","data-act":"umux"},ico(IC.star),"Rate the board");const last=UM[UM.length-1],due=!last||Date.now()-last.at>14*864e5;return H("span",{class:"umux"+(due?" due":""),"data-act":"umux",title:"UMUX-Lite: two questions, ten seconds"},ico(IC.star),last?"Usability "+Math.round(umScore(last))+"/100":"Rate the board")}
function UmuxScale({n,v}){return H(Frag,null,H("div",{class:"usc",role:"radiogroup"},[1,2,3,4,5,6,7].map(i=>H("span",{key:i,role:"radio","aria-checked":String(i===v),tabindex:"0",class:"uo"+(i===v?" on":"")+(i<=v?" fill":""),"data-uq":n,"data-uv":i,style:"--i:"+i},i))),H("div",{class:"uends"},H("span",null,"Strongly disagree"),H("span",null,"Strongly agree")))}
function UmuxAsk({q1,q2,avg}){return H(Frag,null,H("div",{class:"prh"},Ic(IC.star),H("span",null,"How is the board doing?"),H("em",null,"UMUX-Lite")),H("p",{class:"uq"},"This board’s capabilities meet my requirements."),H(UmuxScale,{n:1,v:q1}),H("p",{class:"uq"},"This board is easy to use."),H(UmuxScale,{n:2,v:q2}),H("div",{class:"ufoot"},avg!==null?H("span",null,"Average ",H("b",null,Math.round(avg))," from "+UM.length+" rating"+(UM.length>1?"s":"")):H("span",null,"Your first rating"),H("button",{class:"btn new usend",disabled:!(q1&&q2)},"Save")))}
function UmuxDone({sc}){return H(Frag,null,H("div",{class:"prh"},Ic(IC.star),H("span",null,"Thanks!"),H("em",null,"saved on this computer")),H("div",{class:"ures"},H("b",{"data-count":Math.round(sc)},"0"),H("span",null,"UMUX-Lite score"),H("small",null,"about "+Math.round(.65*sc+22.9)+" on the SUS scale"+(UM.length>1?" · average "+Math.round(UM.reduce((t,r)=>t+umScore(r),0)/UM.length):""))))}
function showUmux(chip){hideMenu();hideAct();const p=document.createElement("div");p.className="prpop apop umpop";let q1=0,q2=0;
 const avg=UM&&UM.length?UM.reduce((t,r)=>t+umScore(r),0)/UM.length:null;
 const draw=()=>pRender(H(UmuxAsk,{q1,q2,avg}),p);
 draw();p.addEventListener("click",async e=>{e.stopPropagation();const o=e.target.closest("[data-uq]");if(o){if(o.dataset.uq==="1")q1=+o.dataset.uv;else q2=+o.dataset.uv;draw();return}
  if(e.target.closest(".usend")&&q1&&q2){const r=await post("api/umux",{q1,q2});if(r.error){toast(r.error);return}UM=r.ratings;const sc=umScore({q1,q2});
   pRender(H(UmuxDone,{sc}),p);
   const n=p.querySelector("[data-count]"),t0=performance.now(),to=+n.dataset.count;const step=t=>{const k=Math.min(1,(t-t0)/700);n.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step);
   render();setTimeout(()=>p.remove(),2600)}});
 p.addEventListener("keydown",e=>{const o=e.target.closest("[data-uq]");if(o&&(e.key==="Enter"||e.key===" ")){e.preventDefault();o.click()}});
 document.body.appendChild(p);placeBelow(p,chip);apEl=p}
umuxLoad();
function placeBelow(p,el){const b=el.getBoundingClientRect(),r=p.getBoundingClientRect();p.style.left=Math.max(8,Math.min(b.left,innerWidth-r.width-8))+"px";p.style.top=Math.max(8,Math.min(b.bottom+6,innerHeight-r.height-8))+"px"}
function prLead(prs){const o=prs.filter(r=>r.state==="OPEN");return o[0]||prs[0]}
function prRow(s){const prs=s.prs||[];if(!prs.length)return null;const r=prLead(prs),st=String(r.state||"OPEN").toLowerCase(),k=st==="open"&&r.draft?"draft":st;return H("span",{class:"prc "+k,"data-prs":s.id,title:prs.length+" pull request"+(prs.length>1?"s":"")+" · "+(r.number?"#"+r.number+" ":"")+(r.draft?"draft":st)+(r.checks?" · checks "+r.checks:"")+(r.merge==="DIRTY"?" · conflicts":"")},prIcon(r.state),r.number?"#"+r.number:null,prs.length>1?H("em",null,"+"+(prs.length-1)):null,r.checks&&st==="open"?H("i",{class:"ck "+r.checks}):null,r.merge==="DIRTY"&&st==="open"?H("i",{class:"ck fail",title:"conflicts"}):null)}
function prSync(r){const w=[];if(r.draft)w.push("draft");if(r.checks)w.push({pass:"checks passed",fail:"checks failed",pending:"checks running"}[r.checks]);if(r.review)w.push({APPROVED:"approved",CHANGES_REQUESTED:"changes requested",REVIEW_REQUIRED:"review needed"}[r.review]||r.review.toLowerCase());if(r.merge&&String(r.state).toUpperCase()==="OPEN")w.push({CLEAN:"ready to merge",BLOCKED:"blocked",BEHIND:"behind base",DIRTY:"conflicts",UNSTABLE:"unstable checks",HAS_HOOKS:"ready to merge"}[r.merge]||r.merge.toLowerCase());return w.join(" \u00b7 ")}
function PrPop({s,d}){return H(Frag,null,H("div",{class:"prh"},Ic(IC.branch),H("span",null,"Pull requests"),H("em",null,s.branch||"")),H("div",{class:"prb"},d===null?[H("div",{class:"prsk"}),H("div",{class:"prsk"})]:d.error?H("div",{class:"pre"},d.error):d.prs.length?d.prs.map((r,i)=>H("a",{key:r.url,class:"prr "+String(r.state||"OPEN").toLowerCase(),style:"--i:"+i,href:r.url,target:"_blank",rel:"noopener noreferrer"},prIcon(r.state),H("span",{class:"prt"},H("b",null,r.number?"#"+r.number:"")," "+(r.title||"Pull request")),H("small",null,(r.repo||"")+(r.branch?" · "+r.branch:"")+(prSync(r)?" · "+prSync(r):"")),H("i",{class:"prs"},r.state||"OPEN"))):H("div",{class:"pre"},"No pull requests for this branch yet.")))}
function mountPop(cls,chip){const p=document.createElement("div");p.className=cls;p._chip=chip;document.body.appendChild(p);return p}
function drawPop(p,v){pRender(v,p);placeBelow(p,p._chip)}
function hidePrs(){if(prEl){prEl.remove();prEl=null}}
function schedHide(){clearTimeout(prT);prT=setTimeout(hidePrs,280)}
function showPrs(chip){hidePrs();const id=chip.dataset.prs,s=S.find(x=>x.id===id)||{};const p=mountPop("prpop",chip);prEl=p;
 const draw=d=>{if(prEl===p)drawPop(p,H(PrPop,{s,d}))};draw(null);p.addEventListener("mouseenter",()=>clearTimeout(prT));p.addEventListener("mouseleave",schedHide);
 const c=PRC[id];if(c&&Date.now()-c.at<30000){draw(c.d);return}
 fetch("api/prs?id="+encodeURIComponent(id)).then(r=>r.json()).then(d=>{PRC[id]={at:Date.now(),d};draw(d)}).catch(()=>draw({error:"Could not load pull requests."}))}
document.addEventListener("mouseover",e=>{const c=e.target.closest&&e.target.closest("[data-prs]");if(c){clearTimeout(prT);if(!prEl||prEl._chip!==c)prT=setTimeout(()=>showPrs(c),140)}else if(prEl&&!e.target.closest(".prpop"))schedHide()});
let lnEl=null,lnT=0,pvEl=null,pvT=0;const LNC={},PVC={};
function lnHost(u){try{return new URL(u).host.replace(/^www\\./,"")}catch{return u}}
function LinksPop({d}){return H(Frag,null,H("div",{class:"prh"},Ic(IC.link),H("span",null,"Links in this chat")),H("div",{class:"prb"},d===null?[H("div",{class:"prsk"}),H("div",{class:"prsk"})]:d.error?H("div",{class:"pre"},d.error):d.links.length?d.links.map((l,i)=>H("a",{key:l.url,class:"lnr",style:"--i:"+i,"data-lurl":l.url,href:l.url,target:"_blank",rel:"noopener noreferrer"},H("span",{class:"lnf"},lnHost(l.url).charAt(0).toUpperCase()),H("b",null,l.url.replace(/^https?:\\/\\/(www\\.)?/,"")),H("small",null,lnHost(l.url)+" · "+(l.who==="you"?"you":"agent")))):H("div",{class:"pre"},"No links in this chat yet.")))}
function hideLinks(){hidePv();if(lnEl){lnEl.remove();lnEl=null}}
function schedLn(){clearTimeout(lnT);lnT=setTimeout(hideLinks,280)}
function showLinks(chip){hideLinks();const id=chip.dataset.links;const p=mountPop("prpop lnpop",chip);lnEl=p;
 const draw=d=>{if(lnEl===p)drawPop(p,H(LinksPop,{d}))};draw(null);p.addEventListener("mouseenter",()=>clearTimeout(lnT));p.addEventListener("mouseleave",schedLn);
 const c=LNC[id];if(c&&Date.now()-c.at<15000){draw(c.d);return}
 fetch("api/links?id="+encodeURIComponent(id)).then(r=>r.json()).then(d=>{LNC[id]={at:Date.now(),d};draw(d)}).catch(()=>draw({error:"Could not load links."}))}
function hidePv(){clearTimeout(pvT);if(pvEl){pvEl.remove();pvEl=null}document.querySelectorAll(".lnr.on").forEach(x=>x.classList.remove("on"))}
function LinkPv({c,u}){if(c===null)return H("div",{class:"lbd"},H("em",null,lnHost(u)),H("div",{class:"prsk",style:"margin-top:6px"}));return H(Frag,null,c.image?H("div",{class:"lim",style:{backgroundImage:'url("'+c.image+'")'}}):null,H("div",{class:"lbd"},H("em",null,c.site||lnHost(c.url)),H("b",null,c.title||c.url),c.description?H("p",null,c.description):c.error?H("p",null,c.error):null))}
function placePv(pv,row){const b=row.getBoundingClientRect(),pop=lnEl.getBoundingClientRect(),w=pv.offsetWidth,h=pv.offsetHeight;let x=pop.right+8;if(x+w>innerWidth-8)x=pop.left-w-8;pv.style.left=Math.max(8,x)+"px";pv.style.top=Math.max(8,Math.min(b.top,innerHeight-h-8))+"px"}
function showPv(row){hidePv();row.classList.add("on");const u=row.dataset.lurl;const pv=document.createElement("div");pv.className="lnpv";pvEl=pv;
 const draw=c=>{if(pvEl!==pv)return;pRender(H(LinkPv,{c,u}),pv);placePv(pv,row)};
 document.body.appendChild(pv);draw(null);
 if(PVC[u]){draw(PVC[u]);return}
 fetch("api/preview?url="+encodeURIComponent(u)).then(r=>r.json()).then(c=>{PVC[u]=c;draw(c)}).catch(()=>draw({url:u,error:"Could not load this page."}))}
document.addEventListener("mouseover",e=>{if(!e.target.closest)return;const c=e.target.closest("[data-links]");if(c){clearTimeout(lnT);if(lnEl&&lnEl._chip.dataset.links===c.dataset.links){lnEl._chip=c;return}lnT=setTimeout(()=>showLinks(c),140);return}
 const row=e.target.closest("[data-lurl]");if(row){clearTimeout(pvT);if(!row.classList.contains("on"))pvT=setTimeout(()=>showPv(row),120);return}
 if(pvEl)hidePv();if(lnEl&&!e.target.closest(".lnpop"))schedLn()});
function ModelPick({s,cur}){return H(Frag,null,H("div",{class:"gcap",style:"margin:0 2px 5px;text-align:left"},"model for "+s.role),H("div",{class:"mls"},MODELS.map(([k,l,a,c])=>H("span",{key:k,class:"ml"+(k===cur?" on":""),"data-pick":k,style:"--c:"+c},l))),H("div",{class:"mnote"},s.viaApp!==false?[H("b",null,"Board messages only.")," This session runs in the Claude app, which keeps its own model. After you pick, paste the copied ",H("code",null,"/model")," command there to switch it."]:"Every message you send from the board to this agent uses it."))}
function showModelPick(el,s){hideMenu();const cur=(s.tune&&s.tune.model)||"";const m=document.createElement("div");m.className="cmenu mpop gx";
 pRender(H(ModelPick,{s,cur}),m);
 m.addEventListener("click",e=>{e.stopPropagation();const p=e.target.closest("[data-pick]");if(!p)return;const k=p.dataset.pick;hideMenu();tune(s,{model:k}).then(r=>{if(r.error)return;render();if(k)navigator.clipboard?.writeText("/model "+k).catch(()=>{});toast(!k?"Model back to automatic":s.viaApp!==false?"Board messages now use "+k.toUpperCase()+". The Claude app keeps its model: paste /model "+k+" there (copied)":k.toUpperCase()+" is set for your next message. Copied /model "+k)})});
 document.body.appendChild(m);const b=el.getBoundingClientRect(),r=m.getBoundingClientRect();m.style.left=Math.max(8,Math.min(b.left,innerWidth-r.width-8))+"px";m.style.top=Math.max(8,Math.min(b.bottom+6,innerHeight-r.height-8))+"px";MENU={el:m,items:[],sid:s.id}}
function optsHtml(o){return H("div",{class:"opts"},o.recap?H("div",{class:"orec",dangerouslySetInnerHTML:{__html:renderMarkdown(o.recap)}}):null,o.ask?H("div",{class:"oask"},o.ask):null,H("div",{class:"obtns"},o.labels.map((l,i)=>H("span",{key:l,class:"obtn"+(i===0?" first":""),"data-opt":l},l,i===0?H("kbd",null,"⌘↵"):null))))}
async function answer(label){const s=S.find(x=>x.id===sel);if(!s)return;const r=await post("api/send",{id:s.id,text:label}).catch(()=>({error:"The board is not answering."}));if(r.error){toast(r.error);return}
 document.querySelectorAll("#feed .obtn").forEach(b=>{b.classList.add("done");if(b.dataset.opt===label)b.classList.add("picked")});s.sending=true;toast("Sent: "+label);last=""}
/**
 * A long reply collapses to its first 2 lines and last 2 lines, with a "Show N more lines" bar between them (click
 * anywhere on the message, same as the chevron fold, to read the rest). 4 lines or fewer render in full: there is
 * nothing useful to hide. The head and tail are rendered through the same markdown renderer as a best-effort
 * preview; the full reply underneath, shown once opened, is always rendered in full and exact.
 */
function richHtml(m){
 if(!m.text)return null;
 const lines=m.text.split("\\n"),longCls=m.text.length>9000?" long":"",md=x=>({dangerouslySetInnerHTML:{__html:renderMarkdown(x)}});
 if(lines.length<=4)return H("div",Object.assign({class:"rich"+longCls},md(m.text)));
 const head=lines.slice(0,2).join("\\n"),tail=lines.slice(-2).join("\\n"),hidden=lines.length-4;
 return H(Frag,null,H("div",{class:"rich-prev"},H("div",Object.assign({class:"rich"},md(head))),H("div",{class:"rp-more",title:"Show the whole reply"},"⋯ "+hidden+" more line"+(hidden===1?"":"s")+" · Show"),H("div",Object.assign({class:"rich"},md(tail)))),H("div",Object.assign({class:"rich full"+longCls},md(m.text))))
}
function toolRuns(ts,sid,fi,calls){const r=[];for(const t of ts){const l=r[r.length-1];if(l&&l[0]===t)l[1]++;else r.push([t,1])}let at=0;return r.map(([t,n])=>{const from=at;at+=n;const cs=(calls||[]).slice(from,from+n),tk=sid+":"+fi+":"+from,open=cs.length>0&&OPEN.has(tk),c0=cs[0],label=c0?c0.label:t,result=c0?.result,bad=c0?.bad;
 return H(Frag,{key:tk},H("span",Object.assign({class:"tool"+(open?" on":"")+(bad?" bad":""),title:label+(n>1?" ×"+n:"")},cs.length?{"data-act":"toolx","data-tk":tk}:{}),label+(result?" · "+result:""),n>1?H("b",null,"×"+n):null,cs.length?H("i",{class:"chv"}):null),
  open?H("div",{class:"clist"},cs.map((c,i)=>H("div",{key:i,class:"ci",style:"--i:"+i,"data-ctext":c.detail},c.what?H("small",null,c.what):null,c.detail?H("code",null,c.detail):null))):null)})}
function pinSession(id,on){post("api/pin",{id,pinned:on}).then(r=>{if(r.error){toast(r.error);return}last="";load();toast(on?"Pinned to the top":"Unpinned")})}
let tipT=0;function tipHide(){clearTimeout(tipT);$("tip").classList.remove("on")}
document.addEventListener("mouseover",e=>{const el=e.target.closest&&e.target.closest("[data-tip]");if(!el){tipHide();return}clearTimeout(tipT);tipT=setTimeout(()=>{const t=$("tip");t.innerHTML=el.dataset.tip;t.classList.add("on");const r=el.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;let y=r.top-h-6;if(y<6)y=r.bottom+6;t.style.left=Math.max(6,Math.min(r.left+r.width/2-w/2,innerWidth-w-6))+"px";t.style.top=y+"px"},220)});
document.addEventListener("mousedown",tipHide);document.addEventListener("scroll",tipHide,true);
function cp(t){navigator.clipboard?.writeText(t).catch(()=>{});toast("Copied")}
function openIn(id,target){post("api/open",{id,target}).then(r=>toast(r.error||"Opened"))}
let MENU=null;
function hideMenu(){tipHide();if(MENU){MENU.el.remove();MENU=null}}
function Menu({items,head}){return H(Frag,null,head?Html(head):null,items.map((it,i)=>it==="-"?H("div",{key:i,class:"msep"}):H(Frag,{key:i},H("div",{class:"mi"+(it.danger?" dng":""),"data-mi":i},H("span",null,it.label),H("em",null,it.hint||"")),it.sub?H("div",{class:"msub","data-sub":i},Html(it.sub)):null)))}
function showMenu(x,y,items,head,sid){hideMenu();const m=document.createElement("div");m.className="cmenu";
 pRender(H(Menu,{items,head}),m);
 m.addEventListener("click",menuClick);document.body.appendChild(m);const r=m.getBoundingClientRect();
 m.style.left=Math.max(6,Math.min(x,innerWidth-r.width-6))+"px";m.style.top=Math.max(6,Math.min(y,innerHeight-r.height-6))+"px";MENU={el:m,items,sid}}
function menuClick(e){e.stopPropagation();
 const rc=e.target.closest("[data-mrole]");if(rc){const id=MENU.sid,role=rc.dataset.mrole;hideMenu();post("api/role",{id,role}).then(()=>{last="";load();toast(role?"Now a "+role+" agent":"Back to automatic")});return}
 const mi=e.target.closest("[data-mi]");if(!mi)return;const item=MENU.items[Number(mi.dataset.mi)];
 if(item.sub){MENU.el.querySelector('[data-sub="'+mi.dataset.mi+'"]').classList.toggle("on");return}
 hideMenu();if(item.run)item.run()}
const ICON={finder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',terminal:'<path d="M4 6l6 6-6 6M12 18h8" stroke-linecap="round"/>',vscode:'<path d="M9 7l-5 5 5 5M15 7l5 5-5 5" stroke-linecap="round"/>',skills:'<path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6-5-2.8-5 2.8 1.1-5.6L4 8.9l5.6-.7z" stroke-linejoin="round"/>'};
const TILES=[["finder","Finder","Open the folder in Finder"],["terminal","Terminal","Open a terminal in the folder"],["vscode","VS Code","Open the folder in VS Code"],["skills","Skills","Show the skills this agent can use"]];
function GaugePanel({s}){
 const lim=limFor(s),pct=Math.max(0,Math.min(1,s.tokens.used/(lim||2000000))),claude=s.agent==="claude",cm=(s.tune&&s.tune.model)||"",ce=(s.tune&&s.tune.effort)||"";
 let ticks="";for(let i=0;i<=10;i++){const a=-90+18*i,p1=polar(a,41),p2=polar(a,i%5?38:35);ticks+='<line x1="'+p1[0].toFixed(1)+'" y1="'+p1[1].toFixed(1)+'" x2="'+p2[0].toFixed(1)+'" y2="'+p2[1].toFixed(1)+'" stroke="#3a3a48" stroke-width="1"/>'}
 const tok='<svg viewBox="0 0 120 70" class="gsv"><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="#242430" stroke-width="9" stroke-linecap="round"/><path class="arc" d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="url(#gz)" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="100" style="--p:'+(pct*100).toFixed(1)+'"/>'+ticks+'<g class="needle'+(pct>=.7?" hot":" idle")+'" style="--a:'+(-90+180*pct).toFixed(1)+'deg"><line x1="60" y1="62" x2="60" y2="24" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g><circle cx="60" cy="62" r="6" fill="url(#hub)"/></svg>';
 return H(Frag,null,
  H("div",{class:"gh"},mini(s.face,34),H("div",{style:"min-width:0"},H("b",null,s.title||"Untitled session"),H("div",{class:"tags"},H("span",{class:"rl",style:"color:"+s.face.color+";background:color-mix(in srgb,"+s.face.color+" 18%,transparent)"},s.role),H("span",{class:"ag "+s.agent},AGENT_BADGE[s.agent]),mtag(s)))),
  H("div",{class:"gg2"},
   H("div",{class:"gc","data-tip":kt(s.tokens.used)+" tokens used, "+kt(s.tokens.cached||0)+" cached. "+(lim?"Limit <b>"+kt(lim)+"</b> per session":"No limit set: the dial reads against 2M")},Html(tok),H("div",{class:"gcap"},"tokens",H("b",null,kt(s.tokens.used)+(lim?" / "+kt(lim):"")),H("span",{class:"gpct"+(lim&&s.tokens.used>=lim?" over":pct>=.7?" hot":"")},Math.round(s.tokens.used/(lim||2000000)*100)+"%"+(lim?"":" of 2M")))),
   H("div",{class:"gc"+(claude?"":" off")},ledsHtml(ce))),
  H("div",{class:"gc"+(claude?"":" off")},H("div",{class:"gcap",style:"margin:0 0 2px"},P("model for this agent","model")+(claude?"":" (Claude Code only)")),dialHtml(cm)),
  H("div",{class:"swg"},
   H("div",{class:"swr","data-sw":"pin","data-tip":"Keep this agent at the top of the list"},H("span",null,"Pinned"),H("i",{class:"swt"+(s.pinned?" on":"")},H("b"))),
   H("div",{class:"swr","data-sw":"mute","data-tip":"Stop warning when this agent edits the same files as another"},H("span",null,P("Mute clash warnings","Warn when files overlap")),H("i",{class:"swt"+(muted[s.id]?" on":"")},H("b")))),
  H("div",{class:"gcard"},H("div",{class:"gcap",style:"margin:2px 4px 4px;text-align:left"},"agent type"),H("div",{class:"gt2"},
   H("span",{class:"rc"+(s.roleSet?"":" on"),"data-mrole":"","data-tip":"Guess the type from what the agent does",style:"--c:#8a8a99"},H("span",{class:"rn"},"Auto")),
   OPT.roles.map(o=>H("span",{key:o.role,class:"rc"+(s.roleSet&&o.role===s.role?" on":""),"data-mrole":o.role,"data-tip":"Mark as a <b>"+esc(o.role)+"</b> agent",style:"--c:"+o.color},mini(o,18),H("span",{class:"rn"},o.role))))),
  H("div",{class:"tiles"},TILES.map(([k,l,d])=>H("div",{key:k,class:"tl","data-tile":k,"data-tip":d},Html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+ICON[k]+"</svg>"),l))),
  H("div",{class:"cpy"},H("span",{class:"cb","data-copy":"name","data-tip":"Copy the session name"},"Name"),H("span",{class:"cb","data-copy":"id","data-tip":"Copy the session ID"},P("ID","Session ID")),H("span",{class:"cb","data-copy":"resume","data-tip":"Copy a command that resumes this session in a terminal"},P("Resume cmd","Resume command"))),
  H("div",{class:"dz2"},H("span",{class:"tl2 amb","data-close":"1","data-tip":s.hidden?"Bring it back to the list":"Hide it under Closed. Nothing is deleted"},Ic(s.hidden?IC.eye:IC.eyeoff),s.hidden?"Reopen":"Close"),H("span",{class:"tl2 red"+(s.viaApp===true?" off":""),"data-del":"1","data-tip":s.viaApp===true?"This session is in the Claude app. Delete it there.":"Delete this session for good"},Ic(IC.trash),H("b",null,"Delete"))))}
const ENAME={low:"Low",medium:"Medium",high:"High",xhigh:"Extra high",max:"Max"};
function ModelSeg({cm}){return H("div",{class:"pseg"},MODELS.map(([k,l])=>H("b",{key:k,class:k===cm?"on":"","data-model":k,"data-tip":MDESC[k]},k?l[0]+l.slice(1).toLowerCase():"Auto")))}
function EffortSeg({ce}){return H("div",{class:"pseg"},H("b",{class:ce?"":"on","data-effort":"","data-tip":"Claude picks the effort"},"Auto"),EFFORTS.map(e=>H("b",{key:e,class:e===ce?"on":"","data-effort":e,"data-tip":EDESC[e]},ENAME[e])))}
function PSec({t,off,children}){return H("div",{class:"ps"+(off||"")},H("div",{class:"pl"},t),children)}
function PlainTune({cm,ce,off}){return H(Frag,null,H(PSec,{t:"Model",off},H(ModelSeg,{cm})),H(PSec,{t:"Effort",off},H(EffortSeg,{ce})))}
function PlainPanel({s}){
 const lim=limFor(s),used=s.tokens.used,ratio=used/(lim||2000000),claude=s.agent==="claude",cm=(s.tune&&s.tune.model)||"",ce=(s.tune&&s.tune.effort)||"",off=claude?"":" off",cc=claude?"":" (Claude Code only)";
 return H(Frag,null,
  H("div",{class:"ph"},mini(s.face,28),H("div",{style:"min-width:0"},H("b",null,s.title||"Untitled session"),H("small",null,s.role+" agent · "+AGENT_LABEL[s.agent]))),
  H("div",{class:"ps","data-tip":kt(s.tokens.cached||0)+" of these tokens were cached"},H("div",{class:"pl"},"Tokens",H("span",null,kt(used)+(lim?" of "+kt(lim):"")+" ("+Math.round(ratio*100)+"%"+(lim?"":" of 2M, no limit set")+")")),H("div",{class:"pbar"+(lim&&used>=lim?" over":ratio>=.7?" hot":"")},H("i",{style:"width:"+Math.min(100,ratio*100).toFixed(1)+"%"}))),
  H(PSec,{t:"Model"+cc,off},H(ModelSeg,{cm})),
  H(PSec,{t:"Effort"+cc,off},H(EffortSeg,{ce})),
  H("div",{class:"ps"},H("div",{class:"pck","data-sw":"pin","data-tip":"Keep this agent at the top of the list"},H("i",{class:"swt"+(s.pinned?" on":"")},H("b")),"Pin to the top"),H("div",{class:"pck","data-sw":"mute","data-tip":"Turn off the warning when this agent edits the same files as another"},H("i",{class:"swt"+(muted[s.id]?" on":"")},H("b")),"Hide file overlap warnings")),
  H(PSec,{t:"Type"},H("div",{class:"pseg"},H("b",{class:s.roleSet?"":"on","data-mrole":"","data-tip":"Guess the type from what the agent does"},"Auto"),OPT.roles.map(o=>H("b",{key:o.role,class:s.roleSet&&o.role===s.role?"on":"","data-mrole":o.role,"data-tip":"Mark as a "+esc(o.role)+" agent"},o.role)))),
  H(PSec,{t:"Open in"},H("div",{class:"prow"},TILES.map(([k,l,d])=>H("span",{key:k,class:"pbtn","data-tile":k,"data-tip":d},l)))),
  H(PSec,{t:"Copy"},H("div",{class:"prow"},H("span",{class:"pbtn","data-copy":"name","data-tip":"Copy the session name"},"Name"),H("span",{class:"pbtn","data-copy":"id","data-tip":"Copy the session ID"},"Session ID"),H("span",{class:"pbtn","data-copy":"resume","data-tip":"Copy a command that resumes this session in a terminal"},"Resume command"))),
  H("div",{class:"ps pfoot"},H("span",{class:"pbtn","data-close":"1","data-tip":s.hidden?"Bring it back to the list":"Hide it under Closed. Nothing is deleted"},s.hidden?"Reopen":"Close"),H("span",{class:"pbtn dng"+(s.viaApp===true?" off":""),"data-del":"1","data-tip":s.viaApp===true?"This session is in the Claude app. Delete it there.":"Delete this session for good"},H("b",null,"Delete"))))}
function tune(s,patch){s.tune=Object.assign({},s.tune,patch);return post("api/tune",Object.assign({id:s.id},patch)).then(r=>{if(r.error)toast(r.error);return r})}
function showPanel(x,y,s){hideMenu();const el=document.createElement("div");el.className="cmenu gp gx"+(design==="plain"?" pp":"");pRender(H(design==="plain"?PlainPanel:GaugePanel,{s}),el);el.addEventListener("click",gpClick);el.style.animation="none";document.body.appendChild(el);
 const m=8,r0=el.getBoundingClientRect(),k=Math.max(.5,Math.min(1,(innerHeight-2*m)/r0.height,(innerWidth-2*m)/r0.width));if(k<1)el.style.setProperty("--fit",k.toFixed(3));
 const r=el.getBoundingClientRect();el.style.left=Math.max(m,Math.min(x,innerWidth-r.width-m))+"px";el.style.top=Math.max(m,Math.min(y,innerHeight-r.height-m))+"px";MENU={el,items:[],sid:s.id};
 void el.offsetWidth;el.style.animation="";requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add("live")))}
function gpClick(e){e.stopPropagation();const s=S.find(x=>x.id===MENU.sid);if(!s)return;const t=e.target,root=MENU.el;let el;
 if(el=t.closest("[data-model]")){if(s.agent!=="claude"){toast("Model applies to Claude Code agents");return}const m=el.dataset.model;updateDial(root,m);tune(s,{model:m}).then(r=>{if(r.error)return;if(m)navigator.clipboard?.writeText("/model "+m).catch(()=>{});toast(m?m.toUpperCase()+" for messages from the board. Copied /model "+m+" for the Claude app":"Model back to automatic")});return}
 if(el=t.closest("[data-effort]")){if(s.agent!=="claude"){toast("Effort applies to Claude Code agents");return}const ef=el.dataset.effort;updateLeds(root,ef);tune(s,{effort:ef}).then(r=>{if(!r.error)toast(ef?ef.toUpperCase()+" effort for messages from the board":"Effort back to automatic")});return}
 if(el=t.closest("[data-sw]")){const k=el.dataset.sw;el.querySelector(".swt").classList.toggle("on");if(k==="pin"){const on=!s.pinned;s.pinned=on;pinSession(s.id,on)}else{muted[s.id]=!muted[s.id];render();toast(muted[s.id]?"Clash warnings hidden":"Clash warnings shown")}return}
 if(el=t.closest("[data-mrole]")){const role=el.dataset.mrole;hideMenu();post("api/role",{id:s.id,role}).then(()=>{last="";load();toast(role?"Now a "+role+" agent":"Back to automatic")});return}
 if(el=t.closest("[data-tile]")){const k=el.dataset.tile;hideMenu();if(k==="skills"){sel=s.id;showSkills=true;first=true;render()}else openIn(s.id,k);return}
 if(el=t.closest("[data-close]")){const on=!s.hidden;if(on&&sel===s.id){const nx=S.find(x=>x.id!==s.id&&!x.hidden);if(nx)sel=nx.id}hideMenu();post("api/hide",{id:s.id,hidden:on}).then(r=>{if(r.error){toast(r.error);return}last="";load();toast(on?"Closed. It is under Closed at the bottom":"Reopened")});return}
 if(el=t.closest("[data-del]")){if(s.viaApp===true){el.classList.add("nope");setTimeout(()=>el.classList.remove("nope"),450);toast("This session is in the Claude app. Delete it there.");return}
  if(!el.classList.contains("arm")){el.classList.add("arm");el.querySelector("b").textContent="Click again";clearTimeout(el._t);el._t=setTimeout(()=>{el.classList.remove("arm");el.querySelector("b").textContent="Delete"},3000);return}
  hideMenu();post("api/delete",{id:s.id}).then(r=>{if(r.error){toast(r.error);return}last="";load();toast("Session deleted")});return}
 if(el=t.closest("[data-copy]")){const k=el.dataset.copy;cp(k==="name"?(s.title||""):k==="id"?s.id:"cd "+s.cwd+" && "+(s.agent==="codex"?"codex resume ":s.agent==="grok"?"grok --resume ":"claude --resume ")+s.id);return}}
document.addEventListener("contextmenu",async e=>{const tg=e.target.tagName;if(tg==="TEXTAREA"||tg==="INPUT"||tg==="SELECT")return;e.preventDefault();if(e.target.closest(".cmenu"))return;hideMenu();
 const x=e.clientX,y=e.clientY,row=e.target.closest("[data-sel]"),face=e.target.closest("[data-face]"),hd=e.target.closest("#hd");
 const id=row?row.dataset.sel:face?face.dataset.face:hd?sel:"";
 if(id){const s=S.find(v=>v.id===id);if(s){await opts();showPanel(x,y,s)}return}
 const m=e.target.closest("[data-msg]");if(m){const tx=(m.querySelector(".rich")||{}).textContent||"";showMenu(x,y,[{label:"Copy message",run:()=>cp(tx)}],"","")}});
document.addEventListener("click",e=>{if(MENU&&!e.target.closest(".cmenu"))hideMenu()});
window.addEventListener("blur",hideMenu);window.addEventListener("resize",hideMenu);
let scT=0,feedHover=false,lastUser=0;
function atBottom(f){return f.scrollTop+f.clientHeight>=f.scrollHeight-40}
function updatePill(){const f=$("feed"),p=$("newpill");if(f&&p)p.classList.toggle("on",!atBottom(f))}
/* A new message while you are not at the bottom: after 5 seconds, scroll down, unless the mouse is over the messages, text is selected, or you scrolled in the last few seconds. */
function armScroll(){clearTimeout(scT);updatePill();scT=setTimeout(function tick(){const f=$("feed");if(!f||atBottom(f)){updatePill();return}
 if(!feedHover&&!String(getSelection()).length&&Date.now()-lastUser>4500){f.scrollTo({top:f.scrollHeight,behavior:"smooth"});setTimeout(updatePill,800)}else scT=setTimeout(tick,5000)},5000)}
(function(){const f=$("feed");f.addEventListener("mouseenter",()=>{feedHover=true});f.addEventListener("mouseleave",()=>{feedHover=false});f.addEventListener("scroll",updatePill);["wheel","touchmove","mousedown","keydown"].forEach(n=>f.addEventListener(n,()=>{lastUser=Date.now()},{passive:true}))})();
document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"&&(e.target.id==="msg"||!(e.target.matches&&e.target.matches("input,textarea,select,[contenteditable]")))){const t=$("msg"),b=document.querySelector("#feed .obtn.first:not(.done)");if(b&&(!t||!t.value.trim())){e.preventDefault();answer(b.dataset.opt)}}});
/* In the Mac app, dragging anywhere that is not a control moves the window. */
document.addEventListener("mousedown",e=>{const h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.drag;if(!h||e.button!==0||e.detail>1)return;
 if(e.target.closest('button,a,input,textarea,select,[data-act],[data-sel],[data-face],[data-msg],[data-opt],[data-mpick],[data-pick],[data-prs],[data-ctext],[data-grp],[draggable="true"],.bub,.cmenu,.dcard,.dz,.prpop,.rich,.swr,.led,.ml,.tl,.cb,.rc,.fc,.sg,.lbtn,.clip,.att,.obtn,.compose,#drop,.dlg'))return;h.postMessage(0)});
let pollT=0;
function startPoll(){if(!pollT)pollT=setInterval(load,5000)}
function stopPoll(){if(pollT){clearInterval(pollT);pollT=0}}
function connectEvents(){if(typeof EventSource==="undefined"){startPoll();return}const es=new EventSource("api/events");es.onopen=stopPoll;es.onmessage=e=>{try{applySessions(e.data)}catch{}};es.onerror=startPoll}
load();connectEvents();
${KITCHEN_JS}
</script></body></html>`;
