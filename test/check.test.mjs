import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { afterEach, test } from "node:test";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const hook = join(root, "hooks", "check.mjs");
const temporaryDirectories = [];

function setup() {
  const base = mkdtempSync(join(tmpdir(), "run-my-agents-check-"));
  temporaryDirectories.push(base);
  const dir = join(base, "state");
  const cwd = join(base, "project");
  mkdirSync(cwd);
  return { dir, cwd };
}

/** Run the hook in an isolated process and return its stdout. */
function runHook(stateDir, input, extraEnv = {}) {
  const result = spawnSync(process.execPath, [hook], {
    cwd: root,
    encoding: "utf8",
    input: JSON.stringify(input),
    env: {
      ...process.env,
      RUN_MY_AGENTS_DIR: stateDir,
      ...extraEnv,
    },
  });

  assert.equal(result.status, 0, result.stderr || "hook process should exit successfully");
  assert.equal(result.stderr, "", "hook should not write errors to stderr");
  return result.stdout;
}

function edit(sessionId, filePath, cwd, tool = "file_path") {
  return {
    session_id: sessionId,
    cwd,
    tool_input: { [tool]: filePath },
  };
}

function claimsFrom(stateDir) {
  return JSON.parse(readFileSync(join(stateDir, "claims.json"), "utf8"));
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("claims expire after the configured TTL", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "expired.ts");
  writeFileSync(file, "");
  const now = Date.now();

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "claims.json"),
    JSON.stringify({
      claims: { [file]: { session: "old-session", at: now - 120_000, cwd, branch: "" } },
      warned: {},
    }),
  );

  const output = runHook(dir, edit("new-session", file, cwd), {
    RUN_MY_AGENTS_TTL_MINUTES: "1",
  });

  assert.equal(output, "", "an expired claim must not block the edit");
  assert.equal(claimsFrom(dir).claims[file].session, "new-session");
});

test("relative file_path values resolve against the supplied cwd", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "src", "relative.ts");
  mkdirSync(join(cwd, "src"));
  writeFileSync(file, "");

  assert.equal(runHook(dir, edit("first-session", "src/relative.ts", cwd)), "");
  const output = runHook(dir, edit("second-session", file, cwd));

  assert.match(output, /"permissionDecision":"deny"/);
  assert.match(output, /first-se/);
});

test("NotebookEdit uses notebook_path when file_path is absent", () => {
  const { dir, cwd } = setup();
  const notebook = join(cwd, "analysis.ipynb");
  writeFileSync(notebook, "");

  assert.equal(runHook(dir, edit("notebook-owner", notebook, cwd, "notebook_path")), "");
  const output = runHook(dir, edit("other-session", notebook, cwd, "notebook_path"));

  assert.match(output, /"permissionDecision":"deny"/);
  assert.match(output, /notebook/);
});

test("input without session_id is ignored", () => {
  const { dir, cwd } = setup();
  const output = runHook(dir, { cwd, tool_input: { file_path: "ignored.ts" } });

  assert.equal(output, "");
  assert.equal(existsSync(join(dir, "claims.json")), false);
});

test("warned-once state is scoped to the session, file, and other session tuple", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "shared.ts");
  writeFileSync(file, "");

  assert.equal(runHook(dir, edit("alpha-one", file, cwd)), "");
  const firstWarning = runHook(dir, edit("bravo-two", file, cwd));
  assert.match(firstWarning, /"permissionDecision":"deny"/);

  assert.equal(
    runHook(dir, edit("bravo-two", file, cwd)),
    "",
    "the same session pair should be allowed on its retry",
  );

  const reverseWarning = runHook(dir, edit("alpha-one", file, cwd));
  assert.match(reverseWarning, /"permissionDecision":"deny"/);
  assert.match(reverseWarning, /bravo-tw/);
});

test("corrupt claims.json is replaced without failing the hook", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "recover.ts");
  writeFileSync(file, "");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "claims.json"), "{ this is not valid JSON");

  assert.equal(runHook(dir, edit("recovery-session", file, cwd)), "");
  const state = claimsFrom(dir);

  assert.equal(state.claims[file].session, "recovery-session");
  assert.deepEqual(state.warned, {});
});

