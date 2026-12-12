// Puts Claude Desktop's open Code sessions on free Agent Keys, so the keys work right after a restart
// or on a new computer, before each session sends its own hook event. Claude Desktop's records are
// read only when something could have changed which sessions are open: when the helper starts, when
// a hook event arrives while a key is free, and when an archived session frees a key. Hook events
// read them at most once every MIN_GAP.
import { openDesktopSessions } from "../sessions/desktop-sessions.mjs";

const MIN_GAP = 30000;

export function createFreeKeys({ sessions, lights, readOpenSessions = openDesktopSessions, now = Date.now }) {
  let filling = false;
  let lastRead = -Infinity;

  // now: read even if the records were read recently, as when the helper starts or a key was freed.
  async function fill({ now: immediately = false } = {}) {
    if (filling || sessions.slots().every(Boolean)) return;
    if (!immediately && now() - lastRead < MIN_GAP) return;
    filling = true;
    lastRead = now();
    try {
      if (sessions.addDesktopSessions(await readOpenSessions())) lights.refresh();
    } catch {
      // The records are only a head start; the next hook event tries again.
    } finally {
      filling = false;
    }
  }

  return { fill };
}
