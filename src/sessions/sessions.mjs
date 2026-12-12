// The helper's list of Claude Code sessions. Each hook event updates one session; the first six
// sessions are the six Agent Keys. This file holds the rules only: it runs no commands and reads
// no files itself, except through the functions passed to prune and releaseArchived.
import { basename } from "node:path";
import { desktopSessionState } from "./desktop-sessions.mjs";
import { EVENT_STATES } from "./events.mjs";
import { isDesktopId, isRunning, sameOwner, SESSION_ID, TTY } from "./identify.mjs";

const AGENT_KEYS = 6;
const MAX_SESSIONS = 64;
// Remembers recently ended sessions, so a late event can't bring one back.
const MAX_ENDED = 64;
// Archiving writes isArchived about a second after SessionEnd reaches the hook, so the check waits.
const ARCHIVE_DELAY = 2000;
// Sessions a snapshot keeps, oldest first: the six on keys and the next ones in line. It also keeps
// the saved file well under the private file size limit.
const MAX_SAVED = 24;

// A saved session record that can be used again.
function isSavedSession(session) {
  if (!session || typeof session !== "object") return false;
  if (typeof session.id !== "string" || !SESSION_ID.test(session.id)) return false;
  if (!hasProcess(session) && !isWaitingDesktopSession(session)) return false;
  return typeof session.state === "string" && Number.isFinite(session.at);
}

function hasProcess(session) {
  return Number.isSafeInteger(session.owner?.pid) && session.owner.pid >= 2;
}

// A desktop session taken from Claude Desktop's records, which has sent no hook event to this helper
// yet, so it has no process: it waits, stopped, for its first event.
function isWaitingDesktopSession(session) {
  return session.app === "desktop" && session.owner?.pid === null && Boolean(session.stoppedAt) && isDesktopId(session.desktopId);
}

function isValidUpdate(update) {
  if (!EVENT_STATES.has(update?.event)) return false;
  if (typeof update.id !== "string" || !SESSION_ID.test(update.id)) return false;
  if (!Number.isSafeInteger(update.owner?.pid) || update.owner.pid < 2) return false;
  return Number.isFinite(update.at);
}

// A Claude Desktop session outlives its process: Claude Desktop stops the process on quit, update or
// memory pressure while the session stays in its sidebar. A terminal session ends with its process.
function isDesktopSession(session) {
  return session.app === "desktop";
}

// Whether an event may come from a different process than the one that owns the session so far.
function mayChangeProcess(update, current) {
  // A restarted session announces its new process with SessionStart.
  if (update.event === "SessionStart") return true;
  if (!isDesktopSession(update)) return false;
  // Claude Desktop gives a session a new process each time it resumes it, and a prompt
  // may arrive before the helper has seen that SessionStart.
  if (current.stoppedAt) return true;
  return update.event === "UserPromptSubmit";
}

export class Sessions {
  // Session id → { id, event, at, owner, cwd, app, desktopId?, state, stoppedAt?, seen? }, in arrival order.
  // seen: a key opened the session since its last hook event, so its key is off. Each event replaces the
  // record, so the next one clears it.
  items = new Map();
  // Session id → when it ended.
  ended = new Map();
  // The session the Agent Keys or the last prompt selected; its key pulses.
  selectedId = null;

  // Applies one hook event. Returns true when anything the keys show changed.
  receive(update) {
    if (!isValidUpdate(update)) return false;
    const current = this.items.get(update.id);
    // Events can arrive out of order; an older one never overwrites a newer one.
    if (current && current.at > update.at) return false;
    const desktop = isDesktopSession(update);
    if (desktop) {
      if (!isDesktopId(update.desktopId)) return false;
      if (current && current.desktopId !== update.desktopId) return false;
    }
    if (update.event === "SessionEnd") return this.end(update, current);

    // Terminal sessions are found by their TTY. Desktop sessions have none.
    if (!desktop && !TTY.test(update.owner.tty)) return false;
    if (typeof update.owner.started !== "string") return false;
    // Claude Desktop starts spare sessions before anyone uses them, and they send only SessionStart, so
    // a desktop session takes a key on its first other event: usually its first prompt, or any event
    // after a helper restart.
    if (desktop && !current && update.event === "SessionStart") return false;
    if (!this.mayRestart(update)) return false;
    if (current && !sameOwner(current.owner, update.owner)) {
      if (!mayChangeProcess(update, current)) return false;
    }
    if (!this.replaceSessionsOfSameProcess(update)) return false;
    if (desktop && !current) this.dropEarlierConversations(update);
    if (!current && this.items.size >= MAX_SESSIONS) return false;

    let state = EVENT_STATES.get(update.event);
    // Resuming a desktop session keeps the state it showed before the app stopped it.
    if (desktop && current && update.event === "SessionStart") state = current.state;
    this.items.set(update.id, { ...update, state });
    if (update.event === "UserPromptSubmit") this.selectedId = update.id;
    return true;
  }

  end(update, current) {
    // Only the process that owns the session can end it.
    if (current?.owner.pid !== update.owner.pid) return false;
    if (update.owner.started && !sameOwner(current.owner, update.owner)) return false;
    // Claude Desktop stops a session's process on quit, update or memory pressure while the session stays
    // in its sidebar, so the Agent Key stays until releaseArchived finds the session archived or deleted.
    if (isDesktopSession(current)) {
      this.items.set(update.id, { ...current, at: update.at, stoppedAt: update.at });
      return true;
    }
    this.ended.set(update.id, update.at);
    if (this.ended.size > MAX_ENDED) this.ended.delete(this.ended.keys().next().value);
    return this.remove(update.id);
  }

