import { defineProxyScenario } from "@okocraft/paper-e2e";

/** The default configuration: permissions are checked for the proxy and for every server. */
export default defineProxyScenario({
  id: "OP-003",
  title: "Connecting to the proxy and to a server needs the matching permission",
  covers: ["CB-001"],
  backends: ["hub", "game"],
  // Not yet: the proxy permission is granted to the default group by setup, the server permissions as we go.
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.hub true",
  ],
  async run(env, recorder) {
    const alice = await env.tryJoin({ username: "Alice" });
    recorder.check(
      "OP-003:proxy-allowed",
      "With serverconnector.connect.proxy Alice can join, and she lands on hub",
      alice.joined && (await env.serverOf("Alice")) === "hub",
      JSON.stringify(alice),
      ["CB-001"],
    );

    // Denied: no serverconnector.connect.game yet.
    env.bot("Alice").clear();
    env.proxy.command("send Alice game");
    await env.bot("Alice").waitFor(() => env.bot("Alice").messages.length > 0, 5000);
    const denied = env.bot("Alice").messages.map((m) => m.text);
    const stillHub = (await env.serverOf("Alice", 500)) === "hub";
    recorder.check(
      "OP-003:server-denied",
      "Without serverconnector.connect.game Alice is told so and stays on hub",
      stillHub && denied.some((m) => m.includes("don't have the permission to connect to the server game")),
      `on hub=${stillHub} messages=${JSON.stringify(denied)}`,
      ["CB-001"],
    );

    // Control: the same move works once the permission is granted.
    env.proxy.command("lpv group default permission set serverconnector.connect.game true");
    await env.waitUntil(async () => {
      env.proxy.command("send Alice game");
      return (await env.serverOf("Alice", 1500)) === "game";
    }, 15_000, 1000);
    const nowGame = (await env.serverOf("Alice", 500)) === "game";
    recorder.check(
      "OP-003:server-allowed",
      "With serverconnector.connect.game the same `send` moves Alice to game",
      nowGame,
      `on game=${nowGame}`,
      ["CB-001"],
    );

    // Revoke the proxy permission: a new player is refused at login with the reason.
    env.proxy.command("lpv group default permission unset serverconnector.connect.proxy");
    await env.waitUntil(async () => !(await env.tryJoin({ username: "Bob" })).joined, 10_000, 1000);
    const bob = await env.tryJoin({ username: "Carol" });
    recorder.check(
      "OP-003:proxy-denied",
      "Without serverconnector.connect.proxy a player is refused at login and told why",
      !bob.joined && bob.reason.includes("don't have the permission to connect to the proxy"),
      JSON.stringify(bob),
      ["CB-001"],
    );
    const errors = env.proxy.errors();
    recorder.check("OP-003:errors", "No errors in the proxy log", errors.length === 0, errors.join("\n") || "none", ["CB-001"]);
  },
});
