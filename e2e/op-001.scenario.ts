import { defineProxyScenario } from "@okocraft/paper-e2e";

/** Permission checks off: the notifications and the kick fallback are what is tested. */
const CONFIG = `server-to-send-when-kicked: "hub"
message-sending-setting:
  join: true
  leave: true
  switch: true
  first-join: false
server-permission:
  enable: false
`;

/** OP-001: join, switch and leave notifications reach the other players. */
export default defineProxyScenario({
  id: "OP-001",
  title: "Join, server switch and leave are announced to the players on the proxy",
  covers: ["CB-002"],
  backends: ["hub", "game"],
  bots: ["Alice", "Bob"],
  files: { "plugins/serverconnector/config.yml": CONFIG },
  async run(env, recorder) {
    const alice = env.bot("Alice");
    const bob = env.bot("Bob");
    const joined = alice.messages.map((m) => m.text);
    // Alice joined first, so she sees Bob's join; Bob only sees his own.
    recorder.check(
      "OP-001:join",
      "Alice, who was already on, is told that Bob joined the proxy",
      alice.messages.some((m) => m.text.includes("Bob joined the proxy.")),
      JSON.stringify(joined),
      ["CB-002"],
    );

    alice.clear();
    bob.clear();
    env.proxy.command("send Bob game");
    await alice.waitFor(() => alice.messages.some((m) => m.text.includes("moved to the server")), 15_000);
    recorder.check(
      "OP-001:switch",
      "Alice is told that Bob has been moved to the server game",
      alice.messages.some((m) => m.text.includes("Bob has been moved to the server game.")),
      JSON.stringify(alice.messages.map((m) => m.text)),
      ["CB-002"],
    );

    alice.clear();
    await bob.quit();
    await alice.waitFor(() => alice.messages.some((m) => m.text.includes("left the proxy")), 10_000);
    recorder.check(
      "OP-001:leave",
      "Alice is told that Bob left the proxy",
      alice.messages.some((m) => m.text.includes("Bob left the proxy.")),
      JSON.stringify(alice.messages.map((m) => m.text)),
      ["CB-002"],
    );
    const errors = env.proxy.errors();
    recorder.check("OP-001:errors", "No errors in the proxy log", errors.length === 0, errors.join("\n") || "none", ["CB-002"]);
  },
});
