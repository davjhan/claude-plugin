// Puts Claude Desktop's open Code sessions on free Agent Keys, so the keys work right after a restart
// or on a new computer, before each session sends its own hook event. Claude Desktop's records are
// read only when which sessions are open may have changed: when the helper starts, when a session
// starts or ends (SessionStart, SessionEnd), and when an archived session frees a key.
import { openDesktopSessions } from "../sessions/desktop-sessions.mjs";

// The hook events that open or close a session.
export const OPEN_OR_CLOSE = new Set(["SessionStart", "SessionEnd"]);

export function createFreeKeys({ sessions, lights, readOpenSessions = openDesktopSessions }) {
  let filling = false;

  async function fill() {
    if (filling || sessions.slots().every(Boolean)) return;
    filling = true;
    try {
      if (sessions.addDesktopSessions(await readOpenSessions())) lights.refresh();
    } catch {
      // The records are only a head start; the next session start or end tries again.
    } finally {
      filling = false;
    }
  }

  return { fill };
}
