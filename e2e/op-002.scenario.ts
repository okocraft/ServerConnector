import { defineProxyScenario } from "@okocraft/paper-e2e";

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

/** OP-002: a player kicked from a server is sent to the fallback server with the reason. */
export default defineProxyScenario({
  id: "OP-002",
  title: "A player kicked from a server lands on the fallback server and is told why",
  covers: ["CB-004"],
  backends: ["hub", "game", "safe"],
  bots: ["Alice"],
  files: { "plugins/serverconnector/config.yml": CONFIG },
  async run(env, recorder) {
    const alice = env.bot("Alice");
    env.proxy.command("send Alice game");
    const onGame = await env.waitUntil(async () => (await env.serverOf("Alice", 500)) === "game", 15_000, 500);
    alice.clear();

    // The kick comes from the backend, as a game server would do it.
    env.backend("game").command("kick Alice Bye from game");
    const back = await env.waitUntil(async () => (await env.serverOf("Alice", 500)) === "safe", 15_000, 500);
    await alice.waitFor(() => alice.messages.some((m) => m.text.includes("kicked from the server")), 5000);
    recorder.check(
      "OP-002:fallback",
      "After the kick Alice is on the fallback server safe (not on hub, where Velocity itself would send her), still connected",
      onGame && back,
      `on game before=${onGame}, on safe after=${back}`,
      ["CB-004"],
    );
    recorder.check(
      "OP-002:reason",
      "Alice reads the server name and the kick reason",
      alice.messages.some((m) => m.text.includes("kicked from the server game") && m.text.includes("Bye from game")),
      JSON.stringify(alice.messages.map((m) => m.text)),
      ["CB-004"],
    );
    const errors = env.proxy.errors();
    recorder.check("OP-002:errors", "No errors in the proxy log", errors.length === 0, errors.join("\n") || "none", ["CB-004"]);
  },
});
