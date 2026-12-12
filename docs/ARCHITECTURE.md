# Architecture

Work Louder for Claude Code connects Claude Code sessions to a Work Louder device through the Work
Louder Input app. Each Agent Key shows one session's state and brings it forward when pressed.

## Processes

Three kinds of process run the same entry point, `src/main.mjs`, through `scripts/worklouder`:

| Process | Started by | Lives | Code |
|---|---|---|---|
| **Hook** | Claude Code, on every event in `hooks/hooks.json` | One event, then exits | `src/hook/` |
| **Command** | You, or a skill: `/worklouder:setup`, `/worklouder:status`, `scripts/worklouder …` | One command, then exits | `src/cli/` |
| **Helper** | The first hook or command that finds no helper running | While Input is connected; otherwise until idle for 90 s. Also until `port.json` names another port | `src/helper/` |

Hooks and commands only report and ask. The helper keeps all state, talks to Input, and acts on key
presses. There is never more than one helper.

The helper saves its session list to `sessions.json` whenever it changes and loads it on start, so a
restarted helper keeps the Agent Keys. The helper stops itself when idle only when no session holds a key and Input is not connected: Input
sends a key press only to a connected helper, so a stopped one would leave every key dead. It also stops, sessions or not,
within 5 s of `port.json` naming another port, and the next event starts a helper there. A stopped Claude Desktop session keeps its key
until it is archived or deleted, so the helper keeps running after Claude Desktop quits: the key must keep
its light and reopen the session when pressed.

```
 Claude Code (terminal or Claude Desktop)
        │ hook event (stdin JSON + environment)
        ▼
 ┌──────────────┐  callHelper("event")   ┌──────────────────────────────┐  WebSocket   ┌───────────┐
 │ hook process │ ─────────────────────► │            helper            │ ◄──────────► │ Input app │ ◄─► device
 └──────────────┘    HTTP on 127.0.0.1   │ sessions · lights · keys     │              └───────────┘
 ┌──────────────┐  callHelper("status") │ setup server · maintenance   │
 │ command      │ ─────────────────────► │                              │ ── AppleScript ──► Terminal / iTerm2 / Ghostty
 └──────────────┘                        │                              │ ── claude:// ────► Claude Desktop
                                         │                              │ ── desktop tool ─► terminal window (Linux)
 ┌──────────────┐  /setup/api/*          │                              │
 │ setup page   │ ─────────────────────► │                              │
 │ (browser)    │   token from the URL   └──────────────────────────────┘
 └──────────────┘
```

## How a process starts

The JavaScript never calls the shell scripts. Claude Code runs the shell script, and the script picks a
Node.js and runs `src/main.mjs` with it. A script has to come first because `main.mjs` can't choose
the Node.js it is already running on.

| Process | Chain |
|---|---|
| Hook | Claude Code → `hooks/hooks.json` → `scripts/worklouder hook` → `src/main.mjs hook` → `src/hook/hook.mjs` |
| Skill command | `/worklouder:setup`, `/worklouder:status` or `/worklouder:port` → `skills/*/SKILL.md` → `scripts/worklouder setup` (or `status`, `port`) → `src/main.mjs` → `src/cli/commands.mjs` |
| Terminal command | You → `scripts/worklouder device 2` (or `add-layer`) → `src/main.mjs` → `src/cli/commands.mjs` |
| Helper | `callHelper()` in `src/shared/helper-connection.mjs` → `node src/main.mjs serve` → `src/helper/helper.mjs` |

The helper skips `scripts/worklouder`: it is started with the same Node.js as the hook or command that
started it, which the script has already checked.

### Choosing Node.js (`scripts/worklouder`)

1. It reads the pinned version from `scripts/node-runtime`, a settings file both scripts load with `.`.
2. It tries `WORKLOUDER_NODE_PATH` or `node` on PATH, then the plugin's own copy in
   `<data folder>/runtime/v<version>/bin/node`. `src/main.mjs` exits with code 3 on Node.js older than
   22.4, before reading any input, and the script then tries the next one.
3. If neither works, it starts `scripts/install-node` in the background:
   - a hook exits at once, so Claude Code never waits, and that event is lost;
   - a command says Node.js is downloading and to try again in a minute.

