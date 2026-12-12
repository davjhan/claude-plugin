# Changelog

All notable changes to this plugin. Versions follow [Semantic Versioning](https://semver.org/).

## [1.4.16] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet
- **sessions:** free Agent Keys take Claude Desktop's open Code sessions
- **keys:** fill free keys from hooks, and keep the selected key lit white
- **keys:** the current chat's key is purple, not white

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart
- **setup:** offer the Claude-Desktop layer unless the caller asks for the CLI

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search
- **keys:** read Claude Desktop's records only when a session starts or ends

## [1.4.15] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet
- **sessions:** free Agent Keys take Claude Desktop's open Code sessions
- **keys:** fill free keys from hooks, and keep the selected key lit white

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart
- **setup:** offer the Claude-Desktop layer unless the caller asks for the CLI

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search
- **keys:** read Claude Desktop's records only when a session starts or ends

## [1.4.14] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet
- **sessions:** free Agent Keys take Claude Desktop's open Code sessions
- **keys:** fill free keys from hooks, and keep the selected key lit white

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart
- **setup:** offer the Claude-Desktop layer unless the caller asks for the CLI

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.13] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet
- **sessions:** free Agent Keys take Claude Desktop's open Code sessions

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart
- **setup:** offer the Claude-Desktop layer unless the caller asks for the CLI

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.12] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart
- **setup:** offer the Claude-Desktop layer unless the caller asks for the CLI

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.11] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve
- **desktop:** the Microphone light, Send / Approve and Cancel / Clear for Claude Duet

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.10] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart
- **sessions:** a desktop session takes a key on any event but SessionStart

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.9] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it
- **helper:** keep the Agent Keys across a helper restart

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.8] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing
- **helper:** stay running while Input is connected, so key presses always reach it

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.7] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing

### Performance

- **desktop:** find the call's Mute button with Chromium's accessibility search

## [1.4.6] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call
- **desktop:** a Cancel / Clear key, and Send / Approve in place of Approve

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing

## [1.4.5] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use
- **desktop:** the Microphone key mutes and unmutes a Claude Desktop call

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing

## [1.4.4] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens
- **desktop:** install the maintainer's own Claude-Desktop layout
- **desktop:** light the Submit key while Claude listens, not Microphone
- **desktop:** light both halves of the Microphone key while Claude listens
- **desktop:** light Submit green while the message box has text to send
- **keys:** turn an Agent Key off once its session is opened
- **desktop:** Submit approves a prompt or sends the message, and status shows the last mic use

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received
- **status:** don't ask to re-add the layer when only Approve / Send is missing

## [1.4.3] - 2026-12-12

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key
- **lights:** clear a light error once that key works, and keep lighting Agent Keys
- **lights:** clear a key's light error when Input answers "missing key" for it
- **status:** show the active layer and the last keys the plugin received

## [1.4.2] - 2026-12-11

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)
- **desktop:** light Approve / Send red while Claude listens

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key

## [1.4.1] - 2026-12-11

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens
- **keys:** clear a finished session's green once a key brings it forward
- **desktop:** make Approve also send the message box
- **desktop:** add a Sidebar key (Cmd+B)

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors
- **status:** say when the active layer has no lit Microphone key

## [1.4.0] - 2026-12-11

### Features

- **linux:** download the Linux Node.js build, use the XDG data folder and open setup with xdg-open
- **linux:** find sessions through /proc and raise their terminal window
- **linux:** select tabs and open New Chat in kitty, WezTerm, Konsole and Ghostty
- **linux:** select tmux panes and open New Chat in tmux
- **sessions:** reach each app through a driver, and add kitty and WezTerm on macOS
- **sessions:** select tmux panes on macOS and Linux
- **desktop:** light the Microphone key while Claude listens

### Fixes

- **linux:** mention Linux in metadata and lights-only messages
- **sessions:** raise the window when a tab can't be selected, and clearer errors

## [1.3.0] - 2026-12-03

### Breaking changes

- **setup:** install a separate layer for Claude Desktop. The Claude Code layer is now named Claude-CLI, and setup is offered again so each layer is tracked on its own.

### Features

- **sessions:** support Claude Desktop sessions
- **helper:** let users choose the helper port
- **skills:** add /worklouder:port

### Fixes

- **sessions:** let a new conversation take over a Claude Desktop session's key after /clear
- **sessions:** keep desktop keys when Claude Desktop's session folders can't be found
- **helper:** stop helpers that predate the stop command
- **helper:** make port changes safe with several sessions running

### Performance

- **hook:** get the first-run setup URL in the helper's event reply

## [1.2.0] - 2026-12-01

### Features

- **setup:** show device name instead of serial number

### Fixes

- **sessions:** ignore background sessions

## [1.1.0] - 2026-11-25

### Features

- **layer:** turn off layer lighting and use orange group color

## [1.0.0] - 2026-11-13

Initial public release.
