import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const pkg = await readJson("../package.json");
const lock = await readJson("../package-lock.json");
const plugin = await readJson("../.claude-plugin/plugin.json");
const market = await readJson("../.claude-plugin/marketplace.json");
const { hooks } = await readJson("../hooks/hooks.json");
const cliLayer = await readJson("../resources/claude-cli-layer.json");
const desktopLayer = await readJson("../resources/claude-desktop-layer.json");

assert.equal(pkg.version, plugin.version);
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[""].version, pkg.version);
assert.equal(market.plugins.find(({ name }) => name === plugin.name)?.version, plugin.version);
assert.deepEqual(Object.keys(pkg.dependencies), ["@worklouder/input-kit"]);
// Marketplace installs run without npm, so the committed InputKit must match the lockfile and need nothing else.
const inputKit = await readJson("../node_modules/@worklouder/input-kit/package.json");
assert.equal(inputKit.version, lock.packages["node_modules/@worklouder/input-kit"].version);
assert.deepEqual(inputKit.dependencies ?? {}, {});
assert.ok(hooks.SessionStart && hooks.SessionEnd);
for (const configs of Object.values(hooks)) {
  for (const { hooks: commands } of configs) {
    for (const hook of commands) {
      assert.equal(hook.command, "${CLAUDE_PLUGIN_ROOT}/scripts/worklouder");
      assert.deepEqual(hook.args, ["hook"]);
    }
  }
}
// An action's key inputs as [keycode, actionType] pairs.
function actionKeys(layer, id) {
  const action = layer.actions.find((candidate) => candidate.id === id);
  return action.keyInputs.map(({ keycode, actionType }) => [keycode, actionType]);
}

function rowKeycodes(layer, row) {
  return layer.layer.layout.base[row].map(({ keycode }) => keycode);
}

