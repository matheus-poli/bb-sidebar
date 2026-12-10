import { z } from "zod";
import type { ServerContext, ServerHandlers } from "./server-context";
import { WORKSPACES_TAG } from "./rpc-tags";
import { NO_WORKSPACE_SCOPE, WORKSPACES_PLUGIN_ID, type WorkspaceScope } from "./workspace-scope";

const WORKSPACES_LOOKUP_TIMEOUT_MS = 5_000;

// The fields the sidebar reads from the Workspaces plugin's `workspaces_state`;
// `bb plugin rpc inspect workspaces workspaces_state` prints the full schema.
const workspacesStateSchema = z.object({
  active: z.string().nullable(),
  defaultWorkspaceId: z.string(),
  projects: z.array(z.object({ id: z.string(), workspace: z.string() })),
});

/**
 * Follows the Workspaces plugin's active workspace. Every successful read
 * (re)subscribes `workspacesChanged` to its changes, so the plugin can be
 * installed, or reinstalled with a fresh subscriber list, at any time. Reads
 * only happen on a change or a reconnect, and the subscription is idempotent.
 */
export function createServerWorkspaces(ctx: ServerContext) {
  async function subscribe() {
    try {
      await ctx.bb.sdk.plugins.callRpc({
        pluginId: WORKSPACES_PLUGIN_ID,
        method: "workspaces_subscribe",
        input: { method: "workspacesChanged" },
        outputSchema: z.unknown(),
        signal: AbortSignal.timeout(WORKSPACES_LOOKUP_TIMEOUT_MS),
      });
    } catch (error) {
      ctx.bb.log.warn(
        `Could not follow the Workspaces plugin; the sidebar rereads it when bb reconnects: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  const handlers = {
    async getWorkspaceScope(): Promise<WorkspaceScope> {
      let state: z.infer<typeof workspacesStateSchema>;
      try {
        state = await ctx.bb.sdk.plugins.callRpc({
          pluginId: WORKSPACES_PLUGIN_ID,
          method: "workspaces_state",
          input: null,
          outputSchema: workspacesStateSchema,
          signal: AbortSignal.timeout(WORKSPACES_LOOKUP_TIMEOUT_MS),
        });
      } catch {
        // Not installed, disabled, or still loading: show every project.
        return NO_WORKSPACE_SCOPE;
      }
      void subscribe();
      return {
        active: state.active,
        defaultWorkspaceId: state.defaultWorkspaceId,
        projectWorkspaces: Object.fromEntries(state.projects.map((project) => [project.id, project.workspace])),
      };
    },
    // The Workspaces plugin calls this on every change of the active or hidden
    // workspaces and of its configuration.
    async workspacesChanged() {
      ctx.bb.rpc.experimental_invalidate([WORKSPACES_TAG]);
      return { ok: true as const };
    },
  } satisfies Pick<ServerHandlers, "getWorkspaceScope" | "workspacesChanged">;

  return { handlers };
}
