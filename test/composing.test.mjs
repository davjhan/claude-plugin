import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createComposing } from "../src/compose/composing.mjs";

// A stand-in for the osascript probe: write() sends one line, exit() ends it with stderr.
function fakeProbe() {
  const probe = new EventEmitter();
  probe.stdout = new PassThrough();
  probe.stderr = new PassThrough();
  probe.kill = () => {};
  probe.write = (line) => probe.stdout.write(`${line}\n`);
  probe.exit = (stderr = "") => {
    if (stderr) probe.stderr.write(stderr);
    probe.stdout.end();
    setImmediate(() => probe.emit("close", 1));
  };
  return probe;
}

function setup() {
  const probes = [];
  const changes = [];
  const composing = createComposing({
    onChange: (value) => changes.push(value),
    platform: "darwin",
    spawnProbe: () => {
      const probe = fakeProbe();
      probes.push(probe);
      return probe;
    },
    restartDelays: [5],
  });
  return { composing, probes, changes };
}

test("Submit's green follows the probe: 1 while the focused message box has text, 0 otherwise", async () => {
  const { composing, probes, changes } = setup();
  composing.start();
  probes[0].write("0");
  probes[0].write("1");
  await delay(5);
  assert.equal(composing.ready, true);
  probes[0].write("0");
  await delay(5);
  assert.deepEqual(changes, [true, false]);
  composing.stop();
});

test("a probe that stops turns the light off, says why, and is started again", async () => {
  const { composing, probes } = setup();
  composing.start();
  probes[0].write("1");
  await delay(5);
  probes[0].exit("execution error: not allowed assistive access. (-1719)");
  await delay(20);
  assert.equal(composing.ready, false);
  assert.match(composing.error, /message box watch stopped.*assistive access/);
  assert.equal(probes.length, 2);
  composing.stop();
});

test("nothing is watched off macOS", () => {
  let started = false;
  const composing = createComposing({ onChange() {}, platform: "linux", spawnProbe: () => { started = true; } });
  composing.start();
  assert.equal(started, false);
});
