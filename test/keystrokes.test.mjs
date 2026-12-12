import assert from "node:assert/strict";
import { test } from "node:test";
import { accessibilityHelp, approveOrSend, cancelOrClear, toggleDictation } from "../src/helper/keystrokes.mjs";

// Runs a key's function with a stand-in for osascript and returns the script it ran.
async function scriptFor(press) {
  const calls = [];
  const message = await press(async (file, args) => {
    calls.push([file, ...args]);
  }, "darwin");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "/usr/bin/osascript");
  return { script: calls[0][2], message };
}

test("the Microphone key sends Cmd+D through System Events", async () => {
  const { script, message } = await scriptFor(toggleDictation);
  assert.equal(script, 'tell application "System Events" to keystroke "d" using command down');
  assert.equal(message, "Sent Cmd+D for dictation.");
});

test("Submit approves a waiting prompt with Cmd+Enter and otherwise sends the message with Enter", async () => {
  const approving = await scriptFor((execute, platform) => approveOrSend(true, execute, platform));
  assert.equal(approving.script, 'tell application "System Events" to key code 36 using command down');
  assert.equal(approving.message, "Sent Cmd+Enter to approve.");
  const sending = await scriptFor((execute, platform) => approveOrSend(false, execute, platform));
  assert.equal(sending.script, 'tell application "System Events" to key code 36');
  assert.equal(sending.message, "Sent Enter to send the message.");
});

test("Cancel / Clear selects and deletes the message box, or sends Escape", async () => {
  const clearing = await scriptFor((execute, platform) => cancelOrClear(true, execute, platform));
  assert.equal(clearing.script, 'tell application "System Events"\nkeystroke "a" using command down\nkey code 51\nend tell');
  assert.equal(clearing.message, "Cleared the message box.");
  const escaping = await scriptFor((execute, platform) => cancelOrClear(false, execute, platform));
  assert.equal(escaping.script, 'tell application "System Events" to key code 53');
  assert.equal(escaping.message, "Sent Escape to stop Claude or close the prompt.");
});

test("a blocked keystroke explains macOS's Accessibility permission, naming the key", async () => {
  const blocked = Object.assign(new Error("Command failed"), {
    stderr: "execution error: System Events got an error: osascript is not allowed to send keystrokes. (1002)",
  });
  const refuse = async () => {
    throw blocked;
  };
  await assert.rejects(toggleDictation(refuse, "darwin"), { message: accessibilityHelp("Microphone", "Cmd+D") });
  await assert.rejects(approveOrSend(false, refuse, "darwin"), { message: accessibilityHelp("Submit", "Enter") });
  assert.match(accessibilityHelp("Approve", "Enter"), /Accessibility.*press Approve again/);
  await assert.rejects(toggleDictation(async () => {
    throw new Error("timeout");
  }, "darwin"), /Could not send Cmd\+D for the Microphone key/);
  await assert.rejects(approveOrSend(true, async () => {}, "linux"), /Claude Desktop on macOS/);
});
