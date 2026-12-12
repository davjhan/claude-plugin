// Keystrokes the helper sends for Claude-Desktop layer keys that Input only reports. These keys are
// API Smart Actions instead of plain keystrokes because the helper needs to light them (Submit,
// Approve / Send) or older layers made them plugin keys (Microphone). They go through System Events
// to the app in front, as the plain keys did.
//   Microphone      Cmd+D starts or stops dictation in a Claude Desktop Code session.
//   Submit          Enter sends the message box. It lights red while Claude listens.
//   Approve / Send  Cmd+Enter approves a waiting permission prompt; otherwise Enter sends the
//                   message box. Plain Enter does nothing on a permission prompt.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const RETURN_KEY = 36;
const SCRIPTS = {
  "Cmd+D": 'tell application "System Events" to keystroke "d" using command down',
  "Cmd+Enter": `tell application "System Events" to key code ${RETURN_KEY} using command down`,
  Enter: `tell application "System Events" to key code ${RETURN_KEY}`,
};
// osascript's errors when macOS refuses synthetic keystrokes: "not allowed to send keystrokes" (1002),
// or "not allowed assistive access" (-1719, -25211).
const NOT_ALLOWED = /not allowed|assistive access|\(1002\)|-1719|-25211/i;

export function accessibilityHelp(key, keystroke) {
  return `macOS blocked the ${key} key's ${keystroke}. In System Settings > Privacy & Security > Accessibility, turn on the app Claude Code runs in (Claude, or your terminal), then press ${key} again.`;
}

async function send(key, keystroke, execute, platform) {
  if (platform !== "darwin") throw new Error(`The ${key} key works in Claude Desktop on macOS.`);
  try {
    await execute("/usr/bin/osascript", ["-e", SCRIPTS[keystroke]], { timeout: 5000 });
  } catch (error) {
    if (NOT_ALLOWED.test(`${error.stderr ?? ""} ${error.message ?? ""}`)) {
      throw new Error(accessibilityHelp(key, keystroke), { cause: error });
    }
    throw new Error(`Could not send ${keystroke} for the ${key} key.`, { cause: error });
  }
}

// execute and platform are replaced in tests.
export async function toggleDictation(execute = run, platform = process.platform) {
  await send("Microphone", "Cmd+D", execute, platform);
  return "Sent Cmd+D for dictation.";
}

export async function submitMessage(execute = run, platform = process.platform) {
  await send("Submit", "Enter", execute, platform);
  return "Sent Enter to send the message.";
}

// waiting: whether the session in front is waiting on a permission prompt or a question.
export async function approveOrSend(waiting, execute = run, platform = process.platform) {
  if (waiting) {
    await send("Approve", "Cmd+Enter", execute, platform);
    return "Sent Cmd+Enter to approve.";
  }
  await send("Approve", "Enter", execute, platform);
  return "Sent Enter to send the message.";
}
