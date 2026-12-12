import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { WebSocketServer } from "ws";

test("the Submit key is green while the message box has text to send, and dark otherwise", async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), "worklouder-submit-test-"));
  process.env.WORKLOUDER_STATE_DIR = temporary;
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(server, "listening");
  process.env.WORKLOUDER_INPUT_PORT = String(server.address().port);
  const { Device } = await import("../src/device/device.mjs");
  const submit = [];
  const agents = [];
  const replies = {
    requestAuthorization: { applicationId: "test-app", token: "test-token" },
    getDevices: [{ id: 1, deviceType: "creator_micro_v2_pro" }],
    getDeviceInfo: { deviceType: "creator_micro_v2_pro", serialNumber: "micro-1", deviceStatus: {} },
    setKeyLighting: { applied: true },
  };
  server.on("connection", (socket) => {
    socket.on("message", (data) => {
      const call = JSON.parse(data);
      if (call.method === "setKeyLighting" && call.params.identifier === "claude.submit") {
        submit.push([call.params.color, call.params.brightness]);
      }
      if (call.method === "setKeyLighting" && call.params.identifier === "claude.agent.1") {
        agents.push([call.params.color, call.params.brightness]);
      }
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
  const slots = [null, null, null, null, null, null];

  await device.render(slots, null, false, false);
  await device.render(slots, null, false, true);
  await device.render(slots, null, false, true);
  await device.render(slots, null, false, false);
  assert.deepEqual(submit, [[0, 0], [0x26cc62, 0.8], [0, 0]]);

  // An Agent Key whose session was opened since its last event is off, like an empty key, unless it's
  // the selected session, whose key stays purple.
  const finished = { id: "s1", state: "complete" };
  await device.render([finished, null, null, null, null, null], null);
  await device.render([{ ...finished, seen: true }, null, null, null, null, null], "s1");
  await device.render([{ ...finished, seen: true }, null, null, null, null, null], "s2");
  assert.deepEqual(agents, [[0, 0], [0x26cc62, 0.8], [0x8a3cff, 0.8], [0, 0]]);
});
