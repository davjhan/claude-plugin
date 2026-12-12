import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createKeys } from "../src/helper/keys.mjs";

function session(id, app = "terminal") {
  return { id, app, owner: { tty: `ttys00${id.at(-1)}` } };
}

// Three sessions on keys 1–3; the second shows lights only, so the joystick skips it.
// hasText says whether Claude Desktop's message box has text: true, false, or null when unknown.
// listening says whether Claude is listening to the microphone. muteButton is the call button
// Claude Desktop shows, "Mute" or "Unmute", or null when no call is open.
function setup({ hasText = null, listening = false, muteButton = null } = {}) {
  const slots = [session("s1"), session("s2", null), session("s3"), null, null, null];
  const items = new Map(slots.filter(Boolean).map((item) => [item.id, item]));
  const seen = [];
  const sessions = { slots: () => slots, items, selectedId: null, markSeen: (id) => seen.push(id) };
  const focused = [];
  const opened = [];
  const dictated = [];
  const approvals = [];
  const mutePresses = [];
  const cancels = [];
  const call = { muteButton, listening };
  const reports = [];
  const keys = createKeys({
    sessions,
    refresh: () => {},
    report: (message) => reports.push(message),
    onActivity: () => {},
    isStopped: () => false,
    focus: async (target) => {
      focused.push(target.id);
    },
    openNew: async (target) => {
      opened.push(target.id);
    },
    dictate: async () => {
      dictated.push(sessions.selectedId);
      return "Sent Cmd+D for dictation.";
    },
    hasText: () => hasText,
    cancel: async (clear) => {
      cancels.push(clear);
      return clear ? "clear" : "escape";
    },
    isListening: () => call.listening,
    pressMute: async () => {
      mutePresses.push(call.muteButton);
      const pressed = call.muteButton;
      if (pressed) call.muteButton = pressed === "Mute" ? "Unmute" : "Mute";
      return pressed;
    },
    approve: async (waiting) => {
      approvals.push(waiting);
      return waiting ? "approve" : "send";
    },
  });
  return { keys, sessions, focused, opened, dictated, approvals, reports, seen, mutePresses, call, cancels };
}

async function press(keys, identifier) {
  keys.handle({ identifier, action: "press" });
  keys.handle({ identifier, action: "release" });
  // Input follows a release with a click for the same press.
  keys.handle({ identifier, action: "click" });
  await delay(5);
}

test("an Agent Key brings its session forward once per press", async () => {
  const { keys, sessions, focused, reports } = setup();
  await press(keys, "claude.agent.3");
  assert.deepEqual(focused, ["s3"]);
  assert.equal(sessions.selectedId, "s3");
  assert.equal(reports.at(-1), "Selected ttys003 in Terminal.");

  // A click without a press, as some keys send, counts too.
  keys.handle({ identifier: "claude.agent.1", action: "click" });
  await delay(5);
  assert.deepEqual(focused, ["s3", "s1"]);

  await press(keys, "claude.agent.5");
  assert.equal(reports.at(-1), "No focusable Claude Code session is available.");
  // Keys outside the Claude layer are ignored.
  await press(keys, "other.key");
  assert.deepEqual(focused, ["s3", "s1"]);
});

test("the joystick wraps through sessions that can be brought forward", async () => {
  const { keys, focused } = setup();
  // With nothing selected, previous goes to the last session and next to the first.
  await press(keys, "claude.session.previous");
  await press(keys, "claude.session.next");
  await press(keys, "claude.session.next");
  assert.deepEqual(focused, ["s3", "s1", "s3"]);
});

test("New Chat opens next to the selected session", async () => {
  const { keys, sessions, opened } = setup();
  await press(keys, "claude.new");
  sessions.selectedId = "s3";
  await press(keys, "claude.new");
  assert.deepEqual(opened, ["s1", "s3"]);
});

test("Submit sends typed text once per press without changing the selection", async () => {
  const { keys, sessions, focused, approvals, reports } = setup({ hasText: true });
  sessions.selectedId = "s3";
  await press(keys, "claude.submit");
  assert.deepEqual(approvals, [false]);
  assert.deepEqual(focused, []);
  assert.equal(sessions.selectedId, "s3");
  assert.equal(reports.at(-1), "send");
});

test("Submit approves when the message box is empty, so a waiting prompt is answered", async () => {
  const { keys, approvals } = setup({ hasText: false });
  await press(keys, "claude.submit");
  assert.deepEqual(approvals, [true]);
});

test("Submit approves when the selected session waits on a prompt, even with text typed", async () => {
  const { keys, sessions, approvals } = setup({ hasText: true });
  sessions.selectedId = "s1";
  sessions.items.get("s1").state = "waiting";
  await press(keys, "claude.submit");
  assert.deepEqual(approvals, [true]);
});