### Downloading Node.js (`scripts/install-node`)

1. It exits if the pinned version is already installed.
2. It takes a `runtime/.lock` folder so only one download runs. A lock older than 15 minutes was left by a
   download that died, and is replaced.
3. After a failure, hooks wait an hour before trying again (`runtime/.failed`); commands pass `--now`.
4. It downloads the build for the hardware from nodejs.org (`darwin-*` on macOS, `linux-*` on Linux),
   checks its SHA-256 (`shasum` on macOS, `sha256sum` on Linux), extracts `bin/node`, and checks that it runs.
5. It installs it, removes older versions, and runs `src/main.mjs onboard` with it to open first-run
   setup, because the session that needed it started without Node.js.

## Source layout

```
src/
  main.mjs                  entry point: Node.js version check, then hook | serve | command

  hook/hook.mjs             one hook event → identify the session → send it to the helper

  cli/
    commands.mjs            setup | onboard | status | device <id> | add-layer
    print-status.mjs        what status prints
    open-setup.mjs          asks the helper for a setup URL and opens the browser

  helper/
    helper.mjs              builds the parts below and connects them; start and stop
    commands.mjs            answers hooks and commands (event, status, device, add-layer, setup-url)
    keys.mjs                Agent Keys, joystick, New Chat, and the Claude-Desktop Microphone, Submit and Approve / Send keys
    keystrokes.mjs          the keystrokes those two keys send through System Events: Cmd+D, Cmd+Enter or Enter
    lights.mjs              redraws the Agent Key lights after a change
    setup-server.mjs        the setup page and its API
    maintenance.mjs         every 5 s: drop dead sessions, free archived desktop sessions, idle and port-change shutdown
    resources.mjs           loads the setup page, the two layers and the plugin version

  sessions/
    events.mjs              which hook events are tracked and the state each one sets
    identify.mjs            which session a hook event belongs to, and where it runs
    sessions.mjs            the session list: the rules for slots and state, no system calls
    apps.mjs                each app a session can run in, its driver on each platform, and what keys, status and setup do for it
    open-session.mjs        bring a session forward or open a new one, through the app's driver for this platform
    linux-processes.mjs     Linux: a process's TTY, start time and parents, from /proc
    desktop-sessions.mjs    Claude Desktop's session files: when a desktop session was archived or deleted
    drivers/                one way each to reach an app: focus(session, tools) and open(session, tools)
      applescript.mjs         macOS: Terminal, iTerm2 and Ghostty, by the tab's TTY
      claude-desktop.mjs      macOS: Claude Desktop, through claude:// links
      kitty.mjs               macOS and Linux: kitty's remote control
      wezterm.mjs             Linux: wezterm cli
      konsole.mjs             Linux: Konsole's D-Bus API
      ghostty-gtk.mjs         Linux: Ghostty's GTK actions over D-Bus
      controlled-terminal.mjs the steps the four above share: check the session, select its tab, raise the window
      linux-window.mjs        Linux: raise a terminal's window on GNOME, KDE, Hyprland, Sway or X11
      tmux.mjs                macOS and Linux: tmux panes, then the terminal its client runs in, through that app

  device/device.mjs         the Input connection: pairing, device choice, lights, layers, key presses

  compose/
    composing.mjs           macOS: whether Claude Desktop's message box has text to send, for Submit's light
    compose.jxa.js          the osascript script that reads the focused message box through Accessibility

  voice/
    listening.mjs           macOS: whether Claude is recording from a microphone, for the Microphone key's light
    probe.jxa.js            the osascript script that lists the processes recording from a microphone
    call-mute.mjs           macOS: mutes or unmutes a Claude Desktop call for the Microphone key
    call-mute.jxa.js        the osascript script that presses the call's Mute or Unmute button

  shared/
    locations.mjs           the data folder, its files, and the helper's default port
    private-files.mjs       reading and writing files only this user can read
    helper-port.mjs         the helper's port: the default, or the user's choice in port.json
    helper-connection.mjs   callHelper and stopHelper (hooks and commands) and listen (helper)

resources/
  claude-cli-layer.json     the Claude-CLI device layer
  claude-desktop-layer.json the Claude-Desktop device layer
  setup/                    the setup page
```

## One hook event, step by step

