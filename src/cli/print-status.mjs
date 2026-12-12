// The text /worklouder:status prints.
import { appOf } from "../sessions/apps.mjs";
import { defaultPort } from "../shared/locations.mjs";

// Where an Agent Key's session runs.
function describePlace(slot) {
  const app = appOf(slot);
  if (!app) return `${slot.tty} (lights only)`;
  return app.describePlace(slot);
}

// A session opened since its last hook event shows its state, but its key is off, or purple while
// it's the selected session.
function describeState(slot) {
  if (slot.seen && slot.selected) return `${slot.state}, selected (key purple)`;
  if (slot.seen) return `${slot.state}, seen (key off)`;
  return slot.state;
}

function describeLayer(added) {
  if (added) return "added";
  return "not confirmed";
}

// "00:41:02  Claude Helper (Claude), zoom.us (not Claude)"
function describeRecording({ at, processes }) {
  const names = processes.map(({ name, counted }) => `${name} (${counted ? "Claude" : "not Claude"})`);
  return `${at.slice(11, 19)}  ${names.join(", ")}`;
}

// The helper's port and where it comes from. Also used by `scripts/worklouder port`.
export function describePort(port, source) {
  if (source === "port.json") return `${port} (set in port.json)`;
  return `${port} (default)`;
}

// Helpers from before the port command don't report their port, and they always used the default.
function helperPort(status) {
  if (status.port) return describePort(status.port, status.portSource);
  return describePort(defaultPort, "default");
}

export function printStatus(status) {
  console.log(`Input: ${status.input}`);
  console.log(`Helper port: ${helperPort(status)}`);
  for (const { id, deviceType } of status.devices) {
    let selected = "";
    if (id === status.selectedDevice) selected = " (selected)";
    console.log(`  ${id}  ${deviceType}${selected}`);
  }
  if (status.activeLayer) console.log(`Active layer: ${status.activeLayer.layer} (profile ${status.activeLayer.profile})`);
  if (status.slots.some(Boolean)) {
    console.log("Agent Keys");
    status.slots.forEach((slot, index) => {
      if (slot) console.log(`  ${index + 1}  ${slot.name}  ${describeState(slot)}  ${describePlace(slot)}`);
    });
  }
  // Helpers from before 1.4.0 don't report the microphone.
  if (typeof status.listening === "boolean") {
    console.log(`Microphone: ${status.listening ? "Claude is listening" : "not listening"}`);
  }
  if (status.lastRecording) console.log(`Last microphone use: ${describeRecording(status.lastRecording)}`);
  if (status.listeningError) console.log(status.listeningError);
  if (status.composeError) console.log(status.composeError);
  if (status.microphoneKey === false) {
    console.log("No layer in this profile has the lit Microphone key. Add the Claude-Desktop layer again in /worklouder:setup, select it on the device, and remove the old copy in Input.");
  }
  // The Claude-Desktop layer setup installs has no Approve / Send key (claude.approve), so its absence
  // is not reported: adding the layer again could never fix it.
  if (status.recentKeys?.length) {
    console.log("Recent keys");
    for (const { identifier, result, at } of status.recentKeys) console.log(`  ${at.slice(11, 19)}  ${identifier}  ${result}`);
  }
  if (status.lastAction) console.log(status.lastAction);
  if (status.error) console.log(status.error);
  console.log(`Claude-CLI layer: ${describeLayer(status.layers.cli)}`);
  console.log(`Claude-Desktop layer: ${describeLayer(status.layers.desktop)}`);
  console.log(`Node.js: ${status.node.version} at ${status.node.path}`);
}
