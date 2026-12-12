// What happens when a Claude key on the device is pressed: an Agent Key brings its session forward,
// the joystick moves to the next or previous session, and New Chat opens a session next to the
// selected one. On the Claude-Desktop layer, Microphone mutes or unmutes a Claude Desktop call, or
// otherwise sends Cmd+D for dictation, and Submit (or
// Approve / Send from older layers) approves a waiting prompt or sends the message box. Other keys in
// the layer are plain keystrokes that Input sends itself. Cancel / Clear empties the message box, or
// sends Escape when it is empty.
import { appOf } from "../sessions/apps.mjs";
import { focusSession, newSession } from "../sessions/open-session.mjs";
import { pressCallMute } from "../voice/call-mute.mjs";
import { approveOrSend, cancelOrClear, toggleDictation } from "./keystrokes.mjs";

const AGENT_KEY = /^claude\.agent\.([1-6])$/;
const SESSION_KEY = /^claude\.session\.(next|previous)$/;
const NEW_CHAT_KEY = "claude.new";
const VOICE_KEY = "claude.voice";
const APPROVE_KEY = "claude.approve";
const SUBMIT_KEY = "claude.submit";
const CANCEL_KEY = "claude.cancel";
const MAX_QUEUED = 8;
const RECENT_KEYS = 10;
// Input reports a release and then a click for the same press; the click is ignored within this time.
const CLICK_AFTER_RELEASE = 80;

function isClaudeKey(identifier) {
  if ([NEW_CHAT_KEY, VOICE_KEY, APPROVE_KEY, SUBMIT_KEY, CANCEL_KEY].includes(identifier)) return true;
  return AGENT_KEY.test(identifier) || SESSION_KEY.test(identifier);
}

// sessions: the Sessions list.  refresh(): redraws the lights.  report(message): the last action, for status.
// onActivity(): keeps the helper from shutting down.  isStopped(): true once the helper is stopping.
// hasText(): whether Claude Desktop's message box has text to send: true, false, or null when unknown.
// isListening(): whether Claude is listening to the microphone.
// focus and openNew bring a session forward and open a new one, dictate sends Cmd+D, pressMute presses
// a Claude Desktop call's Mute or Unmute button and returns which, and approve sends Cmd+Enter or
// Enter; tests replace them.
export function createKeys({
  sessions, refresh, report, onActivity, isStopped, hasText = () => null, isListening = () => false,
  focus = focusSession, openNew = newSession, dictate = toggleDictation, pressMute = pressCallMute,
  approve = approveOrSend, cancel = cancelOrClear,
}) {
  const down = new Set();
  // The last few keys Input reported, with what each did, for status.
  const recent = [];
  const releasedAt = new Map();
  const queue = [];
  let running = false;
  // Whether the Microphone key last muted a Claude Desktop call. The key's red light stays off while
  // it is true.
  let muted = false;

  // A key counts once: on release after a press, or on a click Input sends without a press.
  function countsAsPress(identifier, action) {
    if (action === "release") {
      if (!down.delete(identifier)) return false;
      releasedAt.set(identifier, Date.now());
      return true;
    }
    if (action !== "click") return false;
    if (down.has(identifier)) return false;
    const sinceRelease = Date.now() - (releasedAt.get(identifier) ?? 0);
    return sinceRelease >= CLICK_AFTER_RELEASE;
  }

  // The joystick moves through the sessions that can be brought forward, wrapping around.
  // Sessions without an app show lights only and are skipped.
  function neighbourSession(identifier) {
    const focusable = sessions.slots().filter((slot) => slot?.app);
    if (!focusable.length) return null;
    let step = 1;
    if (identifier.endsWith(".previous")) step = -1;
    let current = focusable.findIndex(({ id }) => id === sessions.selectedId);
    // With nothing selected, next goes to the first session and previous to the last one.
    if (current < 0 && step < 0) current = 0;
    return focusable[(current + step + focusable.length) % focusable.length];
  }

  function targetSession(identifier) {
    const agent = AGENT_KEY.exec(identifier);
    if (agent) return sessions.slots()[Number(agent[1]) - 1];
    return neighbourSession(identifier);
  }

  // Whether Submit should approve (Cmd+Enter) rather than send (Enter). Claude Desktop doesn't say
  // which session is in front, so the selected one stands in: the last one picked from the device or
  // sent a prompt. If it waits on a prompt, Submit approves. Otherwise an empty message box means
  // there is nothing to send, so Submit approves whatever prompt is showing; with text, or when the
  // box can't be read, Enter sends it. Plain Enter does nothing on a permission prompt.
  function shouldApprove() {
    if (sessions.items.get(sessions.selectedId)?.state === "waiting") return true;
    return hasText() === false;
  }

  // A call is only looked for while Claude listens, or after muting one, since muting may stop the
  // recording. Claude Desktop has no mute shortcut, so the call's button is pressed. Without a call,
  // the key dictates. The red light follows the microphone itself (voice/listening.mjs).
  async function microphone() {
    if (isListening() || muted) {
      const pressed = await pressMute();
      if (pressed) {
        muted = pressed === "Mute";
        refresh();
        return muted ? "Muted the Claude Desktop call." : "Unmuted the Claude Desktop call.";
      }
      muted = false;
    }
    return dictate();
  }

  // Runs one key and returns the message status shows for it.
  async function runKey(identifier) {
    if (identifier === VOICE_KEY) return microphone();
    if (identifier === SUBMIT_KEY || identifier === APPROVE_KEY) return approve(shouldApprove());
    if (identifier === CANCEL_KEY) return cancel(hasText() === true);
    if (identifier === NEW_CHAT_KEY) {
      const selected = sessions.items.get(sessions.selectedId) ?? sessions.slots()[0];
      await openNew(selected);
      return "Opened a new Claude Code session.";
    }
    const session = targetSession(identifier);
    if (!session) throw new Error("No focusable Claude Code session is available.");
    await focus(session);
    sessions.selectedId = session.id;
    sessions.markSeen(session.id);
    refresh();
    // focus has already refused a session without an app.
    return appOf(session).describeSelection(session);
  }

  // Keys run one at a time, in the order they were pressed.
  async function runQueue() {
    if (running) return;
    running = true;
    try {
      while (queue.length && !isStopped()) {
        const identifier = queue.shift();
        let result;
        try {
          result = await runKey(identifier);
        } catch (error) {
          result = error.message;
        }
        report(result);
        recent.push({ identifier, result, at: new Date().toISOString() });
        if (recent.length > RECENT_KEYS) recent.shift();
      }
    } finally {
      running = false;
    }
  }

  // Input's keyTriggered event: { identifier, action } with action "press", "release" or "click".
  function handle({ identifier, action }) {
    if (!isClaudeKey(identifier)) return;
    if (action === "press") {
      down.add(identifier);
      return;
    }
    if (!countsAsPress(identifier, action)) return;
    onActivity();
    if (queue.length < MAX_QUEUED) queue.push(identifier);
    void runQueue();
  }

  // Forgets keys held down, for example after the device or layer changed.
  function reset() {
    down.clear();
    releasedAt.clear();
  }

  return {
    handle,
    reset,
    get muted() {
      return muted;
    },
    // A recording that starts again is a new call or dictation, so an old mute no longer applies.
    listeningStarted() {
      muted = false;
    },
    get recent() {
      return recent.map((entry) => ({ ...entry }));
    },
  };
}