1. Claude Code runs `scripts/worklouder hook`. The script picks a Node.js, sets `WORKLOUDER_OWNER_PID`
   to the Claude Code process, and runs `src/main.mjs hook`.
2. `hook/hook.mjs` reads the event and runs `ps` on that process for its TTY and start time (on Linux it
   reads `/proc/<pid>/stat` instead, and checks whether the desktop can raise windows).
3. `sessions/identify.mjs` decides whether the event is tracked, and where the session runs: a
   terminal app (from `TERM_PROGRAM`; on Linux, `linuxWindowOnly` when the desktop can raise windows) or Claude Desktop (from `CLAUDE_CODE_ENTRYPOINT` and
   `CLAUDE_CODE_HOST_SESSION_ID`).
4. `callHelper("event")` sends it to the helper, starting the helper first if needed.
5. The helper's `Sessions.receive()` updates the session, and the lights redraw.
6. If this is the session's first event and first-run setup hasn't been shown for its layer type, the
   helper's answer carries a setup URL, and the hook opens it in the browser.

## One key press, step by step

1. Input sends `keyTriggered` with the key's identifier, such as `claude.agent.3`.
2. `device.mjs` passes it on if it came from the selected device.
3. `helper/keys.mjs` counts it once and queues it.
4. `sessions/open-session.mjs` looks up the session's app in `sessions/apps.mjs`, takes how that app
   is reached on this platform, and brings the session forward: AppleScript for a terminal tab on macOS,
   a `claude://code/continue` link for Claude Desktop, the terminal's own interface for kitty, WezTerm,
   Konsole and Ghostty on Linux, or the desktop's tool for any other Linux terminal's window. An app
   with nothing for this platform shows lights only.

## The Microphone key's light

Claude Code keeps its voice state (`idle`, `recording`, `processing`) to itself: no hook event or
status line field carries it, and Claude Desktop shows nothing either. macOS does know which processes
record from a microphone, so the helper asks it:

1. `voice/listening.mjs` starts `osascript -l JavaScript voice/probe.jxa.js` once, when the helper starts.
2. Every 0.5 s the script asks each microphone (a device with input streams) whether it is running
   (`kAudioDevicePropertyDeviceIsRunningSomewhere`). Only when one is does it read CoreAudio's process
   list (`kAudioHardwarePropertyProcessObjectList`) and each process's
   `kAudioProcessPropertyIsRunningInput`, which keeps it under about 1% CPU. It prints the recording PIDs
   each time that set changes, and exits once the helper is gone. A script that keeps failing before it
   prints anything, as on macOS before 14.2, is started five more times and then left stopped.
3. The helper looks the PIDs up with `ps`. Claude is listening when one of them runs from a `Claude.app`
   or `claude.app` bundle (Claude Desktop records dictation in its main process and voice calls in its
   audio service) or is the native `claude` CLI.
4. A change redraws the lights; `device.render` writes the `claude.voice` and `claude.approve` keys before the Agent Keys.

Input lights only API Smart Actions, so the Claude-Desktop layer's Microphone key is the `claude.voice`
Smart Action rather than a plain Cmd+D, and `helper/keystrokes.mjs` sends Cmd+D for it. It fills both
positions of the Creator Micro V2 Pro's double-width key, so Input lights both of that key's lights.
Submit is the `claude.submit` Smart Action. The helper answers it with Cmd+Enter, which approves a
prompt, when the selected session waits on one or the message box watch reads an empty box; otherwise
with Enter, which sends what is typed. `claude.approve` from older layers does the same. The Claude-CLI layer
keeps a plain Space for `/voice`: its hold mode works from the terminal's key repeat, which a helper
can't reproduce, so that layer has no light. A layer without `claude.voice` answers -32009, which the
helper ignores for this key.

## The Submit key's light

Claude Desktop tells plugins nothing about its message box, so `compose/composing.mjs` starts
`osascript -l JavaScript compose/compose.jxa.js` when the helper starts. Every 0.5 s the script checks
which app is in front (NSWorkspace, no Apple event). Only while that is Claude Desktop does it ask
System Events for Claude's focused element, and only when that is the `AXTextArea` described as
"Prompt" with text left after trimming (an empty one holds a single line break) does it count. It
prints `1` or `0` when that changes, never the text. `device.render` lights `claude.submit` green
while it is `1`. Reading needs Accessibility for the app the helper runs under; without it the script
exits, and status shows why after the restarts run out.

