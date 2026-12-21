import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { statusText } from "../hooks/status.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const NOW = 1_000_000_000_000;
const state = {
  claims: {
    "/repo/api.ts": { session: "aaaa1111-2222", at: NOW - 3 * 60_000, cwd: "/repo", branch: "main" },
    "/repo/old.ts": { session: "bbbb3333", at: NOW - 30 * 60_000, cwd: "/repo", branch: "x" },
    "/other/z.ts": { session: "cccc4444", at: NOW - 60_000, cwd: "/other", branch: "dev" },
  },
};

test("lists live claims with file, session prefix, branch and minutes", () => {
  const out = statusText(state, { now: NOW, ttlMs: 10 * 60_000, root: "/repo" });
  assert.match(out, /api\.ts {2}session aaaa1111 {2}branch main {2}3 min ago/);
  assert.match(out, /Live session: 1/);
});

test("leaves out expired claims and other repositories", () => {
  const out = statusText(state, { now: NOW, ttlMs: 10 * 60_000, root: "/repo" });
  assert.doesNotMatch(out, /old\.ts/);
  assert.doesNotMatch(out, /z\.ts/);
});

test("an empty root lists every repository", () => {
  const out = statusText(state, { now: NOW, ttlMs: 10 * 60_000, root: "" });
  assert.match(out, /cccc4444/);
  assert.match(out, /Live sessions: 2/);
});

test("says so when nothing is claimed", () => {
  assert.match(statusText({ claims: {} }, { now: NOW, root: "/repo" }), /no live claims in this repository/);
});

test("the script reads claims.json without changing it", () => {
  const dir = mkdtempSync(join(tmpdir(), "rma-status-"));
  try {
    const file = join(dir, "claims.json");
    const body = JSON.stringify({ claims: { "/x/a.ts": { session: "dddd5555", at: Date.now(), cwd: "/x", branch: "b" } } });
    writeFileSync(file, body);
    const r = spawnSync(process.execPath, [join(root, "hooks", "status.mjs"), "--all"], { encoding: "utf8", env: { ...process.env, RUN_MY_AGENTS_DIR: dir } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /dddd5555/);
    assert.equal(readFileSync(file, "utf8"), body);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
