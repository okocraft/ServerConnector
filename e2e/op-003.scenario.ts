import { proxyScenario } from "@okocraft/paper-e2e";
import { grant } from "./support.ts";

const REPLY_TIMEOUT_MS = 5_000;

/** The default configuration: permissions are checked for the proxy and for every server. */
export default proxyScenario({
  id: "OP-003",
  title: "Connecting to the proxy and to a server needs the matching permission",
  backends: ["hub", "game"],
  // The proxy permission and the hub permission are granted by setup; the game permission as we go.
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.hub true",
  ],
  async run(env, t) {
    await t.step("Alice joins with serverconnector.connect.proxy", async () => {
      const alice = await env.tryJoin({ username: "Alice" });
      const on = await env.serverOf("Alice");
      t.check({
        key: "proxy-allowed",
        title: "With serverconnector.connect.proxy Alice can join, and she lands on hub",
        observed: { join: alice, aliceOn: on },
        expect: { "Alice joined": alice.joined, "Alice is on hub": on === "hub" },
      });
    });

    const alice = env.bot("Alice");
    await t.step(
      "The console sends Alice to game without serverconnector.connect.game",
      async () => {
        await env.act(() => env.proxy.command("send Alice game"), {
          until: () => alice.messages.length > 0,
          timeoutMs: REPLY_TIMEOUT_MS,
        });
        const seen = alice.received();
        const on = await env.serverOf("Alice", 500);
        t.check({
          key: "server-denied",
          title: "Without serverconnector.connect.game Alice is told so and stays on hub",
          observed: { alice: seen, aliceOn: on },
          expect: {
            "Alice stays on hub": on === "hub",
            "Alice is told she may not connect": seen.messages.some((m) =>
              m.includes("don't have the permission to connect to the server game"),
            ),
          },
        });
      },
    );

    await t.step(
      "The console grants serverconnector.connect.game and sends Alice again",
      async () => {
        grant(env, "serverconnector.connect.game");
        // The grant takes a moment to reach the proxy: send until it works.
        const moved = await env.waitUntil(
          async () => {
            env.proxy.command("send Alice game");
            return (await env.serverOf("Alice", 1500)) === "game";
          },
          15_000,
          1000,
        );
        t.check({
          key: "server-allowed",
          title: "With serverconnector.connect.game the same `send` moves Alice to game",
          observed: { aliceOnGame: moved },
          expect: { "Alice moved to game": moved },
        });
      },
    );

    await t.step(
      "The console revokes serverconnector.connect.proxy; Carol tries to join",
      async () => {
        env.proxy.command("lpv group default permission unset serverconnector.connect.proxy");
        // The revoke takes a moment too: probe with a throwaway player until logins are refused.
        await env.waitUntil(
          async () => !(await env.tryJoin({ username: "Bob" })).joined,
          10_000,
          1000,
        );
        const carol = await env.tryJoin({ username: "Carol" });
        t.check({
          key: "proxy-denied",
          title: "Without serverconnector.connect.proxy a player is refused at login and told why",
          observed: { join: carol },
          expect: {
            "Carol is refused": !carol.joined,
            "the reason names the permission":
              !carol.joined &&
              carol.reason.includes("don't have the permission to connect to the proxy"),
          },
        });
      },
    );
  },
});