## Where state lives

| State | Where | Lost when |
|---|---|---|
| Sessions, selected session, last action | Helper memory | The helper stops; hooks rebuild it as sessions send events |
| Setup page tokens | Helper memory | The helper stops; reopen setup |
| Input credentials, chosen device, layers added, first-run setups done | `settings.json` in the data folder | Never; delete the file to start over |
| Helper pid, command token and bound port | `runtime.json` in the data folder | Replaced by each new helper |
| The user's choice of helper port | `port.json` in the data folder | `/worklouder:port default` removes it |
| Node.js downloaded by the plugin | `runtime/` in the data folder | Never |

The data folder is `~/Library/Application Support/Work Louder/Claude Code` on macOS and
`$XDG_DATA_HOME/work-louder/claude-code` (normally `~/.local/share/work-louder/claude-code`) on Linux, or
`WORKLOUDER_STATE_DIR`. `scripts/state-dir` and `shared/locations.mjs` must pick the same folder.

## How Claude Desktop sessions behave

Found by probing Claude Desktop 4.29.0 (Claude Code 2.1.309) with temporary hooks. The desktop code is
built on these, so check them again after a major app update.

- **Hooks run in local desktop Code sessions,** from user settings and installed plugins alike. Each session
  runs its own `claude` process without a TTY. Hooks see `CLAUDE_CODE_ENTRYPOINT=claude-desktop` and
  `CLAUDE_CODE_HOST_SESSION_ID=local_…`, the ID the app's links use. Subagent events carry `agent_id`.
- **The app starts spare sessions** that fire SessionStart but may never get a prompt, so a desktop session
  takes a key on its first prompt, and first-run setup opens then too.
- **The process comes and goes; the session stays.** Quitting the app, its silent background updates, and
  memory pressure end every session's process with SessionEnd while the session stays in the sidebar.
  Opening the session again shows its transcript, and its next prompt starts a new process. So a desktop
  key is kept, marked stopped, until the session itself is gone.
- **`/clear` starts a new conversation in a new process** for the same sidebar session: a new session id with
  the same `local_…` ID. The new conversation takes over the session's key.
- **Archiving and deleting** are the only ways a session is really gone. Archiving keeps the session file
  and sets `isArchived` about a second after SessionEnd reaches the hook; deleting removes the file.
  SessionEnd's reason is "other" in every case, so the plugin reads the file instead
  (`Sessions.releaseArchived`).
- **Links:**
  - `claude://code/continue?session=local_…` opens that exact session, and relaunches the app if needed.
    It is undocumented; it backs the app's "Continue Last Claude Code Session" menu item.
  - `claude://code/new?folder=…` opens a new session in that folder with no dialog.
  - Both need `open -b com.anthropic.claudefordesktop` afterwards, or macOS leaves the previous app in front.
- **Keys in the app:** Page Up/Down and Escape work, and Escape leaves the same transcript as the Deny
  button. Enter, Up/Down, Option+P, typed `/diff` and Space do nothing, so the Claude-Desktop layer uses
  Cmd+Enter (approve), Cmd+Shift+I (model menu), Cmd+Shift+D (diff pane) and Cmd+D (dictation). There is no
  keyboard way to move between a prompt's options, so the encoder keeps Up/Down and Enter.
- **Declining a permission prompt sends no hook event,** so the key stays amber until the next event, unless a key opened the session, which turns it off.

## Assumptions that can break

Each of these is outside the plugin's control. If one changes, this is what happens.

