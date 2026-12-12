import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { desktopSessionState, openDesktopSessions } from "../src/sessions/desktop-sessions.mjs";
import { hookEvent, parseOwner } from "../src/sessions/identify.mjs";
import { focusSession, newSession } from "../src/sessions/open-session.mjs";
import { Sessions } from "../src/sessions/sessions.mjs";

// These cover macOS apps, so they run as on macOS whichever system runs the tests.
function focusOnMac(session, ownerLookup, execute) {
  return focusSession(session, ownerLookup, execute, "darwin");
}

function openOnMac(session, ownerLookup, execute) {
  return newSession(session, ownerLookup, execute, "darwin");
}

const owner = { pid: 100, tty: "ttys007", started: "Tue Nov 10 12:00:00 2026" };
const env = { TERM_PROGRAM: "Apple_Terminal" };
// These tests describe macOS. Passing the platform lets them run on Linux too.
const mac = { platform: "darwin", windows: false };
const event = (name, id = "session-1", processOwner = owner, at = 100) => hookEvent(
  { session_id: id, hook_event_name: name, cwd: "/private/tmp/project", prompt: "secret", tool_input: { content: "private" } },
  processOwner, env, at, mac,
);

test("Claude hooks preserve session identity and strip prompt and tool data", () => {
  const submitted = event("UserPromptSubmit");
  assert.deepEqual(Object.keys(submitted), ["id", "event", "at", "owner", "cwd", "app"]);
  assert.equal(submitted.app, "terminal");
  const raw = { session_id: "session-1", hook_event_name: "SessionStart" };
  assert.equal(hookEvent(raw, owner, { ...env, TMUX: "active" }, undefined, mac).app, null);
  assert.equal(hookEvent(raw, owner, { ...env, CLAUDE_CODE_REMOTE: "true" }), null);
  assert.equal(hookEvent({ ...raw, agent_id: "subagent" }, owner, env), null);
  assert.equal(hookEvent(raw, owner, { ...env, CLAUDE_JOB_DIR: "/private/tmp/jobs/session-1" }), null);
});

test("Agent Key slots remain stable across state changes and release on session end", () => {
  const sessions = new Sessions();
  const other = { ...owner, pid: 101, tty: "ttys008" };
  sessions.receive(event("SessionStart"));
  sessions.receive(event("SessionStart", "session-2", other));
  sessions.receive(event("UserPromptSubmit", "session-2", other, 200));
  sessions.receive(event("PermissionRequest", "session-2", other, 300));
  assert.deepEqual(sessions.slots().slice(0, 2).map(({ state }) => state), ["idle", "waiting"]);
  assert.equal(sessions.receive(event("Stop", "session-2", other, 250)), false);
  sessions.receive(event("StopFailure", "session-2", other, 400));
  assert.equal(sessions.slots()[1].state, "error");
  assert.equal(sessions.receive(event("SessionEnd", "session-2", owner, 450)), false);
  assert.equal(sessions.receive(event("SessionEnd", "session-2", { pid: other.pid }, 500)), true);
  assert.equal(sessions.slots()[1], null);
  assert.equal(sessions.receive(event("PostToolUse", "session-2", other, 501)), false);
  assert.equal(sessions.receive(event("SessionStart", "session-2", other, 600)), true);
});