test("RUN_MY_AGENTS_MODE=off never warns and keeps no claims", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "a.ts");
  assert.equal(runHook(dir, edit("one", file, cwd), { RUN_MY_AGENTS_MODE: "off" }), "");
  assert.equal(runHook(dir, edit("two", file, cwd), { RUN_MY_AGENTS_MODE: "off" }), "");
  assert.equal(existsSync(join(dir, "claims.json")), false);
});

test("RUN_MY_AGENTS_DEBUG=1 writes decisions to debug.log", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "a.ts");
  runHook(dir, edit("one", file, cwd), { RUN_MY_AGENTS_DEBUG: "1" });
  runHook(dir, edit("two", file, cwd), { RUN_MY_AGENTS_DEBUG: "1" });
  const log = readFileSync(join(dir, "debug.log"), "utf8");
  assert.match(log, /claimed one/);
  assert.match(log, /warned two/);
});

test("lockfiles, generated files and RUN_MY_AGENTS_IGNORE globs never warn", () => {
  const { dir, cwd } = setup();
  for (const name of ["package-lock.json", "bun.lock", "src/x.autogenerated.ts", "dist/app.js", "snap/a.snap"]) {
    const file = join(cwd, name);
    const env = { RUN_MY_AGENTS_IGNORE: "*.snap" };
    assert.equal(runHook(dir, edit("one", file, cwd), env), "", name);
    assert.equal(runHook(dir, edit("two", file, cwd), env), "", name);
  }
  const file = join(cwd, "src", "real.ts");
  mkdirSync(join(cwd, "src"), { recursive: true });
  runHook(dir, edit("one", file, cwd));
  assert.match(runHook(dir, edit("two", file, cwd)), /permissionDecision/);
});

test("a session's claims go away when it ends", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "a.ts");
  runHook(dir, edit("one", file, cwd));
  assert.equal(runHook(dir, { session_id: "one", cwd, hook_event_name: "SessionEnd" }), "");
  assert.equal(runHook(dir, edit("two", file, cwd)), "");
  const claims = JSON.parse(readFileSync(join(dir, "claims.json"), "utf8")).claims;
  assert.deepEqual(Object.values(claims).map((c) => c.session), ["two"]);
});

test(".run-my-agents.json configures mode, ignore globs, and ttlMinutes per repo", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "a.ts");
  writeFileSync(join(cwd, ".run-my-agents.json"), JSON.stringify({ mode: "off" }));
  runHook(dir, edit("one", file, cwd));
  assert.equal(runHook(dir, edit("two", file, cwd)), "");
  assert.equal(existsSync(join(dir, "claims.json")), false);

  writeFileSync(join(cwd, ".run-my-agents.json"), JSON.stringify({ mode: "warn", ignore: ["*.snap"] }));
  const snap = join(cwd, "a.snap");
  runHook(dir, edit("one", snap, cwd));
  assert.equal(runHook(dir, edit("two", snap, cwd)), "");

  writeFileSync(join(cwd, ".run-my-agents.json"), JSON.stringify({ ttlMinutes: 25 }));
  runHook(dir, edit("one", file, cwd));
  const output = runHook(dir, edit("two", file, cwd));
  assert.match(output, /drops in 25 min/);

  // Env vars override .run-my-agents.json
  assert.equal(runHook(dir, edit("three", file, cwd), { RUN_MY_AGENTS_MODE: "off" }), "");
});

test("a locked file stays locked when its repo ignores it", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "a.lock.ts");
  writeFileSync(join(cwd, ".run-my-agents.json"), JSON.stringify({ ignore: ["*.ts"] }));
  const env = { RUN_MY_AGENTS_LOCK: "a.lock.ts" };
  runHook(dir, edit("one", file, cwd), env);
  assert.notEqual(runHook(dir, edit("two", file, cwd), env), "");
});

test("short TTL in one repo does not expire another repo's live claims", () => {
  const { dir, cwd: repoA } = setup();
  const repoB = join(dirname(repoA), "project-b");
  mkdirSync(repoB, { recursive: true });
  writeFileSync(join(repoA, ".run-my-agents.json"), JSON.stringify({ ttlMinutes: 25 }));
  writeFileSync(join(repoB, ".run-my-agents.json"), JSON.stringify({ ttlMinutes: 1 }));

  const fileA = join(repoA, "a.ts");
  const fileB = join(repoB, "b.ts");
  runHook(dir, edit("one", fileA, repoA));
  runHook(dir, edit("two", fileB, repoB));

  const output = runHook(dir, edit("three", fileA, repoA));
  assert.match(output, /drops in 25 min/);
});