test("the Microphone key sends dictation once per press without changing the selection", async () => {
  const { keys, sessions, focused, dictated, reports } = setup();
  sessions.selectedId = "s3";
  await press(keys, "claude.voice");
  assert.deepEqual(dictated, ["s3"]);
  assert.deepEqual(focused, []);
  assert.equal(sessions.selectedId, "s3");
  assert.equal(reports.at(-1), "Sent Cmd+D for dictation.");
});

test("Cancel / Clear clears typed text, and otherwise sends Escape", async () => {
  const typed = setup({ hasText: true });
  await press(typed.keys, "claude.cancel");
  assert.deepEqual(typed.cancels, [true]);
  assert.equal(typed.reports.at(-1), "clear");
  // An empty box, or one that can't be read, gets Escape: nothing is selected and deleted blindly.
  const empty = setup({ hasText: false });
  await press(empty.keys, "claude.cancel");
  const unknown = setup();
  await press(unknown.keys, "claude.cancel");
  assert.deepEqual([...empty.cancels, ...unknown.cancels], [false, false]);
});

test("during a Claude Desktop call the Microphone key mutes, then unmutes", async () => {
  const { keys, dictated, mutePresses, reports } = setup({ listening: true, muteButton: "Mute" });
  await press(keys, "claude.voice");
  assert.equal(keys.muted, true);
  assert.equal(reports.at(-1), "Muted the Claude Desktop call.");
  await press(keys, "claude.voice");
  assert.equal(keys.muted, false);
  assert.equal(reports.at(-1), "Unmuted the Claude Desktop call.");
  assert.deepEqual(mutePresses, ["Mute", "Unmute"]);
  assert.deepEqual(dictated, []);
});

test("without a call the Microphone key dictates, and doesn't look for a call when nothing listens", async () => {
  const quiet = setup();
  await press(quiet.keys, "claude.voice");
  assert.deepEqual(quiet.mutePresses, []);
  assert.deepEqual(quiet.dictated, [null]);
  // Dictating: Claude listens but shows no call, so the key stops dictation.
  const dictating = setup({ listening: true });
  await press(dictating.keys, "claude.voice");
  assert.deepEqual(dictating.mutePresses, [null]);
  assert.deepEqual(dictating.dictated, [null]);
  assert.equal(dictating.keys.muted, false);
});

test("a muted call is unmuted even when muting stopped the recording", async () => {
  const { keys, call, mutePresses } = setup({ listening: true, muteButton: "Mute" });
  await press(keys, "claude.voice");
  assert.equal(keys.muted, true);
  // keys.muted keeps the key looking for the call while Claude no longer listens.
  call.listening = false;
  await press(keys, "claude.voice");
  assert.deepEqual(mutePresses, ["Mute", "Unmute"]);
  assert.equal(keys.muted, false);
});

test("muted is forgotten when Claude starts listening again", async () => {
  const { keys } = setup({ listening: true, muteButton: "Mute" });
  await press(keys, "claude.voice");
  keys.listeningStarted();
  assert.equal(keys.muted, false);
});

test("a session a key brings forward is marked seen, and one that fails to come forward isn't", async () => {
  const { keys, seen } = setup();
  await press(keys, "claude.agent.3");
  await press(keys, "claude.session.next");
  assert.deepEqual(seen, ["s3", "s1"]);
  // Key 5 is empty, so nothing comes forward.
  await press(keys, "claude.agent.5");
  assert.deepEqual(seen, ["s3", "s1"]);
});

test("with the message box unknown, Approve / Send approves only when the selected session waits", async () => {
  const { keys, sessions, approvals, focused, reports } = setup();
  // Nothing selected: Enter sends the message box.
  await press(keys, "claude.approve");
  sessions.selectedId = "s1";
  sessions.items.get("s1").state = "working";
  await press(keys, "claude.approve");
  sessions.items.get("s1").state = "waiting";
  await press(keys, "claude.approve");
  assert.deepEqual(approvals, [false, false, true]);
  assert.equal(reports.at(-1), "approve");
  assert.deepEqual(focused, []);
});

test("the last ten keys are kept with what each did, for status", async () => {
  const { keys } = setup();
  await press(keys, "claude.agent.3");
  await press(keys, "claude.agent.5");
  assert.deepEqual(keys.recent.map(({ identifier, result }) => [identifier, result]), [
    ["claude.agent.3", "Selected ttys003 in Terminal."],
    ["claude.agent.5", "No focusable Claude Code session is available."],
  ]);
  for (let index = 0; index < 10; index++) await press(keys, "claude.voice");
  assert.equal(keys.recent.length, 10);
  assert.ok(keys.recent.every(({ identifier }) => identifier === "claude.voice"));
});