test("a session a key opens goes off until its next hook event", () => {
  const sessions = new Sessions();
  sessions.receive(event("SessionStart"));
  sessions.receive(event("UserPromptSubmit", "session-1", owner, 200));
  sessions.receive(event("Stop", "session-1", owner, 300));
  assert.equal(sessions.markSeen("session-1"), true);
  assert.equal(sessions.slots()[0].seen, true);
  // The state stays for status; only the key's light goes off.
  assert.equal(sessions.slots()[0].state, "complete");
  assert.equal(sessions.markSeen("session-1"), false);
  // The next event lights it again, whatever its state.
  sessions.receive(event("UserPromptSubmit", "session-1", owner, 400));
  assert.equal(sessions.slots()[0].seen, undefined);
  assert.equal(sessions.slots()[0].state, "working");
  // Waiting and failed sessions go off too once opened.
  sessions.receive(event("PermissionRequest", "session-1", owner, 500));
  assert.equal(sessions.markSeen("session-1"), true);
  sessions.receive(event("StopFailure", "session-1", owner, 600));
  assert.equal(sessions.markSeen("session-1"), true);
  assert.equal(sessions.status()[0].seen, true);
  assert.equal(sessions.markSeen("missing"), false);
});

test("navigation passes the exact verified TTY to AppleScript and refuses a reused PID", async () => {
  const update = event("SessionStart");
  let execution;
  await focusOnMac(update, async () => owner, async (...args) => { execution = args; });
  assert.equal(execution[0], "/usr/bin/osascript");
  assert.equal(execution[1].at(-1), "/dev/ttys007");
  execution = null;
  await assert.rejects(focusOnMac(update, async () => ({ ...owner, started: "later" }), () => { execution = true; }), /closed/);
  assert.equal(execution, null);
});

test("sessions record which supported terminal they run in", () => {
  const raw = { session_id: "session-1", hook_event_name: "SessionStart" };
  const terminal = (environment) => hookEvent(raw, owner, environment, undefined, mac).app;
  assert.equal(terminal({ TERM_PROGRAM: "iTerm.app" }), "iterm2");
  assert.equal(terminal({ TERM_PROGRAM: "ghostty" }), "ghostty");
  assert.equal(terminal({ TERM_PROGRAM: "ghostty", STY: "screen" }), null);
  assert.equal(terminal({ TERM_PROGRAM: "vscode" }), null);
  assert.equal(terminal({}), null);
});

test("navigation and new sessions run the script for the session's terminal", async () => {
  const calls = [];
  const execute = async (...args) => { calls.push(args); };
  for (const terminal of ["terminal", "iterm2", "ghostty"]) {
    const session = { owner, app: terminal, cwd: "/private/tmp/project" };
    await focusOnMac(session, async () => owner, execute);
    await openOnMac(session, async () => owner, execute);
  }
  const scripts = calls.map(([, args]) => args[1]);
  assert.equal(new Set(scripts).size, 6);
  assert.match(scripts[2], /application id "com\.googlecode\.iterm2"/);
  assert.match(scripts[3], /application id "com\.googlecode\.iterm2"/);
  assert.match(scripts[3], /create tab with default profile/);
  assert.match(scripts[4], /application "Ghostty"/);
  assert.match(scripts[5], /new tab in targetWindow/);
  assert.deepEqual(calls[3][1].slice(2), ["/dev/ttys007", "/private/tmp/project"]);
  await assert.rejects(focusOnMac({ owner, app: null }, async () => owner, execute), /outside Terminal, iTerm2, Ghostty, kitty, WezTerm, tmux and Claude Desktop/);
  await assert.rejects(openOnMac({ owner, app: null, cwd: "/" }, async () => owner, execute), /Select an active/);
  assert.equal(calls.length, 6);
});

test("terminal script failures name the app that needs attention", async () => {
  const fail = (stderr) => async () => { throw Object.assign(new Error("osascript failed"), { stderr }); };
  const session = (app) => ({ owner, app, cwd: "/private/tmp/project" });
  await assert.rejects(focusOnMac(session("iterm2"), async () => owner, fail("execution error: (-1743)")),
    /control iTerm2 in macOS Privacy/);
  await assert.rejects(focusOnMac(session("ghostty"), async () => owner, fail("syntax error (-2741)")), /Update Ghostty/);
  await assert.rejects(openOnMac(session("ghostty"), async () => owner, fail("boom")),
    (error) => error.message === "Could not open a new Claude Code session in Ghostty." && error.cause.stderr === "boom");
});