test("warning includes the other session's latest message from transcript_path", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "api.ts");
  const transcript = join(cwd, "one.jsonl");
  writeFileSync(
    transcript,
    [
      JSON.stringify({ type: "user", message: { role: "user", content: "Fix the auth bug" } }),
      JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Refactoring token refresh\nin api.ts" }] } }),
      JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id: "t1", name: "Edit", input: {} }] } }),
    ].join("\n"),
  );

  runHook(dir, { ...edit("one", file, cwd), transcript_path: transcript });
  const out = JSON.parse(runHook(dir, edit("two", file, cwd)));
  const reason = out.hookSpecificOutput.permissionDecisionReason;
  assert.match(reason, /Its latest message: "Refactoring token refresh in api\.ts"\./);
  const claimJson = JSON.parse(reason.split("run-my-agents-claim: ")[1]);
  assert.equal(claimJson.latestMessage, "Refactoring token refresh in api.ts");
});

test("missing or unreadable transcript_path does not break the warning", () => {
  const { dir, cwd } = setup();
  const file = join(cwd, "api.ts");
  runHook(dir, { ...edit("one", file, cwd), transcript_path: join(dir, "missing.jsonl") });
  const out = JSON.parse(runHook(dir, edit("two", file, cwd)));
  const reason = out.hookSpecificOutput.permissionDecisionReason;
  assert.doesNotMatch(reason, /Its latest message:/);
  const claimJson = JSON.parse(reason.split("run-my-agents-claim: ")[1]);
  assert.equal(claimJson.latestMessage, null);
});

test("RUN_MY_AGENTS_LOCK keeps blocking edits until the holding session ends", () => {
  const { dir, cwd } = setup();
  const migration = join(cwd, "migrations", "001_init.sql");
  mkdirSync(join(cwd, "migrations"), { recursive: true });
  writeFileSync(migration, "");
  const env = { RUN_MY_AGENTS_LOCK: "migrations/**,*.sql" };

  assert.equal(runHook(dir, edit("one", migration, cwd), env), "");
  const firstBlock = JSON.parse(runHook(dir, edit("two", migration, cwd), env));
  assert.equal(firstBlock.hookSpecificOutput.permissionDecision, "deny");
  assert.match(firstBlock.hookSpecificOutput.permissionDecisionReason, /"retry":"blocked"/);

  const retryBlock = JSON.parse(runHook(dir, edit("two", migration, cwd), env));
  assert.equal(retryBlock.hookSpecificOutput.permissionDecision, "deny");
  assert.match(retryBlock.hookSpecificOutput.permissionDecisionReason, /"retry":"blocked"/);

  assert.equal(runHook(dir, { session_id: "one", cwd, hook_event_name: "SessionEnd" }, env), "");
  assert.equal(runHook(dir, edit("two", migration, cwd), env), "");
});

test("two live sessions in one working folder get one worktree note, once per pair (#10)", () => {
  const { dir, cwd } = setup();
  const noteOf = (out) => (out ? JSON.parse(out).hookSpecificOutput.additionalContext : "");
  assert.equal(runHook(dir, edit("aaaa1111", join(cwd, "a.ts"), cwd)), "");
  const note = noteOf(runHook(dir, edit("bbbb2222", join(cwd, "b.ts"), cwd)));
  assert.match(note, /git worktree add/);
  assert.match(note, /aaaa1111/);
  assert.equal(runHook(dir, edit("bbbb2222", join(cwd, "c.ts"), cwd)), "", "same pair is not told twice");
  assert.equal(runHook(dir, edit("aaaa1111", join(cwd, "d.ts"), cwd)), "", "the other side of the pair is not told again");
});

test("sessions in different folders get no worktree note (#10)", () => {
  const { dir, cwd } = setup();
  const other = join(cwd, "..", "other");
  mkdirSync(other);
  runHook(dir, edit("aaaa1111", join(cwd, "a.ts"), cwd));
  assert.equal(runHook(dir, edit("bbbb2222", join(other, "b.ts"), other)), "");
});
