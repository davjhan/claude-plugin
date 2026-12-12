import assert from "node:assert/strict";
import { test } from "node:test";
import { IDLE_LIMIT, isIdle } from "../src/helper/maintenance.mjs";

const quiet = { sessions: 0, busy: false, inputConnected: false, idleFor: IDLE_LIMIT + 1 };

test("a helper nothing has used for a while, with no sessions and no Input, is idle", () => {
  assert.equal(isIdle(quiet), true);
  assert.equal(isIdle({ ...quiet, idleFor: IDLE_LIMIT - 1 }), false);
});

test("a session holding a key, or a write in progress, keeps the helper up", () => {
  assert.equal(isIdle({ ...quiet, sessions: 1 }), false);
  assert.equal(isIdle({ ...quiet, busy: true }), false);
});

// Input sends key presses only to a connected helper; without one, a press does nothing.
test("a connection to Input keeps the helper up, so the device's keys always reach it", () => {
  assert.equal(isIdle({ ...quiet, inputConnected: true }), false);
});
