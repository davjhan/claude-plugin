// macOS: prints "1" while Claude Desktop or Claude Duet is in front and its message box has keyboard
// focus and text to send, and "0" otherwise, one line each time that changes. Run with
// `osascript -l JavaScript`. It never prints what is typed. Claude Desktop's message box is the focused
// AXTextArea it describes as "Prompt"; an empty one holds a single line break. In Claude Duet any
// focused text area or field counts. Reading it needs Accessibility
// permission for the app the helper runs under, the same permission the Microphone key's Cmd+D needs.
// It stops by itself once the process that started it is gone.
ObjC.import("AppKit");
ObjC.bindFunction("getppid", ["int", []]);

var CLAUDE = "com.anthropic.claudefordesktop";
var DUET = "com.anthropic.aibo.macOS";
// osascript's errors when macOS refuses Accessibility: "not allowed assistive access" (-1719, -25211).
var NOT_ALLOWED = /not allowed|assistive access|-1719|-25211/i;
var systemEvents = Application("System Events");

// The bundle identifier of the app in front, when it is Claude Desktop or Claude Duet.
function claudeInFront() {
  var front = $.NSWorkspace.sharedWorkspace.frontmostApplication;
  if (!front) return null;
  var id = ObjC.unwrap(front.bundleIdentifier);
  return id === CLAUDE || id === DUET ? id : null;
}

function isMessageBox(app, focused) {
  var role = focused.role();
  if (app === DUET) return role === "AXTextArea" || role === "AXTextField";
  return role === "AXTextArea" && focused.description() === "Prompt";
}

function readyToSubmit() {
  var app = claudeInFront();
  if (!app) return "0";
  try {
    var process = systemEvents.processes.whose({ bundleIdentifier: app })[0];
    var focused = process.attributes.byName("AXFocusedUIElement").value();
    if (!isMessageBox(app, focused)) return "0";
    return String(focused.value() || "").trim() ? "1" : "0";
  } catch (error) {
    // Without Accessibility nothing can be read, so the script exits and the helper reports why.
    if (NOT_ALLOWED.test(String(error))) throw error;
    // Claude Desktop changing windows, or a focused element with no value: nothing to send.
    return "0";
  }
}

var output = $.NSFileHandle.fileHandleWithStandardOutput;
var parent = $.getppid();
var last = null;
while ($.getppid() === parent) {
  var current = readyToSubmit();
  if (current !== last) {
    output.writeData($(current + "\n").dataUsingEncoding($.NSUTF8StringEncoding));
    last = current;
  }
  // The run loop, not delay(), so NSWorkspace sees which app is in front now.
  $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.5));
}
