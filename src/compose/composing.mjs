// Whether Claude Desktop's message box has keyboard focus and text to send. The Submit key's green
// light follows it.
//
// macOS only. Claude Desktop tells plugins nothing about its message box, so compose.jxa.js reads it
// through Accessibility while Claude Desktop is in front, and prints only "1" or "0".
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const PROBE = fileURLToPath(new URL("./compose.jxa.js", import.meta.url));
// A probe that exits is started again after these delays. One that keeps failing before it prints
// anything, as without Accessibility permission, isn't started again until the helper restarts.
const RESTART_DELAYS = [1000, 5000, 30000, 30000, 30000];

function startProbe() {
  return spawn("/usr/bin/osascript", ["-l", "JavaScript", PROBE], { stdio: ["ignore", "pipe", "pipe"] });
}

// onChange(ready): called each time ready changes.
// platform, spawnProbe and restartDelays are replaced in tests.
export function createComposing({
  onChange,
  platform = process.platform,
  spawnProbe = startProbe,
  restartDelays = RESTART_DELAYS,
}) {
  let ready = false;
  let error = null;
  let child = null;
  let stopped = false;
  let restartTimer = null;
  let failures = 0;

  function set(value) {
    if (value === ready) return;
    ready = value;
    onChange(value);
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
      error = `Could not watch Claude Desktop's message box: ${cause.message}`;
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
      set(text.trim() === "1");
    });
    probe.on("error", (cause) => {
      error = `Could not watch Claude Desktop's message box: ${cause.message}`;
    });
    probe.on("close", () => {
      if (child !== probe) return;
      child = null;
      if (stopped) return;
      // Nothing is known while no probe runs, so the light goes off.
      set(false);
      if (!error) error = `The message box watch stopped${stderr.trim() ? `: ${stderr.trim()}` : "."}`;
      scheduleRestart();
    });
  }

  return {
    start() {
      // The port tests start real helpers and set this, so they never read Claude Desktop's window.
      if (process.env.WORKLOUDER_COMPOSE_WATCH === "off") return;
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
    get ready() {
      return ready;
    },
    get error() {
      return error;
    },
  };
}