const desktopId = "local_99c57292-aaaa";
const desktopOwner = { pid: 200, tty: null, started: "Wed Dec 2 14:04:36 2026" };
const desktopEnv = { CLAUDE_CODE_ENTRYPOINT: "claude-desktop", CLAUDE_CODE_HOST_SESSION_ID: desktopId };

function desktopEvent(name, at, processOwner = desktopOwner, id = "desktop-1") {
  const raw = { session_id: id, hook_event_name: name, cwd: "/private/tmp/project" };
  return hookEvent(raw, processOwner, desktopEnv, at);
}

// A stand-in for desktopSessionState that always answers `state` and records which sessions it read.
function fakeSessionFiles(state) {
  const read = [];
  const readState = async (id) => {
    read.push(id);
    return state;
  };
  return { read, readState };
}

test("ps output without a TTY still identifies the process", () => {
  assert.deepEqual(parseOwner(200, "??       Wed Dec  2 14:04:36 2026\n"), desktopOwner);
  assert.deepEqual(parseOwner(100, "ttys007  Tue Nov 10 12:00:00 2026"), owner);
  assert.equal(parseOwner(100, ""), null);
});

test("Claude Desktop sessions are recognised from the hook environment", () => {
  const raw = { session_id: "desktop-1", hook_event_name: "UserPromptSubmit", cwd: "/private/tmp/project" };
  const update = hookEvent(raw, desktopOwner, desktopEnv, 100);
  assert.equal(update.app, "desktop");
  assert.equal(update.desktopId, desktopId);

  const badId = { ...desktopEnv, CLAUDE_CODE_HOST_SESSION_ID: "../other" };
  assert.equal(hookEvent(raw, desktopOwner, badId), null);
  const cloud = { ...desktopEnv, CLAUDE_CODE_REMOTE: "true" };
  assert.equal(hookEvent(raw, desktopOwner, cloud), null);

  // A process without a TTY outside Claude Desktop is ignored, except to end a session it owned.
  assert.equal(hookEvent(raw, desktopOwner, { TERM_PROGRAM: "ghostty" }), null);
  const end = hookEvent({ ...raw, hook_event_name: "SessionEnd" }, { pid: 100 }, env);
  assert.equal(end.event, "SessionEnd");
});

test("desktop sessions take a key on their first prompt and keep it while the app stops them", () => {
  const sessions = new Sessions();

  // Claude Desktop's spare sessions start without a prompt and don't take a key.
  assert.equal(sessions.receive(desktopEvent("SessionStart", 100)), false);
  assert.equal(sessions.slots()[0], null);
  assert.equal(sessions.receive(desktopEvent("UserPromptSubmit", 200)), true);
  sessions.receive(desktopEvent("Stop", 300));

  // The app stops the session's process: the key stays, with its last state.
  assert.equal(sessions.receive(desktopEvent("SessionEnd", 400)), true);
  assert.equal(sessions.slots()[0].state, "complete");
  assert.equal(sessions.slots()[0].stoppedAt, 400);
  assert.deepEqual(sessions.status()[0], {
    name: "project · desktop-", state: "complete", tty: null, app: "desktop", stopped: true, seen: false, selected: true,
  });

  // The app resumes the session in a new process: the key and its state stay.
  const resumed = { ...desktopOwner, pid: 201 };
  assert.equal(sessions.receive(desktopEvent("SessionStart", 500, resumed)), true);
  assert.equal(sessions.slots()[0].state, "complete");
  assert.equal(sessions.slots()[0].stoppedAt, undefined);
  // Events from the old process are ignored from then on.
  assert.equal(sessions.receive(desktopEvent("PermissionRequest", 600, desktopOwner)), false);
  assert.equal(sessions.receive(desktopEvent("PermissionRequest", 600, resumed)), true);

  // A session whose process ended without SessionEnd is stopped, not removed.
  const exited = { ...desktopOwner, pid: 2 ** 22 + 12345 };
  sessions.receive(desktopEvent("UserPromptSubmit", 700, exited, "desktop-2"));
  sessions.prune(800);
  assert.equal(sessions.items.get("desktop-2").stoppedAt, 800);
});

