# Game Test Guidelines

## Scope

These tests cover what ServerConnector promises to the players and operators of a Velocity proxy: who may connect to the proxy and to a server, `/<server-name>` commands, the join / switch / leave messages, and the fallback server after a kick. Configuration parsing and message formatting are not repeated here.

The operations are automated in [`e2e/`](e2e) (one scenario file per `OP`), on a real Velocity proxy with plain Paper backends, LuckPerms and bot players, using [`paper-e2e`](https://github.com/okocraft/public-ops/tree/main/paper-e2e). Run them with `./gradlew build` and then `paper-e2e run` (the [README of `paper-e2e`](https://github.com/okocraft/public-ops/tree/main/paper-e2e) shows how to start it), or start the `E2E` workflow before a release.

Not covered: the first-join message (not automated, no scenario was written for it), and `message-sending-setting` set to `false` (the notifications are only checked with the settings on).

## Core Behaviors

### CB-001: Connecting needs the matching permission

**Description:** With the default configuration, joining the proxy needs `serverconnector.connect.proxy` (a refused player is kicked with a message), and connecting to a server needs `serverconnector.connect.<server>` (or the node configured for it). A player denied a server is told so and stays where they are. The initial server is the fallback server when the player may not use the default one.

**Importance:** It decides who gets into which server.

**Related code:** `listener/PlayerListener.java` (`onLogin`, `onChooseInitialServer`, `onConnect`).

### CB-002: Join, switch and leave are announced

**Description:** When enabled in `message-sending-setting`, the players on the proxy are told that a player joined the proxy, was moved to a server, or left.

**Importance:** The notifications are how players see each other come and go.

**Related code:** `PlayerListener#onServerConnect`, `onDisconnect`.

### CB-003: `/<server-name>` connects a player

**Description:** `/<server-name>` connects the sender to the server (permission `serverconnector.slashserver.<server-name>`), says "Connecting...", refuses a player who is already there, and `/<server-name> <player>` moves another player (`serverconnector.slashserver.other-players`).

**Importance:** It is the everyday way to move between servers.

**Related code:** `command/SlashServerCommand.java`.

### CB-004: A kicked player is sent to the fallback server

**Description:** A player kicked by a server (not during the connection) is redirected to `server-to-send-when-kicked` and told the server and the reason.

**Importance:** Without it a kick from a game server disconnects the player from the whole network.

**Related code:** `PlayerListener#onKick`.

## Platform Dependency Points

### DP-001: Velocity's connection events

**Platform:** Velocity API.

**Usage:** `LoginEvent` (deny), `PlayerChooseInitialServerEvent`, `ServerPreConnectEvent` (deny), `ServerPostConnectEvent`, `KickedFromServerEvent` (redirect), `DisconnectEvent`.

**Affected behaviors:** CB-001, CB-002, CB-004.

**Regression risks:** An event stops firing, the result type changes, or the order of events changes so that a denial or a redirect is lost.

### DP-002: Velocity's permission and command APIs, and LuckPerms

**Platform:** Velocity API, LuckPerms (`Player#hasPermission`).

**Usage:** `hasPermission` for every node above; commands registered for each server.

**Affected behaviors:** CB-001, CB-003.

## Viewpoints and Operations

### OP-000: The plugin loads and a player can join

The plugin loads without errors, and a player joins through the proxy and ends up on the first backend, with permission checks off.

**Covers:** DP-001

### OP-001: Join, switch and leave notifications

**Setup:** two backends (`hub`, `game`), permissions off, two bots. **Operation:** Bob joins after Alice; Bob is moved to `game`; Bob leaves.

**Verify:** Alice is told, in turn and once each, that Bob joined the proxy, was moved to the server game, and left the proxy.

**Covers:** CB-002, DP-001

### OP-002: Kick and fallback

**Setup:** three backends (`hub`, `game`, `safe`) and `server-to-send-when-kicked: "safe"`. The fallback is not the proxy's own first server, because Velocity would send a kicked player there by itself and the check would pass without the plugin (a run without the plugin showed it).

**Operation:** Alice is moved to `game`; `game`'s console kicks her with a reason.

**Verify:** The proxy reports her on `safe`, still connected, and she read the server name and the reason in the plugin's message.

**Covers:** CB-004, DP-001

### OP-003: Permissions

**Setup:** LuckPerms; the default group has the proxy and `hub` nodes. **Operation:** Alice joins; `send Alice game` without the `game` node; the node is granted and the same `send` is repeated; the proxy node is removed and new players join until one is refused.

**Verify:** Alice lands on `hub`; the first `send` is refused with the message and she stays; after the grant it works (the control); the new player is refused at login with the reason.

**Covers:** CB-001, DP-001, DP-002

### OP-004: `/game`

**Operation:** Alice types `/game` without `serverconnector.slashserver.game`, then with it, then once more. Then she types `/game Bob` without `serverconnector.slashserver.other-players`, with it, and `/game NoSuchGuy`.

**Verify:** The first is refused and she stays; the second says it is connecting and she ends up on `game`; the third says she is already connected. `/game Bob` is refused and Bob stays on `hub`; with the permission Bob is moved to `game` and Alice is told; the missing player is reported.

**Covers:** CB-003, DP-002

### OP-005: Initial server

**Setup:** three backends (`hub`, `game`, `safe`), permission checks on, `server-to-send-when-kicked: "safe"`; the default group has the proxy node and the `safe` node but not the `hub` node. `hub` is the proxy's own first server, so only the plugin can send Alice to `safe`.

**Operation:** Alice joins the proxy.

**Verify:** The proxy reports her on `safe`.

**Covers:** CB-001, DP-001

## Conditional Test Areas

### CT-001: Velocity connection events

**Trigger:** A Velocity update that touches the player connection flow or its events.

**Related dependency points:** DP-001

**Possible regressions:** A denial or a redirect is ignored, or a notification is sent twice or not at all.

**Recommended verification:** Run `OP-001` to `OP-005` against the new Velocity (the version comes from `gradle/libs.versions.toml`).
