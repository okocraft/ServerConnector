import { proxyScenario } from "@okocraft/paper-e2e";
import { CONFIG_FILE } from "./support.ts";

// `hub` is the proxy's own first server (`try`), but the player may not use it: only the plugin sends her to `safe`.
const CONFIG = `server-to-send-when-kicked: "safe"
message-sending-setting:
  join: false
  leave: false
  switch: false
  first-join: false
server-permission:
  enable: true
  proxy: "serverconnector.connect.proxy"
  default: "serverconnector.connect.%server_name%"
`;

export default proxyScenario({
  id: "OP-005",
  title: "A player who may not use the default server starts on the fallback server",
  backends: ["hub", "game", "safe"],
  files: { [CONFIG_FILE]: CONFIG },
  setupCommands: [
    "lpv group default permission set serverconnector.connect.proxy true",
    "lpv group default permission set serverconnector.connect.safe true",
  ],
  async run(env, t) {
    const join = await env.tryJoin({ username: "Alice" });
    const on = await env.waitForServer("Alice", "safe");
    t.check({
      key: "initial-fallback",
      title:
        "Alice may use safe but not hub: she lands on safe, not on hub where Velocity would send her",
      observed: { join, aliceOnSafe: on },
      expect: { "Alice joined": join.joined, "Alice is on safe": on },
    });
  },
});