| Assumption | Where | If it breaks |
|---|---|---|
| The helper's port (40000–48999, derived from the data folder path, or the one in `port.json`) is free | `shared/locations.mjs`, `shared/helper-port.mjs` | The helper can't start, so nothing on the device works. Commands say "Port N is used by another app" and point to `/worklouder:port <number>`; hooks fail silently. There is no automatic fallback port. |
| Input listens on port 19147 (or `WORKLOUDER_INPUT_PORT`) | `device/device.mjs` | Setup can't pair; status shows Input disconnected. |
| Node.js 22.4 or later is available, or can be downloaded | `scripts/worklouder`, `scripts/install-node` | Hooks do nothing until Node.js is installed. |
| `ps -o tty=,lstart=` output format | `sessions/identify.mjs` | No session is recognised; keys stay dark. |
| Linux: `/proc/<pid>/stat` field layout, and pseudo-terminals on device majors 136–143 | `sessions/linux-processes.mjs` | No session is recognised; keys stay dark. |
| Linux: the terminal's window belongs to a process above the session (not a separate server process) | `sessions/drivers/linux-window.mjs` | The key reports that the window could not be found. |
| kitty remote control (macOS and Linux), and on Linux `wezterm cli`, Konsole's D-Bus API and Ghostty's GTK actions (`present-surface`, `new-tab`), and the variables each sets in the shell | `sessions/drivers/` (`kitty.mjs`, `wezterm.mjs`, `konsole.mjs`, `ghostty-gtk.mjs`) | That terminal falls back to raising its window, or the key reports the terminal's error. |
| tmux `list-clients` and `display-message` formats, and the `TMUX`/`TMUX_PANE` variables | `sessions/drivers/tmux.mjs` | tmux sessions show lights only, or the key reports tmux's error. |
| Linux: the Window Calls extension's `List` and `Activate` methods | `sessions/drivers/linux-window.mjs` | GNOME Wayland sessions show lights only, or report that the extension needs an update. |
| Terminal, iTerm2 and Ghostty AppleScript dictionaries expose each tab's TTY | `sessions/drivers/applescript.mjs` | Agent Keys can't bring tabs forward; the error names the app. Ghostty needs 1.4 or later. |
| Claude Desktop sets `CLAUDE_CODE_ENTRYPOINT=claude-desktop` and `CLAUDE_CODE_HOST_SESSION_ID=local_…` for hooks | `sessions/identify.mjs` | Desktop sessions are ignored (no TTY), so they get no keys. |
| `claude://code/continue?session=…` opens a specific session. **Undocumented**: it backs the app's "Continue Last Claude Code Session" menu item | `sessions/drivers/claude-desktop.mjs` | Agent Keys stop switching Claude Desktop sessions. |
| Claude Desktop keeps sessions in `~/Library/Application Support/Claude/claude-code-sessions/<account>/<org>/local_….json` with `isArchived` | `sessions/desktop-sessions.mjs` | Archived or deleted desktop sessions keep their keys until the helper restarts. |
| Claude Desktop writes `isArchived` within 2 s of SessionEnd | `sessions/sessions.mjs` (`ARCHIVE_DELAY`) | No harm: the next check, 5 s later, sees it. |
| Claude Desktop's keyboard shortcuts (Cmd+Shift+I, Cmd+Shift+D) | `resources/claude-desktop-layer.json` | Those keys on the Claude-Desktop layer stop working. |
| Input reports a release and then a click for one press | `helper/keys.mjs` | A key could act twice, or not at all. |
| CoreAudio's process objects report `IsRunningInput` (macOS 14.2+), and JXA can call `AudioObjectGetPropertyData` through `ObjC.bindFunction` | `voice/probe.jxa.js` | The Microphone key stays dark; status shows why the microphone watch stopped. |
| Claude Desktop's message box is the focused `AXTextArea` described as "Prompt", and an empty one holds a single line break | `compose/compose.jxa.js` | The Submit key stays dark while there is text to send, or stays green on an empty box. |
| Claude Desktop records from processes inside `Claude.app`, and the CLI runs as `claude` or `…/claude/versions/<version>` | `voice/listening.mjs` (`isClaudeProcess`) | The Microphone key stays dark while that app records. A CLI started through `node` (an npm install) isn't recognised. |
| Cmd+D toggles dictation in Claude Desktop, and System Events may send it (Accessibility) | `helper/keystrokes.mjs` | The Microphone key reports the error; the light still follows the microphone. |
| Cmd+Enter approves a Claude Desktop permission prompt, plain Enter sends the message box and does nothing on a prompt, and the selected session is the one in front | `helper/keys.mjs`, `helper/keystrokes.mjs` | Approve / Send sends the other keystroke: Enter does nothing on a prompt, and Cmd+Enter in the message box does whatever Claude Desktop does with it. |
