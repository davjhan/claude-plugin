// Claude Desktop's own records of its Code sessions, read to learn when a session was archived or
// deleted: a desktop session outlives its process, so no hook event says it ended. Bringing a session
// forward is drivers/claude-desktop.mjs.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { desktopSessionsDirectory as DESKTOP_SESSIONS } from "../shared/locations.mjs";
import { isDesktopId, SESSION_ID } from "./identify.mjs";

async function listFolders(path) {
  try {
    const entries = await readdir(path, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// Claude Desktop keeps each Code session in <account>/<organization>/<desktopId>.json.
async function listOrganizationFolders(base) {
  const folders = [];
  for (const account of await listFolders(base)) {
    for (const organization of await listFolders(join(base, account))) {
      folders.push(join(base, account, organization));
    }
  }
  return folders;
}

// Returns the session file's text, or null when no organization folder has it.
async function readDesktopSessionFile(folders, desktopId) {
  for (const folder of folders) {
    try {
      return await readFile(join(folder, `${desktopId}.json`), "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return null;
}

// Reads Claude Desktop's own record of a session. Returns "active", "archived", "missing", or
// "unknown" when the record can't be read right now, for example while the app rewrites it.
// Only "archived" and "missing" free a key, so anything uncertain must be "unknown".
export async function desktopSessionState(desktopId, base = DESKTOP_SESSIONS) {
  if (!isDesktopId(desktopId)) return "unknown";
  let text;
  try {
    const folders = await listOrganizationFolders(base);
    // No session folders at all means the app keeps its records elsewhere now, for example after
    // an update, not that every session was deleted.
    if (!folders.length) return "unknown";
    text = await readDesktopSessionFile(folders, desktopId);
  } catch {
    return "unknown";
  }
  if (text === null) return "missing";
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    return "unknown";
  }
  if (record.isArchived === true) return "archived";
  return "active";
}

// One record as an open Code session: { id, desktopId, cwd, at }, or null when it isn't one. Only
// Code sessions ("ccd") with a Claude Code session behind them count; archived ones are closed.
function openSession(record) {
  if (record?.recordKind !== "ccd" || record.isArchived === true) return null;
  if (!isDesktopId(record.sessionId)) return null;
  if (typeof record.cliSessionId !== "string" || !SESSION_ID.test(record.cliSessionId)) return null;
  const at = Number.isFinite(record.lastActivityAt) ? record.lastActivityAt : 0;
  const cwd = typeof record.cwd === "string" ? record.cwd : "";
  return { id: record.cliSessionId, desktopId: record.sessionId, cwd, at };
}

// Claude Desktop's open Code sessions, most recently active first. A helper that starts after they
// last sent a hook event, such as after a restart or on a new computer, puts them on free Agent Keys.
// Unreadable records are skipped: they are only a head start until each session's own events arrive.
export async function openDesktopSessions(base = DESKTOP_SESSIONS) {
  const sessions = [];
  let folders;
  try {
    folders = await listOrganizationFolders(base);
  } catch {
    return [];
  }
  for (const folder of folders) {
    let names;
    try {
      names = await readdir(folder);
    } catch {
      continue;
    }
    for (const name of names.filter((entry) => /^local_.*\.json$/.test(entry))) {
      try {
        const session = openSession(JSON.parse(await readFile(join(folder, name), "utf8")));
        if (session) sessions.push(session);
      } catch {
        // Claude Desktop may be rewriting the file; the next check reads it again.
      }
    }
  }
  return sessions.sort((a, b) => b.at - a.at);
}
