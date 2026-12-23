// The board (services/app/board) ships its own Geist fonts because the Mac app runs offline. The website's copy of the
// board, the live demo at /demo/, uses the site typeface instead: Flisk Sans from the shared stylesheet on flisk.si, and
// the system monospace for code. No font file is served by the demo.
import { FLISK_SANS_LINK } from "../src/site";

const steps: [string | RegExp, string][] = [
	[/@font-face\{font-family:"Geist(?: Mono)?";[^}]*\}\n/g, ""],
	['--body:"Geist",', '--body:"Flisk Sans",'],
	['--mono:"Geist Mono",ui-monospace', "--mono:ui-monospace"],
	[
		"<title>Run My Agents</title><style>",
		`<title>Run My Agents</title>\n${FLISK_SANS_LINK}<style>`,
	],
];

export function withFliskSans(page: string): string {
	let out = page;
	for (const [from, to] of steps) {
		const next = out.replace(from, to);
		if (next === out)
			throw new Error(`demo: the board page no longer has ${String(from)}`);
		out = next;
	}
	return out;
}
