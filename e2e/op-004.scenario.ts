import { proxyScenario, type ProxyEnv } from "@okocraft/paper-e2e";
import {
  GRANT_PROPAGATION_MS,
  MOVE_WINDOW_MS,
  REPLY_TIMEOUT_MS,
  RETRY_INTERVAL_MS,
  WHERE_TIMEOUT_MS,
} from "./support.ts";

/** Types a command as Alice; returns what she is told. */
async function typeGame(env: ProxyEnv, command = "/game"): Promise<string[]> {
  const alice = env.bot("Alice");
  await env.act(() => alice.chat(command), {
    until: () => alice.messages.length > 0,
    timeoutMs: REPLY_TIMEOUT_MS,
  });
  return alice.received().messages;
}

export default proxyScenario({
  id: "OP-004",
  title:
    "/game connects a player to the server game, only with serverconnector.slashserver.game; /game <player> moves another player, only with serverconnector.slashserver.other-players",
  backends: ["hub", "game"],
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.hub true",
    "lpv group default permission set serverconnector.connect.game true",
  ],
  bots: ["Alice", "Bob"],
  async run(env, t) {
    await t.step("Alice types /game without serverconnector.slashserver.game", async () => {
      await typeGame(env);
      await t.checkAbsent({
        key: "no-permission",
        title: "Without serverconnector.slashserver.game, /game is refused and Alice stays on hub",
        control: "allowed",
        window: { ms: MOVE_WINDOW_MS, reason: "a permitted /game completes within this time" },
        observe: async () => ({
          replies: env.bot("Alice").received().messages,
          aliceOn: await env.serverOf("Alice", WHERE_TIMEOUT_MS),
        }),
        expect: ({ replies, aliceOn }) => ({
          "Alice stays on hub": aliceOn === "hub",
          "Alice is told she may not": replies.some((m) =>
            m.includes("don't have the permission to execute this command"),
          ),
        }),
      });
    });

    await t.step("The console grants the permission; Alice types /game", async () => {
      await env.grant("serverconnector.slashserver.game");
      // The grant takes a moment to reach the proxy: type until she is told she is connecting.
      let replies: string[] = [];
      await env.waitUntil(
        async () => {
          replies = await typeGame(env);
          return replies.some((m) => m.includes("Connecting to the server game"));
        },
        GRANT_PROPAGATION_MS,
        RETRY_INTERVAL_MS,
      );
      const moved = await env.waitForServer("Alice", "game");
      t.check({
        key: "allowed",
        title:
          "With serverconnector.slashserver.game, /game says it is connecting and Alice ends up on game",
        observed: { replies, aliceOnGame: moved },
        expect: {
          "Alice is told she is connecting": replies.some((m) =>
            m.includes("Connecting to the server game"),
          ),
          "Alice ends up on game": moved,
        },
      });
    });

    await t.step("Alice types /game again", async () => {
      const replies = await typeGame(env);
      t.check({
        key: "already",
        title: "/game again says she is already connected to the same server",
        observed: { replies },
        expect: {
          "Alice is told she is already connected": replies.some((m) =>
            m.includes("already connected to the same server"),
          ),
        },
      });
    });
    await t.step(
      "Alice types /game Bob without serverconnector.slashserver.other-players",
      async () => {
        const alice = env.bot("Alice");
        await typeGame(env, "/game Bob");
        await t.checkAbsent({
          key: "other-refused",
          title: "Without the other-players permission, /game Bob is refused and Bob stays on hub",
          control: "other-allowed",
          window: { ms: MOVE_WINDOW_MS, reason: "a permitted move completes within this time" },
          observe: async () => ({
            replies: alice.received().messages,
            bobOn: await env.serverOf("Bob", WHERE_TIMEOUT_MS),
          }),
          expect: ({ replies, bobOn }) => ({
            "Bob stays on hub": bobOn === "hub",
            "Alice is told she may not": replies.some((m) =>
              m.includes("don't have the permission to execute this command"),
            ),
          }),
        });
      },
    );

    await t.step("The console grants other-players; Alice types /game Bob", async () => {
      await env.grant("serverconnector.slashserver.other-players");
      // The grant takes a moment to reach the proxy: type until Alice is told she connects Bob.
      let replies: string[] = [];
      const accepted = await env.waitUntil(
        async () => {
          replies = await typeGame(env, "/game Bob");
          return replies.some((m) => m.includes("Connecting Bob to the server game"));
        },
        GRANT_PROPAGATION_MS,
        RETRY_INTERVAL_MS,
      );
      const moved = accepted && (await env.waitForServer("Bob", "game"));
      t.check({
        key: "other-allowed",
        title: "With the other-players permission, /game Bob moves Bob to game and tells Alice",
        observed: { replies, bobOnGame: moved },
        expect: {
          "Bob ended up on game": moved,
          "Alice is told she connects Bob": accepted,
        },
      });
    });

    await t.step("Alice types /game for a player who is not online", async () => {
      const replies = await typeGame(env, "/game NoSuchGuy");
      t.check({
        key: "other-missing",
        title: "/game for a player who is not online says so",
        observed: { replies },
        expect: {
          "Alice is told the player was not found": replies.some(
            (m) => m.includes("NoSuchGuy") && m.includes("could not be found"),
          ),
        },
      });
    });
  },
});
