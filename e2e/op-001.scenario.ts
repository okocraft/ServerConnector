import { proxyScenario } from "@okocraft/paper-e2e";
import { CONFIG_FILE } from "./support.ts";

/** Permission checks off: the notifications are what is tested. */
const CONFIG = `server-to-send-when-kicked: "hub"
message-sending-setting:
  join: true
  leave: true
  switch: true
  first-join: false
server-permission:
  enable: false
`;

const TELL_TIMEOUT_MS = 10_000;

export default proxyScenario({
  id: "OP-001",
  title: "Join, server switch and leave are announced to the players on the proxy",
  backends: ["hub", "game"],
  bots: ["Alice", "Bob"],
  files: { [CONFIG_FILE]: CONFIG },
  async run(env, t) {
    const [alice, bob] = [env.bot("Alice"), env.bot("Bob")];
    const toldAlice = (text: string): boolean => alice.messages.some((m) => m.text.includes(text));

    // Alice joined first, so she saw Bob's join; Bob only saw his own.
    t.check({
      key: "join",
      title: "Alice, who was already on, is told that Bob joined the proxy",
      observed: { alice: alice.received() },
      expect: { "Alice is told Bob joined": toldAlice("Bob joined the proxy.") },
    });

    await t.step("The console moves Bob to game", async () => {
      await env.act(() => env.proxy.command("send Bob game"), {
        until: () => toldAlice("moved to the server"),
        timeoutMs: TELL_TIMEOUT_MS,
      });
      t.check({
        key: "switch",
        title: "Alice is told that Bob has been moved to the server game",
        observed: { alice: alice.received() },
        expect: {
          "Alice is told Bob moved to game": toldAlice("Bob has been moved to the server game."),
        },
      });
    });

    await t.step("Bob leaves", async () => {
      await env.act(() => bob.quit(), {
        until: () => toldAlice("left the proxy"),
        timeoutMs: TELL_TIMEOUT_MS,
      });
      t.check({
        key: "leave",
        title: "Alice is told that Bob left the proxy",
        observed: { alice: alice.received() },
        expect: { "Alice is told Bob left": toldAlice("Bob left the proxy.") },
      });
    });
  },
});
