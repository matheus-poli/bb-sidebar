import { useEffect, useMemo, useRef, useState } from "react";
import { useRpc } from "@get-bb/plugin-sdk/app";
import type { bbSidebarRpcContract } from "./contract";
import { useSidebarRead } from "./bb-sdk";
import { createCachedRpcState } from "./lib/cached-rpc-state";
import { STORAGE_KEYS } from "./lib/storage-keys";
import { workspaceScopeCodec } from "./lib/workspace-scope-codec";
import { workspaceProjectFilter } from "./workspace-scope";

const workspaceScopeCache = createCachedRpcState(STORAGE_KEYS.workspaceScope.key, workspaceScopeCodec);

/**
 * Follows the Workspaces plugin's active workspace. `workspaceFilter` tells
 * whether a project belongs to it, or is null when every project shows;
 * `scope` is the saved project filter within it. Selections outside the
 * workspace stay saved for when it changes.
 *
 * The server rereads the workspace on every change in the plugin; a new or
 * renamed project rereads it here, since the plugin places projects by rules
 * over their remote and path.
 */
export function useWorkspaceFilter(projects: readonly { id: string }[], savedScope: readonly string[]) {
  const rpc = useRpc<typeof bbSidebarRpcContract>();
  const [saved] = useState(() => workspaceScopeCache.read(rpc));
  const { data, refresh } = useSidebarRead("getWorkspaceScope");
  useEffect(() => {
    if (data) workspaceScopeCache.write(rpc, data);
  }, [data, rpc]);

  const projectKey = projects.map((project) => project.id).join(",");
  const readKey = useRef(projectKey);
  useEffect(() => {
    if (readKey.current === projectKey) return;
    readKey.current = projectKey;
    void refresh();
  }, [projectKey, refresh]);

  const workspaceScope = data ?? saved;
  const workspaceFilter = useMemo(() => workspaceProjectFilter(workspaceScope), [workspaceScope]);
  const scope = useMemo(
    () => (workspaceFilter ? savedScope.filter(workspaceFilter) : savedScope),
    [savedScope, workspaceFilter],
  );
  return { scope, workspaceFilter };
}
