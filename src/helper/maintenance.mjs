// Runs every few seconds while the helper is up: drops sessions whose process is gone, frees the keys
// of archived Claude Desktop sessions, puts Claude Desktop's open sessions on free keys, and stops the
// helper once nothing has used it for a while and Input is not connected, or port.json names another port. The next hook or command starts a new helper.
import { openDesktopSessions } from "../sessions/desktop-sessions.mjs";

const CHECK_EVERY = 5000;
export const IDLE_LIMIT = 90000;

// Whether the helper should stop: nothing has used it for IDLE_LIMIT, no session holds a key, nothing
// is being written, and Input isn't connected. Input sends a key press only to a connected helper, so
// a helper that stopped while Input was up left every key dead until the next hook event.
export function isIdle({ sessions, busy, inputConnected, idleFor }) {
  if (sessions || busy || inputConnected) return false;
  return idleFor > IDLE_LIMIT;
}

// lastActivity(): when a hook, command, key or setup request last reached the helper.
// portChanged(): resolves to true when port.json names a port other than this helper's.
// stop(): shuts the helper down.
export function startMaintenance({
  sessions, device, lights, lastActivity, portChanged, stop, readOpenSessions = openDesktopSessions,
}) {
  let checkingArchive = false;
  let fillingKeys = false;
  let checkingPort = false;

  async function releaseArchivedSessions() {
    if (checkingArchive) return;
    checkingArchive = true;
    try {
      if (await sessions.releaseArchived()) lights.refresh();
    } catch {
      // Claude Desktop's session files can be unreadable for a moment; the next check tries again.
    } finally {
      checkingArchive = false;
    }
  }

  // Free keys take Claude Desktop's open sessions, so the keys work right after a restart or on a
  // new computer, before each session sends an event.
  async function fillFreeKeys() {
    if (fillingKeys || sessions.slots().every(Boolean)) return;
    fillingKeys = true;
    try {
      if (sessions.addDesktopSessions(await readOpenSessions())) lights.refresh();
    } catch {
      // The records are only a head start; the next check tries again.
    } finally {
      fillingKeys = false;
    }
  }

  // Never stop in the middle of a layer write, a connection attempt or a light update.
  function isBusy() {
    return device.writing || device.connecting || lights.busy;
  }

  function idle() {
    return isIdle({
      sessions: sessions.items.size,
      busy: isBusy(),
      inputConnected: device.state === "connected",
      idleFor: Date.now() - lastActivity(),
    });
  }

  async function stopIfPortChanged() {
    if (checkingPort || isBusy()) return;
    checkingPort = true;
    try {
      if (await portChanged()) await stop();
    } finally {
      checkingPort = false;
    }
  }

  const timer = setInterval(() => {
    if (sessions.prune()) lights.refresh();
    void releaseArchivedSessions().then(fillFreeKeys);
    if (idle()) void stop();
    else void stopIfPortChanged();
  }, CHECK_EVERY);

  void fillFreeKeys();

  return {
    stop() {
      clearInterval(timer);
    },
  };
}
