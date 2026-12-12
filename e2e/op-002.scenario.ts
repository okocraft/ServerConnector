import { proxyScenario } from "@okocraft/paper-e2e";
import { CONFIG_FILE } from "./support.ts";

// The fallback is not the proxy's own first server (`try`): only the plugin can send her to `safe`.
const CONFIG = `server-to-send-when-kicked: "safe"
message-sending-setting:
  join: false
  leave: false
  switch: false
  first-join: false
server-permission:
  enable: false
`;

const KICK_MESSAGE_TIMEOUT_MS = 5_000;

export default proxyScenario({
  id: "OP-002",
  title: "A player kicked from a server lands on the fallback server and is told why",
  backends: ["hub", "game", "safe"],
  bots: ["Alice"],
  files: { [CONFIG_FILE]: CONFIG },
  async run(env, t) {
    const alice = env.bot("Alice");
    let onGame = false;
    await t.step("The console moves Alice to game", async () => {
      env.proxy.command("send Alice game");
      onGame = await env.waitForServer("Alice", "game");
    });

    await t.step("The game server kicks Alice", async () => {
      // The kick comes from the backend, as a game server would do it.
      await env.act(() => env.backend("game").command("kick Alice Bye from game"), {
        until: () => alice.messages.some((m) => m.text.includes("kicked from the server")),
        timeoutMs: KICK_MESSAGE_TIMEOUT_MS,
      });
      const onSafe = await env.waitForServer("Alice", "safe");
      const seen = alice.received();
      t.check({
        key: "fallback",
        title:
          "After the kick Alice is on the fallback server safe (not on hub, where Velocity itself would send her), still connected",
        observed: { onGameBefore: onGame, onSafeAfter: onSafe },
        expect: { "Alice was on game": onGame, "Alice ends up on safe": onSafe },
      });
      t.check({
        key: "reason",
        title: "Alice reads the server name and the kick reason",
        observed: { alice: seen },
        expect: {
          "the message names the server and the reason": seen.messages.some(
            (m) => m.includes("kicked from the server game") && m.includes("Bye from game"),
          ),
        },
      });
    });
  },
});
