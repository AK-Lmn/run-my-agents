#!/usr/bin/env node
// Run My Agents: print who holds which files right now. Read-only: it never writes claims.json.
// Used by the /run-my-agents slash command to explain "why was my edit stopped" without opening the board.
//
//   node hooks/status.mjs          claims in the current git repository
//   node hooks/status.mjs --all    claims in every repository on this computer

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ttlMsFromEnv } from "./check.mjs";

const DIR = process.env.RUN_MY_AGENTS_DIR || join(homedir(), ".run-my-agents");

function minutes(ms) {
  const min = Math.round(ms / 60_000);
  return min < 1 ? "just now" : `${min} min ago`;
}

/** True when `path` is `root` or lies inside it. */
function inside(root, path) {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith(sep) && rel !== ".." && !/^[a-zA-Z]:/.test(rel));
}

/**
 * The text of the status: live claims (file, session prefix, branch, minutes ago), then the sessions that hold them.
 * `root` limits it to claims made in that folder; an empty root lists every claim.
 */
export function statusText(state, { now = Date.now(), ttlMs = ttlMsFromEnv(), root = "" } = {}) {
  const live = Object.entries(state?.claims || {})
    .filter(([, c]) => c && typeof c.at === "number" && now - c.at < ttlMs)
    .filter(([file, c]) => !root || inside(root, c.cwd || "") || inside(root, file))
    .sort((a, b) => b[1].at - a[1].at);
  const where = root ? "in this repository" : "on this computer";
  if (!live.length) return `Run My Agents: no live claims ${where}.`;
  const lines = [`Run My Agents: ${live.length} live claim${live.length === 1 ? "" : "s"} ${where} (a claim drops after ${Math.round(ttlMs / 60_000)} min or when its session ends).`, ""];
  for (const [file, c] of live) {
    const shown = root && inside(root, file) ? relative(root, file) || "." : file;
    lines.push(`${shown}  session ${String(c.session || "?").slice(0, 8)}  branch ${c.branch || "-"}  ${minutes(now - c.at)}`);
  }
  const sessions = new Map();
  for (const [, c] of live) {
    const s = sessions.get(c.session) || { files: 0, branch: c.branch, cwd: c.cwd };
    s.files += 1;
    sessions.set(c.session, s);
  }
  lines.push("", `Live session${sessions.size === 1 ? "" : "s"}: ${sessions.size}`);
  for (const [id, s] of sessions) lines.push(`session ${String(id || "?").slice(0, 8)}  ${s.files} file${s.files === 1 ? "" : "s"}  branch ${s.branch || "-"}  ${s.cwd || ""}`);
  return lines.join("\n");
}

/** The folder that holds .git, walking up from the current folder; the current folder itself outside a repository. */
function repoRoot() {
  const start = realpathSync.native(process.cwd());
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return dir;
    if (dirname(dir) === dir) return start;
  }
}

function main() {
  let state = { claims: {} };
  try {
    state = JSON.parse(readFileSync(join(DIR, "claims.json"), "utf8"));
  } catch {}
  process.stdout.write(`${statusText(state, { root: process.argv.includes("--all") ? "" : repoRoot() })}\n`);
}

const runAsScript = (() => {
  try {
    return realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (runAsScript) main();
