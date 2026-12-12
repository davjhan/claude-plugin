// Whether Claude is listening to the microphone right now: Claude Desktop dictating or on a voice
// call, or a Claude Code CLI recording /voice. The Microphone key's light follows it.
//
// macOS only. Claude Code exposes no voice state to hooks or the status line, so the signal comes
// from macOS: probe.jxa.js lists the processes recording from a microphone, and a process counts
// when its executable is Claude Desktop (any of its helpers) or the claude CLI.
import { execFile, spawn } from "node:child_process";
import { basename } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const PROBE = fileURLToPath(new URL("./probe.jxa.js", import.meta.url));
// A probe that exits is started again after these delays. One that keeps failing before it prints
// anything, as on macOS before 14.2, isn't started again until the helper restarts.
const RESTART_DELAYS = [1000, 5000, 30000, 30000, 30000];
const PID = /^[1-9]\d{0,9}$/;

// Claude Desktop records from its main process (dictation) or its audio service (voice calls), both
// inside Claude.app; Claude Duet records from inside Claude Duet.app. Claude Desktop's own claude runs from a claude.app bundle too. The native CLI
// runs as ~/.local/bin/claude or …/claude/versions/<version>.
export function isClaudeProcess(path) {
  if (typeof path !== "string" || !path) return false;
  if (/\/claude( duet)?\.app\//i.test(path)) return true;
  if (basename(path) === "claude") return true;
  return /\/claude\/versions\/[^/]+$/.test(path);
}

// "66080 71405" → [66080, 71405]. Anything else on the line is ignored.
export function parsePids(line) {
  return line.trim().split(/\s+/).filter((part) => PID.test(part)).map(Number);
}

// pid → executable path, from ps. ps exits 1 when one of the processes has already gone, but still
// prints the others.
export async function processPaths(pids, execute = run) {
  if (!pids.length) return new Map();
  let stdout;
  try {
    ({ stdout } = await execute("/bin/ps", ["-o", "pid=,comm=", "-p", pids.join(",")], { timeout: 3000 }));
  } catch (error) {
    stdout = error.stdout ?? "";
  }
  const paths = new Map();
  for (const line of String(stdout).split("\n")) {
    const match = /^\s*(\d+)\s+(.+)$/.exec(line);
    if (match) paths.set(Number(match[1]), match[2].trim());
  }
  return paths;
}

function startProbe() {
  return spawn("/usr/bin/osascript", ["-l", "JavaScript", PROBE], { stdio: ["ignore", "pipe", "pipe"] });
}

// onChange(listening): called each time listening changes.
// platform, spawnProbe, lookupPaths and restartDelays are replaced in tests.
export function createListening({
  onChange,
  platform = process.platform,
  spawnProbe = startProbe,
  lookupPaths = processPaths,
  restartDelays = RESTART_DELAYS,
}) {
  let listening = false;
  // The last time any process used a microphone: when, and each process's name and whether it
  // counted as Claude. Status shows it, to tell a press that never started recording from one that
  // recorded in a process this file doesn't count.
  let lastRecording = null;
  let error = null;
  let child = null;
  let stopped = false;
  let restartTimer = null;
  let failures = 0;
  // Each probe line gets a number, so a slow ps for an older line can't overwrite a newer one.
  let line = 0;

  function set(value) {
    if (value === listening) return;
    listening = value;
    onChange(value);
  }

  async function receive(text) {
    const current = ++line;
    const pids = parsePids(text);
    const paths = await lookupPaths(pids);
    if (current !== line || stopped) return;
    if (paths.size) {
      const processes = [...paths.values()].map((path) => ({ name: basename(path), counted: isClaudeProcess(path) }));
      lastRecording = { at: new Date().toISOString(), processes };
    }
    set([...paths.values()].some(isClaudeProcess));
  }

  function scheduleRestart() {
    if (stopped || restartTimer) return;
    if (failures >= restartDelays.length) return;
    const wait = restartDelays[failures];
    failures++;
    restartTimer = setTimeout(() => {
      restartTimer = null;
      launch();
    }, wait);
  }

  function launch() {
    if (stopped) return;
    let probe;
    try {
      probe = spawnProbe();
    } catch (cause) {
      error = `Could not watch the microphone: ${cause.message}`;
      scheduleRestart();
      return;
    }
    child = probe;
    let stderr = "";
    probe.stderr?.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-500);
    });
    createInterface({ input: probe.stdout }).on("line", (text) => {
      failures = 0;
      error = null;
      void receive(text).catch(() => {});
    });
    probe.on("error", (cause) => {
      error = `Could not watch the microphone: ${cause.message}`;
    });
    probe.on("close", () => {
      if (child !== probe) return;
      child = null;
      if (stopped) return;
      // Nothing is known while no probe runs, so the light goes back to normal.
      line++;
      set(false);
      if (!error) error = `The microphone watch stopped${stderr.trim() ? `: ${stderr.trim()}` : "."}`;
      scheduleRestart();
    });
  }

  return {
    start() {
      if (platform !== "darwin" || child || stopped) return;
      launch();
    },
    stop() {
      stopped = true;
      clearTimeout(restartTimer);
      restartTimer = null;
      child?.kill();
      child = null;
    },
    get listening() {
      return listening;
    },
    get lastRecording() {
      return lastRecording;
    },
    get error() {
      return error;
    },
  };
}
