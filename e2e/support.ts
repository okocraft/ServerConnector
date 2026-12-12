import type { ProxyEnv } from "@okocraft/paper-e2e";

export const CONFIG_FILE = "plugins/serverconnector/config.yml";

/** How long the proxy gets to move a player. */
const MOVE_TIMEOUT_MS = 15_000;

/** Waits until the player is on the backend; returns whether they got there in time. */
export async function movedTo(env: ProxyEnv, player: string, backend: string): Promise<boolean> {
  return await env.waitUntil(
    async () => (await env.serverOf(player, 500)) === backend,
    MOVE_TIMEOUT_MS,
    500,
  );
}

/** Grants a permission to every player (LuckPerms' default group). */
export function grant(env: ProxyEnv, permission: string): void {
  env.proxy.command(`lpv group default permission set ${permission} true`);
}
