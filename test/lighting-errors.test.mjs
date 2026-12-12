import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { WebSocketServer } from "ws";

// Input failing one light write, such as a timeout, must not leave the Agent Keys dark or keep the
// error in status once a later write works.
test("a failed listening-key write still lights the Agent Keys, and clears once Input answers for that key", async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), "worklouder-lighting-test-"));
  process.env.WORKLOUDER_STATE_DIR = temporary;
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(server, "listening");
  process.env.WORKLOUDER_INPUT_PORT = String(server.address().port);
  const { Device } = await import("../src/device/device.mjs");
  const lit = [];
  let failing = "claude.approve";
  let failure = { code: -32000, message: "Device busy" };
  const replies = {
    requestAuthorization: { applicationId: "test-app", token: "test-token" },
    getDevices: [{ id: 1, deviceType: "creator_micro_v2_pro" }],
    getDeviceInfo: { deviceType: "creator_micro_v2_pro", serialNumber: "micro-1", deviceStatus: {} },
    setKeyLighting: { applied: true },
  };
  server.on("connection", (socket) => {
    socket.on("message", (data) => {
      const call = JSON.parse(data);
      if (call.method === "setKeyLighting" && call.params.identifier === failing) {
        socket.send(JSON.stringify({ jsonrpc: "2.0", id: call.id, error: failure }));
        return;
      }
      if (call.method === "setKeyLighting") lit.push(call.params.identifier);
      socket.send(JSON.stringify({ jsonrpc: "2.0", id: call.id, result: replies[call.method] }));
    });
  });
  const device = new Device({ onChange() {}, onKey() {} });
  t.after(async () => {
    await device.stop();
    await new Promise((resolve) => server.close(resolve));
    await rm(temporary, { recursive: true, force: true });
  });
  await device.load();
  await device.pair();
  const slots = [{ id: "session", state: "working" }, null, null, null, null, null];

  await device.render(slots, "session");
  assert.equal(device.error, "Device busy");
  assert.ok(lit.includes("claude.agent.1"));

  failing = null;
  lit.length = 0;
  await device.render(slots, "session");
  assert.deepEqual(lit, ["claude.approve"]);
  assert.equal(device.error, null);

  // A key that failed and then answers "missing key" has been answered, so its failure goes too.
  failing = "claude.approve";
  await device.render(slots, "session", true);
  assert.equal(device.error, "Device busy");
  failure = { code: -32009, message: "No matching keys" };
  await device.render(slots, "session", true);
  assert.equal(device.error, null);
});
