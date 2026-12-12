import { proxyScenario, type ProxyEnv } from "@okocraft/paper-e2e";

const REPLY_TIMEOUT_MS = 5_000;
/** A /game the proxy allows completes within a couple of seconds. */
const MOVE_WINDOW_MS = 2_000;
/** The proxy takes a moment to apply a permission change from LuckPerms. */
const GRANT_PROPAGATION_MS = 15_000;

/** Types `/game` as Alice; returns what she is told. */
async function typeGame(env: ProxyEnv): Promise<string[]> {
  const alice = env.bot("Alice");
  await env.act(() => alice.chat("/game"), {
    until: () => alice.messages.length > 0,
    timeoutMs: REPLY_TIMEOUT_MS,
  });
  return alice.received().messages;
}

export default proxyScenario({
  id: "OP-004",
  title: "/game connects a player to the server game, only with serverconnector.slashserver.game",
  backends: ["hub", "game"],
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.hub true",
    "lpv group default permission set serverconnector.connect.game true",
  ],
  bots: ["Alice"],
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
          aliceOn: await env.serverOf("Alice", 500),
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
      env.grant("serverconnector.slashserver.game");
      // The grant takes a moment to reach the proxy: type until she is told she is connecting.
      let replies: string[] = [];
      await env.waitUntil(
        async () => {
          replies = await typeGame(env);
          return replies.some((m) => m.includes("Connecting to the server game"));
        },
        GRANT_PROPAGATION_MS,
        500,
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
  },
});
