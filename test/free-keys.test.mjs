import assert from "node:assert/strict";
import { test } from "node:test";
import { createFreeKeys, OPEN_OR_CLOSE } from "../src/helper/free-keys.mjs";

function setup({ slots = [null] } = {}) {
  let reads = 0;
  let refreshed = 0;
  const freeKeys = createFreeKeys({
    sessions: { slots: () => slots, addDesktopSessions: () => true },
    lights: { refresh: () => { refreshed += 1; } },
    readOpenSessions: async () => {
      reads += 1;
      return [];
    },
  });
  return { freeKeys, reads: () => reads, refreshed: () => refreshed };
}

test("free keys read Claude Desktop's records and refresh the lights when sessions were added", async () => {
  const { freeKeys, reads, refreshed } = setup();
  await freeKeys.fill();
  assert.equal(reads(), 1);
  assert.equal(refreshed(), 1);
});

test("full keys never read the records", async () => {
  const { freeKeys, reads } = setup({ slots: [{ id: "a" }] });
  await freeKeys.fill();
  assert.equal(reads(), 0);
});

test("only session starts and ends read the records", () => {
  assert.deepEqual([...OPEN_OR_CLOSE], ["SessionStart", "SessionEnd"]);
});

// The session in front (selected) keeps its key lit: purple once its state has been seen.
test("the selected session's key stays lit, purple once seen", async () => {
  const { keyLight } = await import("../src/device/device.mjs");
  assert.deepEqual(keyLight({ id: "a", state: "complete", seen: true }, "a"), { color: 0x8a3cff, brightness: 0.8, effect: 1 });
  assert.deepEqual(keyLight({ id: "a", state: "complete" }, "a"), { color: 0x26cc62, brightness: 0.8, effect: 6 });
  assert.equal(keyLight({ id: "b", state: "complete", seen: true }, "a").brightness, 0);
});