test("after /clear in Claude Desktop the new conversation takes over the session's key", () => {
  const sessions = new Sessions();
  sessions.receive(desktopEvent("UserPromptSubmit", 100));
  // Another desktop session keeps its own key throughout.
  const otherEnv = { ...desktopEnv, CLAUDE_CODE_HOST_SESSION_ID: "local_other" };
  const otherRaw = { session_id: "desktop-9", hook_event_name: "UserPromptSubmit", cwd: "/private/tmp/other" };
  sessions.receive(hookEvent(otherRaw, { ...desktopOwner, pid: 300 }, otherEnv, 150));

  // /clear ends the conversation's process and starts a new conversation in a new process.
  sessions.receive(desktopEvent("SessionEnd", 200));
  const cleared = { ...desktopOwner, pid: 201 };
  assert.equal(sessions.receive(desktopEvent("SessionStart", 300, cleared, "desktop-2")), false);
  assert.equal(sessions.receive(desktopEvent("UserPromptSubmit", 400, cleared, "desktop-2")), true);

  const ids = sessions.slots().filter(Boolean).map(({ id }) => id);
  assert.deepEqual(ids, ["desktop-9", "desktop-2"]);
  assert.equal(sessions.selectedId, "desktop-2");
});

test("a stopped desktop session frees its key only once Claude Desktop archives or deletes it", async () => {
  const sessions = new Sessions();
  sessions.receive(desktopEvent("UserPromptSubmit", 100));
  sessions.receive(desktopEvent("SessionEnd", 1000));

  // Within two seconds of SessionEnd the session file isn't read: archiving hasn't been written yet.
  const early = fakeSessionFiles("archived");
  assert.equal(await sessions.releaseArchived(early.readState, 2500), false);
  assert.deepEqual(early.read, []);

  // An active or unreadable session file keeps the key.
  for (const state of ["active", "unknown"]) {
    const files = fakeSessionFiles(state);
    assert.equal(await sessions.releaseArchived(files.readState, 3000), false);
    assert.deepEqual(files.read, [desktopId]);
  }

  // An archived or deleted session frees it.
  assert.equal(await sessions.releaseArchived(fakeSessionFiles("archived").readState, 3000), true);
  assert.equal(sessions.slots()[0], null);
  sessions.receive(desktopEvent("UserPromptSubmit", 4000));
  sessions.receive(desktopEvent("SessionEnd", 5000));
  assert.equal(await sessions.releaseArchived(fakeSessionFiles("missing").readState, 7000), true);

  // A running desktop session is never checked.
  sessions.receive(desktopEvent("UserPromptSubmit", 8000));
  const running = fakeSessionFiles("archived");
  assert.equal(await sessions.releaseArchived(running.readState, 99999), false);
  assert.deepEqual(running.read, []);
});

test("Claude Desktop session files report active, archived and deleted sessions", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "worklouder-desktop-test-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  const folder = join(base, "account", "organization");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "local_active.json"), JSON.stringify({ isArchived: false }));
  await writeFile(join(folder, "local_archived.json"), JSON.stringify({ isArchived: true }));
  await writeFile(join(folder, "local_broken.json"), "{");

  assert.equal(await desktopSessionState("local_active", base), "active");
  assert.equal(await desktopSessionState("local_archived", base), "archived");
  assert.equal(await desktopSessionState("local_gone", base), "missing");
  assert.equal(await desktopSessionState("local_broken", base), "unknown");
  assert.equal(await desktopSessionState("../account", base), "unknown");
  // Without Claude Desktop's session folders the answer is unknown, so no key is freed.
  assert.equal(await desktopSessionState("local_active", join(base, "absent")), "unknown");
  const empty = join(base, "empty");
  await mkdir(join(empty, "account"), { recursive: true });
  assert.equal(await desktopSessionState("local_active", empty), "unknown");
});

