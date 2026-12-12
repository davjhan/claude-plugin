// macOS: presses the Mute or Unmute button of a Claude Desktop voice call and prints which one, or
// prints nothing when no window of Claude Desktop has such a button. Run with `osascript -l JavaScript`.
// A button counts when its accessibility title or description starts with "Mute" or "Unmute".
// Claude Desktop's windows hold Chromium web areas, and Chromium answers the search VoiceOver uses
// (AXUIElementsForSearchPredicate: buttons whose name contains some text) in about a millisecond, so
// only the few levels above each web area are walked. Walking every element through System Events
// took about 20 ms each. It needs Accessibility permission for the app the helper runs under, the
// same permission the other Claude-Desktop keys need.
ObjC.import("AppKit");
ObjC.import("ApplicationServices");

var CLAUDE = "com.anthropic.claudefordesktop";
// Web areas sit a dozen or so levels down; this bounds the walk above them.
var LIMIT = 500;
var LABEL = /^\s*(un)?mute\b/i;
var SEARCH = $({
  AXSearchKey: "AXButtonSearchKey", AXSearchText: "mute", AXResultsLimit: 50, AXDirection: "AXDirectionNext",
});

// An attribute's value as an object, or null when the element lacks it.
function attribute(element, name) {
  var ref = Ref();
  var error = $.AXUIElementCopyAttributeValue(element, $(name), ref);
  // kAXErrorAPIDisabled: no Accessibility permission. The helper explains it.
  if (error === -25211) throw new Error("not allowed assistive access (-25211)");
  if (error !== 0) return null;
  return ObjC.castRefToObject(ref[0]);
}

function text(element, name) {
  var value = attribute(element, name);
  if (!value || !value.isKindOfClass($.NSString)) return null;
  return ObjC.unwrap(value);
}

// Appends an NSArray's items to out.
function append(out, array) {
  if (!array || !array.isKindOfClass($.NSArray)) return out;
  var count = array.count;
  for (var i = 0; i < count; i++) out.push(array.objectAtIndex(i));
  return out;
}

// The web areas in Claude Desktop's windows, breadth first, by index.
function webAreas(app) {
  var queue = append([], attribute(app, "AXWindows"));
  var found = [];
  for (var next = 0; next < queue.length && next < LIMIT; next++) {
    if (text(queue[next], "AXRole") === "AXWebArea") found.push(queue[next]);
    else append(queue, attribute(queue[next], "AXChildren"));
  }
  return found;
}

// The first button in webArea labelled Mute or Unmute, with its label.
function muteButton(webArea) {
  var ref = Ref();
  if ($.AXUIElementCopyParameterizedAttributeValue(webArea, $("AXUIElementsForSearchPredicate"), SEARCH, ref) !== 0) {
    return null;
  }
  var buttons = append([], ObjC.castRefToObject(ref[0]));
  for (var i = 0; i < buttons.length; i++) {
    var labels = [text(buttons[i], "AXTitle"), text(buttons[i], "AXDescription")];
    for (var j = 0; j < labels.length; j++) {
      if (labels[j] && LABEL.test(labels[j])) return { element: buttons[i], label: labels[j] };
    }
  }
  return null;
}

function run() {
  if (!$.AXIsProcessTrusted()) throw new Error("not allowed assistive access (-25211)");
  var running = $.NSRunningApplication.runningApplicationsWithBundleIdentifier(CLAUDE);
  if (!running.count) return "";
  var areas = webAreas($.AXUIElementCreateApplication(running.objectAtIndex(0).processIdentifier));
  for (var i = 0; i < areas.length; i++) {
    var button = muteButton(areas[i]);
    if (!button) continue;
    $.AXUIElementPerformAction(button.element, $("AXPress"));
    return /^\s*un/i.test(button.label) ? "Unmute" : "Mute";
  }
  return "";
}

run();
