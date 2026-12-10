import { defineProxyScenario } from "@okocraft/paper-e2e";

/** OP-004: `/<server-name>` connects the player, with its own permission. */
export default defineProxyScenario({
  id: "OP-004",
  title: "/game connects a player to the server game, only with serverconnector.slashserver.game",
  covers: ["CB-003"],
  backends: ["hub", "game"],
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.hub true",
    "lpv group default permission set serverconnector.connect.game true",
  ],
  bots: ["Alice"],
  async run(env, recorder) {
    const alice = env.bot("Alice");

    // Without serverconnector.slashserver.game: refused, and she does not move.
    alice.clear();
    alice.chat("/game");
    await alice.waitFor(() => alice.messages.length > 0, 5000);
    const refused = alice.messages.map((m) => m.text);
    const stayed = (await env.serverOf("Alice", 500)) === "hub";
    recorder.check(
      "OP-004:no-permission",
      "Without serverconnector.slashserver.game, /game is refused and Alice stays on hub",
      stayed && refused.some((m) => m.includes("don't have the permission to execute this command")),
      `on hub=${stayed} messages=${JSON.stringify(refused)}`,
      ["CB-003"],
    );

    // With it (the control for the refusal): she is connected.
    env.proxy.command("lpv group default permission set serverconnector.slashserver.game true");
    let connecting: string[] = [];
    await env.waitUntil(async () => {
      alice.clear();
      alice.chat("/game");
      await alice.waitFor(() => alice.messages.length > 0, 2000);
      connecting = alice.messages.map((m) => m.text);
      return connecting.some((m) => m.includes("Connecting to the server game"));
    }, 15_000, 500);
    const moved = await env.waitUntil(async () => (await env.serverOf("Alice", 500)) === "game", 15_000, 500);
    recorder.check(
      "OP-004:allowed",
      "With serverconnector.slashserver.game, /game says it is connecting and Alice ends up on game",
      moved && connecting.some((m) => m.includes("Connecting to the server game")),
      `on game=${moved} messages=${JSON.stringify(connecting)}`,
      ["CB-003"],
    );

    alice.clear();
    alice.chat("/game");
    await alice.waitFor(() => alice.messages.length > 0, 5000);
    recorder.check(
      "OP-004:already",
      "/game again says she is already connected to the same server",
      alice.messages.some((m) => m.text.includes("already connected to the same server")),
      JSON.stringify(alice.messages.map((m) => m.text)),
      ["CB-003"],
    );
    const errors = env.proxy.errors();
    recorder.check("OP-004:errors", "No errors in the proxy log", errors.length === 0, errors.join("\n") || "none", ["CB-003"]);
  },
});
