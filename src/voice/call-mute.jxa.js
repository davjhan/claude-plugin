// macOS: presses the Mute or Unmute button of a Claude Desktop voice call and prints which one, or
// prints nothing when no window of Claude Desktop has such a button. Run with `osascript -l JavaScript`.
// A button counts when its accessibility title, description or help starts with "Mute" or "Unmute".
// Needs Accessibility permission for the app the helper runs under. It reads one level of the window
// at a time, all children's roles and labels in one request each, and gives up after a few thousand
// elements or two seconds, so a press never waits long.
var CLAUDE = "com.anthropic.claudefordesktop";
var LIMIT = 4000;
var DEADLINE = Date.now() + 2000;
var LABEL = /^\s*(un)?mute\b/i;
// Elements with no children worth searching.
var LEAVES = ["AXStaticText", "AXImage", "AXTextArea", "AXTextField", "AXLink", "AXCheckBox", "AXRadioButton",
  "AXMenuButton", "AXPopUpButton", "AXSlider", "AXHeading", "AXValueIndicator"];

// Batch reads fail when one element lacks the attribute; then each is read on its own.
function labels(children, attribute, count) {
  try {
    var all = children[attribute]();
    if (all.length === count) return all;
  } catch (error) {}
  var out = [];
  for (var i = 0; i < count; i++) {
    try {
      out.push(children[i][attribute]());
    } catch (error) {
      out.push(null);
    }
  }
  return out;
}

function buttonLabel(titles, descriptions, helps, index) {
  var candidates = [titles[index], descriptions[index], helps[index]];
  for (var i = 0; i < candidates.length; i++) {
    if (typeof candidates[i] === "string" && LABEL.test(candidates[i])) return candidates[i];
  }
  return null;
}

function run() {
  var processes = Application("System Events").processes.whose({ bundleIdentifier: CLAUDE });
  if (!processes.length) return "";
  var queue = processes[0].windows();
  var seen = 0;
  while (queue.length && seen < LIMIT && Date.now() < DEADLINE) {
    var children = queue.shift().uiElements;
    var roles;
    try {
      roles = children.role();
    } catch (error) {
      continue;
    }
    seen += roles.length;
    var buttons = roles.some(function (role) { return role === "AXButton"; });
    if (buttons) {
      var titles = labels(children, "title", roles.length);
      var descriptions = labels(children, "description", roles.length);
      var helps = labels(children, "help", roles.length);
      for (var i = 0; i < roles.length; i++) {
        if (roles[i] !== "AXButton") continue;
        var label = buttonLabel(titles, descriptions, helps, i);
        if (!label) continue;
        children[i].actions.byName("AXPress").perform();
        return /^\s*un/i.test(label) ? "Unmute" : "Mute";
      }
    }
    for (var j = 0; j < roles.length; j++) {
      if (roles[j] !== "AXButton" && LEAVES.indexOf(roles[j]) < 0) queue.push(children[j]);
    }
  }
  return "";
}

run();
