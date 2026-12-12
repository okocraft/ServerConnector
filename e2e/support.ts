export const CONFIG_FILE = "plugins/serverconnector/config.yml";

export const REPLY_TIMEOUT_MS = 5_000;

/** A move the proxy allows completes within a couple of seconds. */
export const MOVE_WINDOW_MS = 2_000;

/** The proxy takes a moment to apply a permission change from LuckPerms. */
export const GRANT_PROPAGATION_MS = 15_000;

/** How long to wait for the proxy to report where a player is. */
export const WHERE_TIMEOUT_MS = 500;

/** Pause between two attempts while a permission change propagates. */
export const RETRY_INTERVAL_MS = 1_000;
