import { proxyScenario } from "@okocraft/paper-e2e";
import { CONFIG_FILE } from "./support.ts";

export default proxyScenario({
  id: "OP-000",
  title: "ServerConnector loads and a player can join",
  backends: ["hub", "game"],
  // With the default configuration nobody may join: the permission checks are tested in OP-003.
  files: { [CONFIG_FILE]: "server-permission:\n  enable: false\n" },
  bots: ["Alice"],
  async run(env, t) {
    const loaded = env.proxy.lines.filter(
      (line) => line.includes("Loaded plugin") && line.toLowerCase().includes("serverconnector"),
    );
    const server = await env.serverOf("Alice");
    t.check({
      key: "joined",
      title: "ServerConnector is loaded, and Alice joins through the proxy",
      observed: { loadLines: loaded, aliceOn: server },
      expect: {
        "the plugin was loaded once": loaded.length === 1,
        "Alice is on the first backend": server === "hub",
      },
    });
  },
});
