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

test("status says when a key is off because its session was opened", () => {
  const lines = statusLines({ slots: [{ name: "proj · s1", state: "complete", seen: true, tty: "", app: "desktop" }] });
  assert.ok(lines.some((line) => line.includes("proj · s1  complete, seen (key off)")));
});

// The installed Claude-Desktop layer has the Microphone key but no Approve / Send key.
test("status doesn't ask to re-add the layer when only Approve / Send is missing", () => {
  const lines = statusLines({ microphoneKey: true, listeningKeys: { "claude.voice": true, "claude.approve": false } });
  assert.ok(!lines.some((line) => /Add the Claude-Desktop layer again/.test(line)));
});

test("status still asks to re-add the layer when the lit Microphone key is missing", () => {
  const lines = statusLines({ microphoneKey: false, listeningKeys: { "claude.voice": false } });
  assert.ok(lines.some((line) => /lit Microphone key.*Add the Claude-Desktop layer again/.test(line)));
});

test("status shows the last processes that used the microphone", () => {
  const lines = statusLines({
    lastRecording: { at: "2026-12-12T00:41:02.000Z", processes: [{ name: "Claude Helper", counted: true }, { name: "zoom.us", counted: false }] },
  });
  assert.ok(lines.includes("Last microphone use: 00:41:02  Claude Helper (Claude), zoom.us (not Claude)"));
});
