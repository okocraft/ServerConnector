import { proxyScenario } from "@okocraft/paper-e2e";

const REPLY_TIMEOUT_MS = 5_000;
/** A move the proxy allows completes within a couple of seconds. */
const MOVE_WINDOW_MS = 2_000;
/** The proxy takes a moment to apply a permission change from LuckPerms. */
const GRANT_PROPAGATION_MS = 15_000;
const REVOKE_PROPAGATION_MS = 10_000;
/** How long to wait for the proxy to report where a player is. */
const WHERE_TIMEOUT_MS = 500;
const WHERE_AFTER_MOVE_TIMEOUT_MS = 1_500;
/** Pause between two attempts while a permission change propagates. */
const RETRY_INTERVAL_MS = 1_000;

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
      const join = await env.tryJoin({ username: "Alice" });
      const on = await env.serverOf("Alice");
      t.check({
        key: "proxy-allowed",
        title: "With serverconnector.connect.proxy Alice can join, and she lands on hub",
        observed: { join, aliceOn: on },
        expect: { "Alice joined": join.joined, "Alice is on hub": on === "hub" },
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
        await t.checkAbsent({
          key: "server-denied",
          title: "Without serverconnector.connect.game Alice is told so and stays on hub",
          control: "server-allowed",
          window: { ms: MOVE_WINDOW_MS, reason: "a permitted move completes within this time" },
          observe: async () => ({
            alice: alice.received(),
            aliceOn: await env.serverOf("Alice", WHERE_TIMEOUT_MS),
          }),
          expect: ({ alice: seen, aliceOn }) => ({
            "Alice stays on hub": aliceOn === "hub",
            "Alice is told she may not connect": seen.messages.some((m) =>
              m.includes("don't have the permission to connect to the server game"),
            ),
          }),
        });
      },
    );

    await t.step(
      "The console grants serverconnector.connect.game and sends Alice again",
      async () => {
        env.grant("serverconnector.connect.game");
        // The grant takes a moment to reach the proxy: send until it works.
        const moved = await env.waitUntil(
          async () => {
            env.proxy.command("send Alice game");
            return (await env.serverOf("Alice", WHERE_AFTER_MOVE_TIMEOUT_MS)) === "game";
          },
          GRANT_PROPAGATION_MS,
          RETRY_INTERVAL_MS,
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
        // The revoke takes a moment too: probe with a new throwaway player each time until logins are
        // refused for the missing permission (a repeated name would be refused as a duplicate login).
        let probes = 0;
        await env.waitUntil(
          async () => {
            probes += 1;
            const probe = await env.tryJoin({ username: `Probe${probes}` });
            return !probe.joined && probe.reason.includes("permission to connect to the proxy");
          },
          REVOKE_PROPAGATION_MS,
          RETRY_INTERVAL_MS,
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
