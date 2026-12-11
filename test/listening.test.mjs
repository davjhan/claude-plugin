import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { ACCESSIBILITY_HELP, toggleDictation } from "../src/voice/dictation.mjs";
import { createListening, isClaudeProcess, parsePids, processPaths } from "../src/voice/listening.mjs";

const PATHS = new Map([
  [66080, "/Applications/Claude.app/Contents/MacOS/Claude"],
  [71405, "/Applications/Claude.app/Contents/Frameworks/Claude Helper.app/Contents/MacOS/Claude Helper"],
  [500, "/Applications/zoom.us.app/Contents/MacOS/zoom.us"],
]);

// A stand-in for the osascript probe: write() sends one line, exit() ends it.
function fakeProbe() {
  const probe = new EventEmitter();
  probe.stdout = new PassThrough();
  probe.stderr = new PassThrough();
  probe.killed = false;
  probe.kill = () => {
    probe.killed = true;
  };
  probe.write = (line) => probe.stdout.write(`${line}\n`);
  probe.exit = () => {
    probe.stdout.end();
    probe.emit("close", 1);
  };
  return probe;
}

function setup(options = {}) {
  const probes = [];
  const changes = [];
  const listening = createListening({
    onChange: (value) => changes.push(value),
    platform: "darwin",
    spawnProbe: () => {
      const probe = fakeProbe();
      probes.push(probe);
      return probe;
    },
    lookupPaths: async (pids) => new Map(pids.filter((pid) => PATHS.has(pid)).map((pid) => [pid, PATHS.get(pid)])),
    restartDelays: [5],
    ...options,
  });
  return { listening, probes, changes };
}

test("Claude Desktop, its helpers and the claude CLI count as Claude; other apps don't", () => {
  assert.equal(isClaudeProcess("/Applications/Claude.app/Contents/MacOS/Claude"), true);
  assert.equal(isClaudeProcess(PATHS.get(71405)), true);
  assert.equal(isClaudeProcess("/Users/me/Library/Application Support/Claude/claude-code-fixed/a/claude.app/Contents/MacOS/claude"), true);
  assert.equal(isClaudeProcess("/Users/me/.local/bin/claude"), true);
  assert.equal(isClaudeProcess("/Users/me/.local/share/claude/versions/2.1.337"), true);
  assert.equal(isClaudeProcess("/Applications/Claude Duet.app/Contents/MacOS/Aibo"), false);
  assert.equal(isClaudeProcess(PATHS.get(500)), false);
  assert.equal(isClaudeProcess(""), false);
  assert.equal(isClaudeProcess(undefined), false);
});

test("probe lines are read as process IDs", () => {
  assert.deepEqual(parsePids("66080 71405"), [66080, 71405]);
  assert.deepEqual(parsePids(""), []);
  assert.deepEqual(parsePids(" 12  x -3 0 "), [12]);
});

test("ps output is read even when ps reports a process that has gone", async () => {
  const calls = [];
  const execute = async (file, args) => {
    calls.push([file, args]);
    const error = new Error("exit 1");
    error.stdout = "66080 /Applications/Claude.app/Contents/MacOS/Claude\n";
    throw error;
  };
  const paths = await processPaths([66080, 9], execute);
  assert.deepEqual([...paths], [[66080, "/Applications/Claude.app/Contents/MacOS/Claude"]]);
  assert.deepEqual(calls, [["/bin/ps", ["-o", "pid=,comm=", "-p", "66080,9"]]]);
  assert.deepEqual([...await processPaths([], execute)], []);
  assert.equal(calls.length, 1);
});

test("listening follows Claude's processes recording from the microphone", async () => {
  const { listening, probes, changes } = setup();
  listening.start();
  assert.equal(probes.length, 1);
  probes[0].write("");
  await delay(5);
  assert.equal(listening.listening, false);
  // Another app on the microphone doesn't light the key.
  probes[0].write("500");
  await delay(5);
  assert.equal(listening.listening, false);
  probes[0].write("500 66080");
  await delay(5);
  assert.equal(listening.listening, true);
  probes[0].write("71405");
  await delay(5);
  probes[0].write("500");
  await delay(5);
  assert.deepEqual(changes, [true, false]);
  listening.stop();
  assert.equal(probes[0].killed, true);
});

test("a slow lookup for an older line can't overwrite a newer one", async () => {
  const { listening, probes } = setup({
    lookupPaths: async (pids) => {
      // The line naming Claude answers last.
      if (pids.includes(66080)) await delay(20);
      return new Map(pids.filter((pid) => PATHS.has(pid)).map((pid) => [pid, PATHS.get(pid)]));
    },
  });
  listening.start();
  probes[0].write("66080");
  probes[0].write("");
  await delay(40);
  assert.equal(listening.listening, false);
  listening.stop();
});

test("a probe that stops turns the light off and starts again", async () => {
  const { listening, probes, changes } = setup();
  listening.start();
  probes[0].write("66080");
  await delay(5);
  probes[0].stderr.write("CoreAudio has no process list.");
  probes[0].exit();
  await delay(1);
  assert.equal(listening.listening, false);
  assert.match(listening.error, /CoreAudio has no process list/);
  await delay(20);
  assert.equal(probes.length, 2);
  probes[1].write("");
  await delay(5);
  assert.equal(listening.error, null);
  assert.deepEqual(changes, [true, false]);
  listening.stop();
  probes[1].exit();
  await delay(20);
  assert.equal(probes.length, 2);
});

test("a probe that keeps failing before it prints anything isn't started again", async () => {
  const { listening, probes } = setup({ restartDelays: [2, 2] });
  listening.start();
  for (let attempt = 0; attempt < 3; attempt++) {
    probes.at(-1).exit();
    await delay(15);
  }
  assert.equal(probes.length, 3);
  assert.match(listening.error, /microphone watch stopped/);
  listening.stop();
});

test("the microphone is watched on macOS only", () => {
  const { listening, probes } = setup({ platform: "linux" });
  listening.start();
  assert.equal(probes.length, 0);
  assert.equal(listening.listening, false);
});

test("the Microphone key sends Cmd+D through System Events", async () => {
  const calls = [];
  const message = await toggleDictation(async (file, args) => {
    calls.push([file, ...args]);
  }, "darwin");
  assert.equal(message, "Sent Cmd+D for dictation.");
  assert.deepEqual(calls, [[
    "/usr/bin/osascript", "-e", 'tell application "System Events" to keystroke "d" using command down',
  ]]);
});

test("the Microphone key explains macOS's Accessibility permission when keystrokes are blocked", async () => {
  const blocked = Object.assign(new Error("Command failed"), {
    stderr: "execution error: System Events got an error: osascript is not allowed to send keystrokes. (1002)",
  });
  await assert.rejects(toggleDictation(async () => {
    throw blocked;
  }, "darwin"), { message: ACCESSIBILITY_HELP });
  await assert.rejects(toggleDictation(async () => {
    throw new Error("timeout");
  }, "darwin"), /Could not send Cmd\+D/);
  await assert.rejects(toggleDictation(async () => {}, "linux"), /Claude Desktop on macOS/);
});
