// macOS: prints the IDs of the processes that are recording from a microphone, one line each time
// that set changes, e.g. "66080 71405" or "" for none. Run with `osascript -l JavaScript`.
// It reads CoreAudio's process objects (kAudioHardwarePropertyProcessObjectList, macOS 14.2+) and each
// one's kAudioProcessPropertyIsRunningInput, so it needs no microphone permission of its own.
// It stops by itself once the process that started it is gone.
ObjC.import("Foundation");
ObjC.bindFunction("AudioObjectGetPropertyDataSize", ["int", ["unsigned int", "void *", "unsigned int", "void *", "void *"]]);
ObjC.bindFunction("AudioObjectGetPropertyData", ["int", ["unsigned int", "void *", "unsigned int", "void *", "void *", "void *"]]);
ObjC.bindFunction("getppid", ["int", []]);

var SYSTEM_OBJECT = 1;
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function code(text) {
  return ((text.charCodeAt(0) << 24) | (text.charCodeAt(1) << 16) | (text.charCodeAt(2) << 8) | text.charCodeAt(3)) >>> 0;
}

// JXA can't pass a C struct or a typed array, so 32-bit values travel through NSMutableData bytes,
// written and read as little-endian base64.
function buffer(values) {
  var bytes = "";
  values.forEach(function (value) {
    for (var shift = 0; shift < 32; shift += 8) bytes += String.fromCharCode((value >>> shift) & 255);
  });
  var text = "";
  for (var i = 0; i < bytes.length; i += 3) {
    var a = bytes.charCodeAt(i), b = bytes.charCodeAt(i + 1), c = bytes.charCodeAt(i + 2);
    var n = (a << 16) | ((b || 0) << 8) | (c || 0);
    text += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (isNaN(b) ? "=" : B64[(n >> 6) & 63]) + (isNaN(c) ? "=" : B64[n & 63]);
  }
  return $.NSMutableData.alloc.initWithBase64EncodedStringOptions($(text), 0);
}

function values(data) {
  var text = ObjC.unwrap(data.base64EncodedStringWithOptions(0));
  var bytes = [];
  for (var i = 0; i < text.length; i += 4) {
    var n = (B64.indexOf(text[i]) << 18) | (B64.indexOf(text[i + 1]) << 12)
      | ((text[i + 2] === "=" ? 0 : B64.indexOf(text[i + 2])) << 6) | (text[i + 3] === "=" ? 0 : B64.indexOf(text[i + 3]));
    bytes.push((n >> 16) & 255);
    if (text[i + 2] !== "=") bytes.push((n >> 8) & 255);
    if (text[i + 3] !== "=") bytes.push(n & 255);
  }
  var out = [];
  for (var j = 0; j + 3 < bytes.length; j += 4) {
    out.push((bytes[j] | (bytes[j + 1] << 8) | (bytes[j + 2] << 16) | (bytes[j + 3] << 24)) >>> 0);
  }
  return out;
}

// Property addresses are built once each.
var addresses = {};
function address(selector, scope) {
  var key = selector + (scope || "glob");
  if (!addresses[key]) addresses[key] = buffer([code(selector), code(scope || "glob"), 0]);
  return addresses[key];
}

// count 32-bit values of a property, or null when the object has gone.
function read(object, selector, count) {
  var size = buffer([count * 4]);
  var data = buffer(new Array(count).fill(0));
  if ($.AudioObjectGetPropertyData(object, address(selector).mutableBytes, 0, null, size.mutableBytes, data.mutableBytes)) return null;
  return values(data).slice(0, values(size)[0] / 4);
}

function sizeOf(object, selector, scope) {
  var size = buffer([0]);
  if ($.AudioObjectGetPropertyDataSize(object, address(selector, scope).mutableBytes, 0, null, size.mutableBytes)) return null;
  return values(size)[0];
}

function list(selector) {
  var size = sizeOf(SYSTEM_OBJECT, selector);
  if (size === null) return null;
  return read(SYSTEM_OBJECT, selector, size / 4) || [];
}

// The devices with input streams (microphones), listed again every 10 s in case one is plugged in.
var inputDevices = [];
var devicesListedAt = 0;
function microphones() {
  if (Date.now() - devicesListedAt > 10000) {
    inputDevices = (list("dev#") || []).filter(function (device) {
      return sizeOf(device, "stm#", "inpt") > 0;
    });
    devicesListedAt = Date.now();
  }
  return inputDevices;
}

// Whether any microphone is running for some process (kAudioDevicePropertyDeviceIsRunningSomewhere).
// A few devices are cheaper to ask than every process, so processes are listed only when this is true.
function anyMicrophoneRunning() {
  return microphones().some(function (device) {
    var running = read(device, "gone", 1);
    return Boolean(running && running[0]);
  });
}

function recordingProcesses() {
  if (!anyMicrophoneRunning()) return "";
  var objects = list("prs#") || [];
  var pids = [];
  objects.forEach(function (object) {
    var running = read(object, "piri", 1);
    if (!running || !running[0]) return;
    var pid = read(object, "ppid", 1);
    if (pid && pid[0]) pids.push(pid[0]);
  });
  return pids.sort(function (a, b) { return a - b; }).join(" ");
}

if (list("prs#") === null) throw new Error("CoreAudio has no process list. macOS 14.2 or later is needed.");
var output = $.NSFileHandle.fileHandleWithStandardOutput;
var parent = $.getppid();
var last = null;
while ($.getppid() === parent) {
  var current = recordingProcesses();
  if (current !== last) {
    output.writeData($(current + "\n").dataUsingEncoding($.NSUTF8StringEncoding));
    last = current;
  }
  delay(0.5);
}
