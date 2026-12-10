import { defineProxyScenario } from "@okocraft/paper-e2e";

/**
 * The baseline every proxy plugin gets: it loads without errors, and a player can join through the
 * proxy and ends up on the first backend (hub). Replace it with the planned operations of TESTING.md.
 */
export default defineProxyScenario({
  id: "OP-000",
  title: "ServerConnector loads without errors and a player can join",
  backends: ["hub", "game"],
  // With the default configuration nobody may join: the permission checks are tested in OP-003.
  files: { "plugins/serverconnector/config.yml": "server-permission:\n  enable: false\n" },
  bots: ["Alice"],
  async run(env, recorder) {
    const loaded = env.proxy.lines.filter((line) => line.includes("Loaded plugin") && line.toLowerCase().includes("serverconnector"));
    recorder.check(
      "OP-000:load",
      "ServerConnector is loaded",
      loaded.length === 1,
      `log lines: ${JSON.stringify(loaded)}`,
    );
    const server = await env.serverOf("Alice");
    recorder.check(
      "OP-000:join",
      "Alice joins through the proxy and ends up on the first backend (hub)",
      server === "hub",
      `Alice is on ${String(server)}`,
    );
    const errors = env.proxy.errors();
    recorder.check(
      "OP-000:errors",
      "The proxy log has no errors",
      errors.length === 0,
      errors.length === 0 ? "no ERROR/FATAL lines" : errors.join("\n"),
    );
  },
});
