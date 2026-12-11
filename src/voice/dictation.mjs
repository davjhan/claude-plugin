// The Microphone key on the Claude-Desktop layer. Input can light only API Smart Actions, so the key
// is one (claude.voice) rather than a plain Cmd+D, and the helper sends Cmd+D itself, to the app in
// front, as the plain key did. Cmd+D starts or stops dictation in a Claude Desktop Code session.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const COMMAND_D = 'tell application "System Events" to keystroke "d" using command down';
// osascript's errors when macOS refuses synthetic keystrokes: "not allowed to send keystrokes" (1002),
// or "not allowed assistive access" (-1719, -25211).
const NOT_ALLOWED = /not allowed|assistive access|\(1002\)|-1719|-25211/i;

export const ACCESSIBILITY_HELP = "macOS blocked the Microphone key's Cmd+D. In System Settings > Privacy & Security > Accessibility, turn on the app Claude Code runs in (Claude, or your terminal), then press Microphone again.";

// execute and platform are replaced in tests.
export async function toggleDictation(execute = run, platform = process.platform) {
  if (platform !== "darwin") throw new Error("The Microphone key's dictation works in Claude Desktop on macOS.");
  try {
    await execute("/usr/bin/osascript", ["-e", COMMAND_D], { timeout: 5000 });
  } catch (error) {
    if (NOT_ALLOWED.test(`${error.stderr ?? ""} ${error.message ?? ""}`)) {
      throw new Error(ACCESSIBILITY_HELP, { cause: error });
    }
    throw new Error("Could not send Cmd+D for dictation.", { cause: error });
  }
  return "Sent Cmd+D for dictation.";
}