  // An ended session only comes back with a SessionStart that happened after it ended, as when it's resumed.
  mayRestart(update) {
    if (!this.ended.has(update.id)) return true;
    if (update.event !== "SessionStart") return false;
    if (this.ended.get(update.id) > update.at) return false;
    this.ended.delete(update.id);
    return true;
  }

  // One process runs one session at a time: /clear and /resume start a new session id in the same process.
  // A newer SessionStart replaces the old session; any other event from the same process is refused.
  replaceSessionsOfSameProcess(update) {
    for (const session of this.items.values()) {
      if (session.id === update.id || !sameOwner(session.owner, update.owner)) continue;
      if (update.event !== "SessionStart" || session.at > update.at) return false;
      this.remove(session.id);
    }
    return true;
  }

  // A Claude Desktop session in the sidebar can hold several conversations over time: /clear starts
  // a new conversation, with a new session id, in a new process. Its key follows the latest one.
  dropEarlierConversations(update) {
    for (const session of this.items.values()) {
      if (session.id !== update.id && session.desktopId === update.desktopId) this.remove(session.id);
    }
  }

  // A key opened the session, so whatever its key showed has been seen: the key goes off until the
  // session's next hook event, such as a new turn, a permission prompt or a finished turn.
  // Returns true when the light changed.
  markSeen(id) {
    const session = this.items.get(id);
    if (!session || session.seen) return false;
    this.items.set(id, { ...session, seen: true });
    return true;
  }

  remove(id) {
    if (this.selectedId === id) this.selectedId = null;
    return this.items.delete(id);
  }

  // Drops terminal sessions whose process has exited without SessionEnd, for example after a crash.
  prune(now = Date.now(), running = isRunning) {
    let changed = false;
    for (const session of this.items.values()) {
      if (hasProcess(session) && running(session.owner.pid)) continue;
      if (!isDesktopSession(session)) {
        if (this.remove(session.id)) changed = true;
        continue;
      }
      // A desktop session whose process ended without SessionEnd is stopped, not gone.
      if (!session.stoppedAt) this.items.set(session.id, { ...session, stoppedAt: now });
    }
    return changed;
  }

  // Frees the keys of stopped desktop sessions that Claude Desktop has archived or deleted.
  async releaseArchived(readState = desktopSessionState, now = Date.now()) {
    const stopped = [...this.items.values()].filter((session) => isDesktopSession(session) && session.stoppedAt);
    let changed = false;
    for (const session of stopped) {
      if (now - session.stoppedAt < ARCHIVE_DELAY) continue;
      const state = await readState(session.desktopId);
      if (state !== "archived" && state !== "missing") continue;
      // The app may have resumed the session while its file was being read.
      if (this.items.get(session.id)?.stoppedAt !== session.stoppedAt) continue;
      if (this.remove(session.id)) changed = true;
    }
    return changed;
  }

  // Puts Claude Desktop's open sessions (from openDesktopSessions) on free Agent Keys, in the order
  // given, until `keys` keys are taken. A session that already has a key, by its session id or its
  // place in Claude Desktop's sidebar, is left alone. Each waits, stopped and idle, for its first hook
  // event, which takes the key over from whichever process sends it. Returns true when any was added.
  addDesktopSessions(open, now = Date.now(), keys = AGENT_KEYS) {
    let changed = false;
    for (const session of open) {
      if (this.items.size >= keys) break;
      if (this.items.has(session.id) || this.ended.has(session.id)) continue;
      if ([...this.items.values()].some(({ desktopId }) => desktopId === session.desktopId)) continue;
      this.items.set(session.id, {
        id: session.id,
        event: "SessionStart",
        at: session.at,
        owner: { pid: null, tty: null },
        cwd: session.cwd,
        app: "desktop",
        desktopId: session.desktopId,
        state: "idle",
        stoppedAt: now,
      });
      changed = true;
    }
    return changed;
  }

  // What the helper saves, so a restarted helper keeps the Agent Keys instead of waiting for each
  // session's next hook event.
  snapshot() {
    return { items: [...this.items.values()].slice(0, MAX_SAVED), selectedId: this.selectedId };
  }

  // Loads a snapshot into an empty list. Returns false when it holds nothing usable. Sessions whose
  // process has gone since are dealt with by the next prune.
  restore(snapshot) {
    if (!Array.isArray(snapshot?.items)) return false;
    for (const session of snapshot.items.filter(isSavedSession).slice(0, MAX_SAVED)) {
      this.items.set(session.id, session);
    }
    if (this.items.has(snapshot.selectedId)) this.selectedId = snapshot.selectedId;
    return this.items.size > 0;
  }

  // The six Agent Keys: the six oldest sessions, or null for an empty key.
  slots() {
    const active = [...this.items.values()].slice(0, AGENT_KEYS);
    return Array.from({ length: AGENT_KEYS }, (_, index) => active[index] ?? null);
  }

  // What /worklouder:status and the setup page show for each key.
  status() {
    return this.slots().map((session) => session && ({
      name: `${basename(session.cwd || "/Session")} · ${session.id.slice(0, 8)}`,
      state: session.state,
      tty: session.owner.tty,
      app: session.app,
      stopped: Boolean(session.stoppedAt),
      selected: session.id === this.selectedId,
      seen: Boolean(session.seen),
    }));
  }
}