test("Claude Desktop sessions open through its links and then come to the front", async () => {
  const commands = [];
  const execute = async (path, args) => {
    commands.push([path, args]);
  };
  const ownerLookups = [];
  const lookupOwner = async (pid) => {
    ownerLookups.push(pid);
  };
  const session = { app: "desktop", desktopId, owner: desktopOwner, cwd: "/Users/me/my project" };
  const scratch = "/Users/me/Library/Application Support/Claude/scratch-workspaces/a/b/scratch-1";

  await focusOnMac(session, lookupOwner, execute);
  await openOnMac(session, lookupOwner, execute);
  await openOnMac({ ...session, cwd: scratch }, lookupOwner, execute);

  const activate = ["/usr/bin/open", ["-b", "com.anthropic.claudefordesktop"]];
  assert.deepEqual(commands, [
    ["/usr/bin/open", [`claude://code/continue?session=${desktopId}`]], activate,
    ["/usr/bin/open", ["claude://code/new?folder=%2FUsers%2Fme%2Fmy%20project"]], activate,
    // A session in Claude Desktop's scratch folder opens the new-session page without a folder.
    ["/usr/bin/open", ["claude://code/new"]], activate,
  ]);
  // A stopped session's process is gone, so focusing doesn't check it: the link resumes the session.
  assert.deepEqual(ownerLookups, []);

  await assert.rejects(focusOnMac({ ...session, desktopId: "x" }, lookupOwner, execute), /no session ID/);
  const failing = async () => {
    throw new Error("no app");
  };
  await assert.rejects(focusOnMac(session, lookupOwner, failing), (error) => {
    assert.equal(error.message, "Could not open the Claude Code session in Claude Desktop.");
    assert.equal(error.cause.message, "no app");
    return true;
  });
});

test("the session list survives a helper restart through snapshot and restore", () => {
  const sessions = new Sessions();
  sessions.receive(event("SessionStart", "session-1"));
  sessions.receive(event("UserPromptSubmit", "session-2", { ...owner, pid: 101, tty: "ttys008" }));
  sessions.markSeen("session-1");
  const saved = JSON.parse(JSON.stringify(sessions.snapshot()));

  const restarted = new Sessions();
  assert.equal(restarted.restore(saved), true);
  assert.deepEqual(restarted.status(), sessions.status());
  assert.equal(restarted.selectedId, "session-2");
  // Events keep working on restored sessions.
  assert.equal(restarted.receive(event("Stop", "session-1", owner, 200)), true);
  assert.equal(restarted.items.get("session-1").state, "complete");
});

test("restore skips malformed records and a selection that is not in the list", () => {
  const sessions = new Sessions();
  sessions.receive(event("SessionStart", "session-1"));
  const saved = JSON.parse(JSON.stringify(sessions.snapshot()));
  saved.items.push({ id: "../bad", owner: { pid: 5 } }, null, "text");
  saved.selectedId = "gone";
  const restarted = new Sessions();
  restarted.restore(saved);
  assert.deepEqual([...restarted.items.keys()], ["session-1"]);
  assert.equal(restarted.selectedId, null);
  assert.equal(new Sessions().restore(null), false);
  assert.equal(new Sessions().restore({ items: "nope" }), false);
});

// A helper that started after a session's last prompt, such as after a plugin update, still gives it
// a key on its next event. Spare sessions send only SessionStart, so they still take none.
test("a desktop session the helper hasn't seen takes a key on any event but SessionStart", () => {
  const sessions = new Sessions();
  assert.equal(sessions.receive(desktopEvent("SessionStart", 100)), false);
  assert.equal(sessions.receive(desktopEvent("PostToolUse", 200)), true);
  assert.equal(sessions.slots()[0].state, "working");
  const finished = new Sessions();
  assert.equal(finished.receive(desktopEvent("Stop", 300)), true);
  assert.equal(finished.slots()[0].state, "complete");
});

