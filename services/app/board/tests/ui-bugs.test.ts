// UI bugs found by driving the board in a browser: each test failed on main before its fix (issue number in its name).
import { describe, expect, it } from "bun:test";
import { KITCHEN_CSS, KITCHEN_JS } from "../src/kitchen/view";
import { PAGE } from "../src/page";

const JS = PAGE.split("<script>")[1].split("</script>")[0];
const STYLE = PAGE.split("<style>")[1].split("</style>")[0];
const PAGE_CSS = STYLE.replace(KITCHEN_CSS, "");
/** One `document.addEventListener(type, handler)` call, by a prefix of its handler; returns the handler's source. */
const handler = (src: string, type: string, starts: string, tail = ");") => {
	const head = `document.addEventListener("${type}",`;
	const at = src.indexOf(head + starts);
	if (at < 0) throw new Error(`no ${type} handler starting ${starts}`);
	/* a one-line handler ends at its line's end; a longer one at the first `tail` after it */
	const multi = tail !== ");";
	const end = multi ? src.indexOf(tail, at) + tail.length : src.indexOf("\n", at);
	const text = src.slice(at + head.length, end).trimEnd();
	return text.slice(0, text.length - tail.length);
};
const selectors = (css: string) =>
	css
		.replace(/@keyframes[^{]*\{([^{}]*\{[^}]*\})*\}/g, "")
		.replace(/@media[^{]*\{/g, "")
		.split("}")
		.map((r) => r.split("{")[0])
		.flatMap((s) => s.split(","))
		.map((s) => s.trim())
		.filter(Boolean);
const unscoped = (css: string) => new Set(selectors(css).map((s) => /^\.([\w-]+)$/.exec(s)?.[1]).filter(Boolean) as string[]);
const styles = (css: string, c: string) => selectors(css).some((s) => new RegExp(`\\.${c}(?![\\w-])`).test(s));

describe("board UI bugs", () => {
	it("#275: a chef is clickable over its whole drawing (hat and name tag too), not a circle around its body", () => {
		expect(KITCHEN_JS).toContain("const kHit=");
		expect(KITCHEN_JS).toContain("box:[-34,-58,34,58]");
		const kHit = new Function("h", "x", "y", `${KITCHEN_JS.slice(KITCHEN_JS.indexOf("const kHit="), KITCHEN_JS.indexOf("\n", KITCHEN_JS.indexOf("const kHit=")))}; return kHit(h,x,y)`);
		const chef = { x: 300, y: 300, r: 30, box: [-34, -58, 34, 58] };
		expect(kHit(chef, 300, 245)).toBe(true); // the hat
		expect(kHit(chef, 300, 352)).toBe(true); // the name tag
		expect(kHit(chef, 300, 400)).toBe(false);
		expect(kHit({ x: 10, y: 10, r: 18 }, 12, 12)).toBe(true); // a plate stays a circle
	});

	it("#266: at phone width the kitchen tabs scroll sideways and the header, chips and meter give the feed room", () => {
		expect(KITCHEN_CSS).toMatch(/\.ktabs\{[^}]*overflow-x:auto/);
		expect(KITCHEN_CSS).toMatch(/\.ktab\{flex:none;white-space:nowrap\}/);
		const phone = STYLE.slice(STYLE.indexOf("@media (max-width:520px)"));
		for (const part of [".meter{display:none}", "#hd .hb", ".chips{flex-wrap:nowrap;overflow-x:auto"]) expect(phone).toContain(part);
	});

	it("#274: an expanded reply is remembered by its time, so new messages do not move the expansion", () => {
		expect(JS).toContain("const EXP=new Set()");
		expect(JS).toMatch(/H\(Msg,\{key:m\.t0\|\|m\.at\|\|mi/);
		expect(JS).toMatch(/EXP\.has\(ck\)\?" open"/);
		expect(JS).not.toMatch(/H\(Msg,\{key:mi,/);
	});

	it("#276: an empty board clears the token meter and a Lanes card wraps long words", () => {
		const empty = JS.slice(JS.indexOf("if(!S.length){drawSide()"), JS.indexOf("return}", JS.indexOf("if(!S.length){drawSide()")));
		for (const part of ["meter", "skills", "roles"]) expect(empty).toContain(`pRender(null,$("${part}"))`);
		expect(KITCHEN_CSS).toMatch(/\.card\{[^}]*overflow-wrap:anywhere/);
	});

	it("#265: Cmd+Enter in the kitchen order box (or any other input) does not answer the agent's question", () => {
		const src = handler(JS, "keydown", 'e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"');
		const answered: string[] = [];
		const run = new Function("$", "document", "answer", `return (${src})`)(
			() => ({ value: "" }),
			{ querySelector: () => ({ dataset: { opt: "Yes, ship it" } }) },
			(l: string) => answered.push(l),
		);
		const ev = (target: object) => ({ metaKey: true, ctrlKey: false, key: "Enter", target, preventDefault() {} });
		const input = (id: string) => ({ id, tagName: "INPUT", matches: (s: string) => /\binput\b/.test(s), closest: () => null });
		run(ev(input("ktitle")));
		run(ev(input("rnmIn")));
		run(ev(input("palIn")));
		expect(answered).toEqual([]);
	});

	it("#265: Cmd+Enter in the empty message box, or with no text field focused, still answers", () => {
		const src = handler(JS, "keydown", 'e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"');
		const answered: string[] = [];
		const run = new Function("$", "document", "answer", `return (${src})`)(
			() => ({ value: "" }),
			{ querySelector: () => ({ dataset: { opt: "Yes, ship it" } }) },
			(l: string) => answered.push(l),
		);
		const ev = (target: object) => ({ metaKey: true, ctrlKey: false, key: "Enter", target, preventDefault() {} });
		run(ev({ id: "msg", tagName: "TEXTAREA", matches: () => true }));
		run(ev({ id: "", tagName: "BODY", matches: () => false }));
		expect(answered).toEqual(["Yes, ship it", "Yes, ship it"]);
	});
	it("#267: no #kview child that clips or scrolls can be squeezed to nothing (ratings table, kitchen canvas)", () => {
		/* #kview is a flex column; a child with overflow other than visible has min-height 0, so the Scores ratings
		   table collapsed to 0 px and the Kitchen canvas lost its bottom (HUD, Served hatch) on a wide, short window */
		const all = /#kview>\*\{[^}]*flex(-shrink)?:(none|0)/.test(KITCHEN_CSS);
		const kgame = /\.kgame\{[^}]*flex(-shrink)?:(none|0)/.test(KITCHEN_CSS);
		const ratings = /H\("div",\{style:"([^"]*)"\},H\("div",\{class:"rates"\}/.exec(KITCHEN_JS)?.[1] ?? "";
		expect(all || (kgame && /flex(-shrink)?:(none|0)/.test(ratings))).toBe(true);
	});
	it("#34: a session row in the sidebar shows how many messages are queued", () => {
		const row = /function SideRow\(\{s\}\)\{[\s\S]*?\nfunction SideGroup/.exec(JS)?.[0] ?? "";
		expect(/s\.queue&&s\.queue\.length/.test(row)).toBe(true);
		expect(row.includes('" queued"')).toBe(true);
		expect(/\.prc\.qch\{/.test(PAGE_CSS)).toBe(true);
	});
	it("#272: hides the chat's own message queue on the kitchen tabs", () => {
		/* #queue sits in .main next to #feed; on Queue/Kitchen/... it still showed the agent's queued messages with Send now */
		expect(/\.main\.kmode>#queue[,{]/.test(KITCHEN_CSS)).toBe(true);
	});
	it("#268: a click on the chip leaves the popover open", () => {
		/* the chip's branch calls showUmux then stopPropagation(), but the outside-click closer is another listener on
		   document, so it still runs for the same click and removes the popover it just opened */
		const branch = /if\(k==="umux"\)\{([^}]*)\}/.exec(JS)?.[1] ?? "";
		const closer = handler(JS, "click", "e=>{if(apEl&&!e.target.closest(\".apop\")");
		let hid = false;
		const run = new Function("apEl", "hideAct", `return (${closer})`)({ className: "prpop apop umpop" }, () => {
			hid = true;
		});
		const chip = { closest: (s: string) => (s.includes(".umux") || s.includes('data-act="umux"') || s === "[data-act]" ? chip : null) };
		run({ target: chip });
		expect(branch.includes("stopImmediatePropagation") || !hid).toBe(true);
	});
	it("#268: picking a score keeps the options you picked up to visible and clickable", () => {
		/* the composer's .fill{position:absolute;width:0;pointer-events:none} is unscoped, and UmuxScale marks the
		   options up to the pick with class "fill": they shrink to 0 px wide and stack in a corner */
		const fillIsGlobal = unscoped(PAGE_CSS).has("fill");
		const umuxUsesFill = JS.includes('(i<=v?" fill":"")');
		expect(fillIsGlobal && umuxUsesFill).toBe(false);
	});
	it("#269: dropping a card back on its own lane does not take it off its agent", async () => {
		const src = handler(KITCHEN_JS, "drop", "async e=>{if(!kdrag)return;", ",true);");
		const posts: [string, Record<string, unknown>][] = [];
		const task = { id: "t1", n: 103, stage: "build", assignee: "agent-1" };
		const lane = { dataset: { klane: "build" } };
		const run = new Function("kdrag", "KD", "post", "toast", "setPass", "kLoad", "kGo", `return (${src})`)(
			"t1",
			{ stages: ["inbox", "spec", "build", "test", "review", "done"], tasks: [task] },
			async (u: string, b: Record<string, unknown>) => {
				posts.push([u, b]);
				return {};
			},
			() => {},
			() => {},
			() => {},
			() => {},
		);
		await run({ target: { closest: (s: string) => (s === "[data-klane]" ? lane : null) }, preventDefault() {}, stopPropagation() {} });
		/* the server clears assignee and sentAt whenever a move carries a stage */
		expect(posts.filter(([u, b]) => u === "api/tasks/move" && b.stage === task.stage)).toEqual([]);
	});
	it("#273: Alt+Up/Down in the rename box does not switch agents and drop the typed name", () => {
		const start = 'document.addEventListener("keydown",e=>{const typing=';
		const at = JS.indexOf(start);
		const src = JS.slice(at + 'document.addEventListener("keydown",'.length, JS.indexOf("}});", at) + 2);
		const moved: number[] = [];
		const run = new Function("hideAct", "$", "goAgent", "showKeys", `return (${src})`)(
			() => {},
			() => null,
			(d: number) => moved.push(d),
			() => {},
		);
		run({ altKey: true, key: "ArrowDown", target: { id: "rnmIn", matches: (s: string) => /\binput\b/.test(s) }, preventDefault() {} });
		expect(moved).toEqual([]);
	});
	it("#271: share no unscoped class names (who, idle, pass, empty, plist)", () => {
		const kitchenMarkup = new Set([...KITCHEN_JS.matchAll(/class:"([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean));
		/* kitchen rules that restyle page elements: .who (chat bubble header), .idle (idle sidebar rows), .pass (the
		   green PR check dot, .ck.pass, grows to 12 px) */
		const kitchenLeaks = [...unscoped(KITCHEN_CSS)].filter((c) => styles(PAGE_CSS, c));
		/* page rules that restyle kitchen markup: .who (order card agent line goes light grey on cream), .empty (score
		   frames get padding:40px and spill over the next rows), .plist (pass bar list turns into a column) */
		const pageLeaks = [...unscoped(PAGE_CSS)].filter((c) => kitchenMarkup.has(c));
		expect({ kitchenLeaks, pageLeaks }).toEqual({ kitchenLeaks: [], pageLeaks: [] });
	});
	it("#270: counts unread replies when the 16-message window slides", () => {
		const record = /seen\[s\.id\]=([^;]+);/.exec(JS)?.[1] ?? "";
		const unread = /const unread=([^;]+);/.exec(JS)?.[1] ?? "";
		const feed = (from: number) => Array.from({ length: 16 }, (_, i) => ({ at: from + i, who: i % 2 ? "agent" : "you", text: "m", tools: [] }));
		const seen: Record<string, unknown> = {};
		new Function("s", "seen", `seen[s.id]=${record}`)({ id: "a", feed: feed(0) }, seen);
		/* three new replies arrive; the server keeps the last 16 (FEED_SIZE), so the length stays 16 */
		const n = new Function("s", "seen", `return ${unread}`)({ id: "a", feed: feed(3) }, seen);
		expect(n).toBe(3);
	});
});

// keep helpers used
void KITCHEN_JS;
void PAGE_CSS;
void unscoped;
void styles;
void handler;

// Found on bot.flisk.si (2026-11-14): sessions with no PR number, the plain design and the New session form.
describe("board dogfood, bot.flisk.si", () => {
	it("a pull request without a number shows no #0", () => {
		expect(PAGE).not.toContain('"#"+r.number,');
		expect(PAGE).not.toContain('" · #"+r.number');
	});
	it("the plain design hides the flying sent text instead of freezing it over the composer", () => {
		expect(PAGE_CSS).toContain("body.plain .sent{display:none}");
	});
	it("a folder that is not a path (a job link) is not put in the New session form", () => {
		expect(PAGE).toContain('/^[/~]/.test(cur.cwd||"")');
	});
	it("Escape closes the token limit panel", () => {
		expect(PAGE).toContain("if(showLimits){showLimits=false;render()}");
	});
});
