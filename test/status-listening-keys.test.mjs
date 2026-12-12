import assert from "node:assert/strict";
import { test } from "node:test";
import { printStatus } from "../src/cli/print-status.mjs";

function statusLines(status) {
  const lines = [];
  const log = console.log;
  console.log = (line) => lines.push(line);
  try {
    printStatus({
      input: "connected", port: 40001, portSource: "default", devices: [], selectedDevice: null, slots: [],
      layers: { cli: false, desktop: true }, node: { version: "v22.23.4", path: "/node" }, listening: false,
      ...status,
    });
  } finally {
    console.log = log;
  }
  return lines;
}

// The installed Claude-Desktop layer has the Submit key but no Approve / Send key.
test("status doesn't ask to re-add the layer when only Approve / Send is missing", () => {
  const lines = statusLines({ submitKey: true, listeningKeys: { "claude.submit": true, "claude.approve": false } });
  assert.ok(!lines.some((line) => /Add the Claude-Desktop layer again/.test(line)));
});

test("status still asks to re-add the layer when the lit Submit key is missing", () => {
  const lines = statusLines({ submitKey: false, listeningKeys: { "claude.submit": false } });
  assert.ok(lines.some((line) => /lit Submit key.*Add the Claude-Desktop layer again/.test(line)));
});
