import assert from "node:assert/strict";
import { test } from "node:test";
import { createFreeKeys } from "../src/helper/free-keys.mjs";

function setup({ slots = [null] } = {}) {
  let reads = 0;
  let refreshed = 0;
  let clock = 0;
  const freeKeys = createFreeKeys({
    sessions: { slots: () => slots, addDesktopSessions: () => true },
    lights: { refresh: () => { refreshed += 1; } },
    readOpenSessions: async () => {
      reads += 1;
      return [];
    },
    now: () => clock,
  });
  return { freeKeys, reads: () => reads, refreshed: () => refreshed, tick: (ms) => { clock += ms; } };
}

test("free keys read Claude Desktop's records at most once every 30 seconds", async () => {
  const { freeKeys, reads, refreshed, tick } = setup();
  await freeKeys.fill();
  await freeKeys.fill();
  assert.equal(reads(), 1);
  assert.equal(refreshed(), 1);
  tick(30000);
  await freeKeys.fill();
  assert.equal(reads(), 2);
});

test("a freed key reads the records again straight away", async () => {
  const { freeKeys, reads } = setup();
  await freeKeys.fill();
  await freeKeys.fill({ now: true });
  assert.equal(reads(), 2);
});

test("full keys never read the records", async () => {
  const { freeKeys, reads } = setup({ slots: [{ id: "a" }] });
  await freeKeys.fill({ now: true });
  assert.equal(reads(), 0);
});

// The session in front (selected) keeps its key lit: white once its state has been seen.
test("the selected session's key stays lit, white once seen", async () => {
  const { keyLight } = await import("../src/device/device.mjs");
  assert.deepEqual(keyLight({ id: "a", state: "complete", seen: true }, "a"), { color: 0xffffff, brightness: 0.8, effect: 1 });
  assert.deepEqual(keyLight({ id: "a", state: "complete" }, "a"), { color: 0x26cc62, brightness: 0.8, effect: 6 });
  assert.equal(keyLight({ id: "b", state: "complete", seen: true }, "a").brightness, 0);
});
