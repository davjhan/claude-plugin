import assert from "node:assert/strict";
import { test } from "node:test";
import { accessibilityHelp } from "../src/helper/keystrokes.mjs";
import { pressCallMute } from "../src/voice/call-mute.mjs";

function answering(stdout) {
  const calls = [];
  const execute = async (file, args) => {
    calls.push([file, ...args]);
    return { stdout };
  };
  return { calls, execute };
}

test("the call's button is pressed through the Accessibility script, and the pressed button is returned", async () => {
  const { calls, execute } = answering("Unmute\n");
  assert.equal(await pressCallMute(execute, "darwin"), "Unmute");
  assert.equal(calls[0][0], "/usr/bin/osascript");
  assert.deepEqual(calls[0].slice(1, 3), ["-l", "JavaScript"]);
  assert.match(calls[0][3], /call-mute\.jxa\.js$/);
  assert.equal(await pressCallMute(answering("Mute").execute, "darwin"), "Mute");
});

test("no call, or another platform, is null", async () => {
  assert.equal(await pressCallMute(answering("").execute, "darwin"), null);
  assert.equal(await pressCallMute(answering("something else").execute, "darwin"), null);
  const { calls, execute } = answering("Mute");
  assert.equal(await pressCallMute(execute, "linux"), null);
  assert.equal(calls.length, 0);
});

test("a refused Accessibility request explains the permission", async () => {
  const refuse = async () => {
    throw Object.assign(new Error("Command failed"), { stderr: "System Events got an error: osascript is not allowed assistive access. (-1719)" });
  };
  await assert.rejects(pressCallMute(refuse, "darwin"), { message: accessibilityHelp("Microphone", "Mute") });
  await assert.rejects(pressCallMute(async () => {
    throw new Error("timeout");
  }, "darwin"), /Could not reach Claude Desktop's call/);
});
