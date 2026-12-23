// The board (services/app/board) bundles Flisk Sans and JetBrains Mono because the Mac app runs offline. The website's
// copy of the board, the live demo at /demo/, loads the same two from the shared stylesheet on flisk.si instead, so it
// serves no font file.
import { FLISK_SANS_LINK } from "../src/site";

const steps: [string | RegExp, string][] = [
	[/(?:@font-face \{[^}]*\})+\n/, ""],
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
