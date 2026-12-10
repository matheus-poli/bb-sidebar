// The Workspaces plugin (bb-plugin-workspaces) groups projects into
// workspaces and puts one avatar per workspace on bb's rail. While one is
// active, the sidebar lists only the threads of that workspace's projects.
// Without the plugin, or with no workspace active, nothing is filtered.

export const WORKSPACES_PLUGIN_ID = "workspaces";

/** What the sidebar needs from the Workspaces plugin's `workspaces_state`. */
export interface WorkspaceScope {
  /** The active workspace; null shows every project. */
  active: string | null;
  /** Where projects the plugin does not list go, as the plugin itself does. */
  defaultWorkspaceId: string | null;
  /** Project id to workspace id. */
  projectWorkspaces: Readonly<Record<string, string>>;
}

export const NO_WORKSPACE_SCOPE: WorkspaceScope = { active: null, defaultWorkspaceId: null, projectWorkspaces: {} };

/**
 * Tells whether a project belongs to the active workspace, or returns null
 * when no workspace is active and every project shows.
 */
export function workspaceProjectFilter(scope: WorkspaceScope | null): ((projectId: string) => boolean) | null {
  if (scope?.active == null) return null;
  const { active, defaultWorkspaceId, projectWorkspaces } = scope;
  return (projectId) => (projectWorkspaces[projectId] ?? defaultWorkspaceId) === active;
}