// Claude Desktop's open Code sessions, newest first, for the Agent Keys a fresh helper has free.
test("openDesktopSessions lists the open Code sessions in Claude Desktop's records, newest first", async () => {
  const base = await mkdtemp(join(tmpdir(), "worklouder-desktop-test-"));
  const folder = join(base, "account", "organization");
  await mkdir(folder, { recursive: true });
  const record = (name, fields) => writeFile(join(folder, `${name}.json`), JSON.stringify({
    recordKind: "ccd", cwd: "/Users/me/project", isArchived: false, ...fields,
  }));
  await record("local_old", { sessionId: "local_old", cliSessionId: "old-cli", lastActivityAt: 100 });
  await record("local_new", { sessionId: "local_new", cliSessionId: "new-cli", lastActivityAt: 300 });
  await record("local_archived", { sessionId: "local_archived", cliSessionId: "gone-cli", isArchived: true, lastActivityAt: 400 });
  await record("local_chat", { sessionId: "local_chat", recordKind: "chat", cliSessionId: "chat-cli", lastActivityAt: 500 });
  await record("local_unused", { sessionId: "local_unused", lastActivityAt: 600 });
  await writeFile(join(folder, "local_broken.json"), "{");
  try {
    assert.deepEqual(await openDesktopSessions(base), [
      { id: "new-cli", desktopId: "local_new", cwd: "/Users/me/project", at: 300 },
      { id: "old-cli", desktopId: "local_old", cwd: "/Users/me/project", at: 100 },
    ]);
    assert.deepEqual(await openDesktopSessions(join(base, "nothing")), []);
  } finally {
    await rm(base, { recursive: true, force: true });
  }
});

test("free Agent Keys take Claude Desktop's open sessions until their own events arrive", () => {
  const sessions = new Sessions();
  sessions.receive(desktopEvent("UserPromptSubmit", 100));
  const open = [
    { id: "desktop-1", desktopId, cwd: "/private/tmp/project", at: 900 },
    { id: "desktop-2", desktopId: "local_second", cwd: "/private/tmp/other", at: 800 },
    { id: "desktop-3", desktopId: "local_third", cwd: "/private/tmp/other", at: 700 },
  ];
  // Only free keys are filled, and a session that already has a key keeps it.
  assert.equal(sessions.addDesktopSessions(open, 1000, 2), true);
  assert.deepEqual(sessions.slots().filter(Boolean).map(({ id }) => id), ["desktop-1", "desktop-2"]);
  const added = sessions.slots()[1];
  assert.equal(added.state, "idle");
  assert.equal(added.stoppedAt, 1000);
  assert.equal(sessions.addDesktopSessions(open, 1000, 2), false);

  // The added session has no process yet; its first event, from any process, takes the key over.
  const owner = { ...desktopOwner, pid: 300 };
  const env = { ...desktopEnv, CLAUDE_CODE_HOST_SESSION_ID: "local_second" };
  const event = hookEvent({ session_id: "desktop-2", hook_event_name: "PostToolUse", cwd: "/private/tmp/other" }, owner, env, 1100);
  assert.equal(sessions.receive(event), true);
  assert.equal(sessions.slots()[1].state, "working");
  assert.equal(sessions.slots()[1].stoppedAt, undefined);

  // It survives a helper restart, and pruning leaves it stopped rather than removing it.
  const restored = new Sessions();
  restored.restore(JSON.parse(JSON.stringify(sessions.snapshot())));
  restored.addDesktopSessions(open, 1200);
  restored.prune(1300, () => false);
  assert.deepEqual(restored.slots().filter(Boolean).map(({ id }) => id), ["desktop-1", "desktop-2", "desktop-3"]);
});
