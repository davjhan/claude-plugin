// Mutes or unmutes a Claude Desktop voice call for the Microphone key. Claude Desktop has no mute
// shortcut, and a microphone without a software mute (many audio interfaces) can't be muted by macOS,
// so call-mute.jxa.js presses the call's own Mute or Unmute button through Accessibility.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { accessibilityHelp } from "../helper/keystrokes.mjs";

const run = promisify(execFile);
const SCRIPT = fileURLToPath(new URL("./call-mute.jxa.js", import.meta.url));
const NOT_ALLOWED = /not allowed|assistive access|-1719|-25211/i;

// Returns "Mute" or "Unmute", the button it pressed, or null when Claude Desktop shows no call.
// execute and platform are replaced in tests.
export async function pressCallMute(execute = run, platform = process.platform) {
  if (platform !== "darwin") return null;
  let stdout;
  try {
    ({ stdout } = await execute("/usr/bin/osascript", ["-l", "JavaScript", SCRIPT], { timeout: 4000 }));
  } catch (error) {
    if (NOT_ALLOWED.test(`${error.stderr ?? ""} ${error.message ?? ""}`)) {
      throw new Error(accessibilityHelp("Microphone", "Mute"), { cause: error });
    }
    throw new Error("Could not reach Claude Desktop's call to mute it.", { cause: error });
  }
  const pressed = String(stdout).trim();
  if (pressed === "Mute" || pressed === "Unmute") return pressed;
  return null;
}
