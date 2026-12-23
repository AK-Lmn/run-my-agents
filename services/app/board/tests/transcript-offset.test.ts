import { expect, test } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSessions } from "../src/sessions";

const line = (obj: Record<string, unknown>) => JSON.stringify(obj);

test("readSessions tracks file offsets and reads only appended lines on refresh", () => {
	const root = mkdtempSync(join(tmpdir(), "rma-offset-"));
	const proj = join(root, "proj");
	mkdirSync(proj, { recursive: true });
	const file = join(proj, "offset-session-1.jsonl");
	const now = Date.now();

	try {
		writeFileSync(
			file,
			[
				line({ type: "user", message: { content: "First question" } }),
				line({ type: "assistant", message: { id: "m1", content: [{ type: "text", text: "First reply" }] } }),
			].join("\n") + "\n",
		);

		const first = readSessions(root, 60 * 60_000, now);
		expect(first.length).toBe(1);
		expect(first[0].title).toBe("First question");
		expect(first[0].said).toBe("First reply");

		// Append a partial line first, then finish it on the next refresh.
		const nextLine = line({ type: "assistant", message: { id: "m2", content: [{ type: "text", text: "Second reply" }] } }) + "\n";
		const half = Math.floor(nextLine.length / 2);
		appendFileSync(file, nextLine.slice(0, half));

		const mid = readSessions(root, 60 * 60_000, now + 1000);
		expect(mid.length).toBe(1);
		expect(mid[0].said).toBe("First reply");

		appendFileSync(file, nextLine.slice(half));
		const second = readSessions(root, 60 * 60_000, now + 2000);
		expect(second.length).toBe(1);
		expect(second[0].said).toBe("Second reply");

		// Truncate/replace with a smaller transcript -> re-reads from offset 0.
		writeFileSync(
			file,
			[
				line({ type: "user", message: { content: "Reset" } }),
				line({ type: "assistant", message: { id: "m3", content: [{ type: "text", text: "Fresh" }] } }),
			].join("\n") + "\n",
		);
		const reset = readSessions(root, 60 * 60_000, now + 3000);
		expect(reset.length).toBe(1);
		expect(reset[0].title).toBe("Reset");
		expect(reset[0].said).toBe("Fresh");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