// Both layers share the Agent Keys, session switching and New Chat.
for (const [layer, name] of [[cliLayer, "Claude-CLI"], [desktopLayer, "Claude-Desktop"]]) {
  assert.equal(layer.name, name);
  assert.equal(layer.layer.name, name);
  const mappings = new Set(layer.smartActions.map(({ payload }) => payload.id));
  for (let index = 1; index <= 6; index++) assert.ok(mappings.has(`claude.agent.${index}`));
  for (const identifier of ["claude.session.next", "claude.session.previous", "claude.new"]) assert.ok(mappings.has(identifier));
  assert.deepEqual(layer.layer.layout.joystick.sectors.map(({ k }) => k), ["KC_PGUP", "SA_14", "KC_PGDN", "SA_13"]);
  // Input's addLayer refuses CMD_STEP Smart Actions.
  for (const { type } of layer.smartActions) assert.notEqual(type, "CMD_STEP");
  assert.deepEqual(layer.layer.lights, { backlight: { effect: 0 }, underglow: { effect: 0 } });
  for (const group of [...layer.actionGroups, ...layer.multiactionGroups, ...layer.smartActionGroups]) {
    assert.equal(group.name, name);
    assert.equal(group.color, "#D97757");
  }
  // Every KA_<id> key and every action group must refer to an action the layer defines.
  const actionIds = new Set(layer.actions.map(({ id }) => id));
  const actionKeycodes = layer.layer.layout.base.flat().map(({ keycode }) => keycode)
    .filter((keycode) => keycode.startsWith("KA_"));
  for (const keycode of actionKeycodes) {
    assert.ok(actionIds.has(Number(keycode.slice(3))), `${name} key ${keycode}`);
  }
  for (const group of layer.actionGroups) {
    for (const id of group.actionIds) assert.ok(actionIds.has(id), `${name} group action ${id}`);
  }
}
assert.deepEqual(cliLayer.layer.layout.encoders[0].map(({ keycode }) => keycode), ["KC_UP", "KC_DOWN", "KC_ENT"]);
assert.deepEqual(rowKeycodes(cliLayer, 2), ["KA_5", "KC_ENT", "KC_ESC", "KA_4"]);
assert.deepEqual(rowKeycodes(cliLayer, 3), ["KC_SPC", "KC_NONE", "SA_20"]);
assert.deepEqual(actionKeys(cliLayer, 5), [
  ["KC_SLSH", 2], ["KC_D", 2], ["KC_I", 2], ["KC_F", 2], ["KC_F", 2], ["KC_ENT", 2],
]);
// The Claude-Desktop layer is laid out for a Creator Micro V2 Pro. Its bottom-left key is double
// width on that device, so Microphone fills both positions and Input lights both of its lights.
// Archive is Ctrl+Option+A and /ship types the ship skill. Microphone (Voice Mode), Send / Approve
// and Cancel / Clear are API Smart Actions: the helper sends their keystrokes, mutes a call, and
// lights Microphone while Claude listens and Send / Approve while there is text to send.
assert.deepEqual(desktopLayer.layer.layout.encoders[0].map(({ keycode }) => keycode), ["SA_13", "KC_DOWN", "KC_ENT"]);
assert.deepEqual(rowKeycodes(desktopLayer, 2), ["KA_1", "SA_23", "SA_20", "SA_25"]);
assert.deepEqual(rowKeycodes(desktopLayer, 3), ["SA_21", "SA_21", "SA_24"]);
assert.deepEqual(actionKeys(desktopLayer, 1), [["KC_LCTL", 1], ["KC_LALT", 1], ["KC_A", 2], ["KC_LCTL", 0], ["KC_LALT", 0]]);
assert.deepEqual(desktopLayer.smartActions.find(({ id }) => id === 21)?.payload, { id: "claude.voice" });
assert.deepEqual(desktopLayer.smartActions.find(({ id }) => id === 23)?.payload, { text: "/ship" });
assert.deepEqual(desktopLayer.smartActions.find(({ id }) => id === 24)?.payload, { id: "claude.submit" });
assert.deepEqual(desktopLayer.smartActions.find(({ id }) => id === 25)?.payload, { id: "claude.cancel" });
// Every SA_<id> key, the encoder's and joystick's included, must refer to a Smart Action the layer
// defines, and every one must be in the layer's Smart Action group.
const desktopSmartIds = desktopLayer.smartActions.map(({ id }) => id);
const desktopKeycodes = [
  ...desktopLayer.layer.layout.base.flat(), ...desktopLayer.layer.layout.encoders.flat(),
].map(({ keycode }) => keycode).concat(desktopLayer.layer.layout.joystick.sectors.map(({ k }) => k));
for (const keycode of desktopKeycodes.filter((code) => code.startsWith("SA_"))) {
  assert.ok(desktopSmartIds.includes(Number(keycode.slice(3))), `Claude-Desktop key ${keycode}`);
}
assert.deepEqual(desktopLayer.smartActionGroups[0].actionIds, desktopSmartIds);
await access(new URL("worklouder", import.meta.url), constants.X_OK);
await access(new URL("install-node", import.meta.url), constants.X_OK);
const runtime = Object.fromEntries((await readFile(new URL("node-runtime", import.meta.url), "utf8"))
  .split("\n").filter((line) => line && !line.startsWith("#")).map((line) => line.split("=")));
assert.match(runtime.node_version, /^22\.\d+\.\d+$/);
assert.equal(runtime.node_dist, "https://nodejs.org/dist");
for (const arch of ["arm64", "x64"]) assert.match(runtime[`node_sha256_${arch}`], /^[a-f0-9]{64}$/);
for (const arch of ["arm64", "x64"]) assert.match(runtime[`node_sha256_linux_${arch}`], /^[a-f0-9]{64}$/);
await access(new URL("state-dir", import.meta.url));
await access(new URL("../skills/setup/SKILL.md", import.meta.url));
await access(new URL("../skills/status/SKILL.md", import.meta.url));
const portSkill = await readFile(new URL("../skills/port/SKILL.md", import.meta.url), "utf8");
assert.match(portSkill, /^allowed-tools: Bash\(\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/worklouder port:\*\)$/m);
await access(new URL("../resources/setup/index.html", import.meta.url));
console.log("Plugin manifests, hook launcher, and both device layers passed validation.");
