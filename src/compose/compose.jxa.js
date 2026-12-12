// macOS: prints "1" while Claude Desktop is in front and its message box has keyboard focus and text
// to send, and "0" otherwise, one line each time that changes. Run with `osascript -l JavaScript`.
// It never prints what is typed. The message box is the focused AXTextArea that Claude Desktop
// describes as "Prompt"; an empty one holds a single line break. Reading it needs Accessibility
// permission for the app the helper runs under, the same permission the Microphone key's Cmd+D needs.
// It stops by itself once the process that started it is gone.
ObjC.import("AppKit");
ObjC.bindFunction("getppid", ["int", []]);

var CLAUDE = "com.anthropic.claudefordesktop";
// osascript's errors when macOS refuses Accessibility: "not allowed assistive access" (-1719, -25211).
var NOT_ALLOWED = /not allowed|assistive access|-1719|-25211/i;
var systemEvents = Application("System Events");

function claudeInFront() {
  var front = $.NSWorkspace.sharedWorkspace.frontmostApplication;
  return Boolean(front) && ObjC.unwrap(front.bundleIdentifier) === CLAUDE;
}

function readyToSubmit() {
  if (!claudeInFront()) return "0";
  try {
    var claude = systemEvents.processes.whose({ bundleIdentifier: CLAUDE })[0];
    var focused = claude.attributes.byName("AXFocusedUIElement").value();
    if (focused.role() !== "AXTextArea" || focused.description() !== "Prompt") return "0";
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
