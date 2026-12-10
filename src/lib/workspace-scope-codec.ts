import type { WorkspaceScope } from "../workspace-scope";
import type { StorageCodec } from "./storage-codec";

function decodeWorkspaceScope(input: unknown): WorkspaceScope | null {
  if (typeof input !== "object" || input === null) return null;
  const { active, defaultWorkspaceId, projectWorkspaces } = input as Record<string, unknown>;
  const nullableString = (value: unknown) => value === null || typeof value === "string";
  if (!nullableString(active) || !nullableString(defaultWorkspaceId)) return null;
  if (typeof projectWorkspaces !== "object" || projectWorkspaces === null || Array.isArray(projectWorkspaces)) {
    return null;
  }
  const entries = Object.entries(projectWorkspaces);
  if (!entries.every(([, workspace]) => typeof workspace === "string")) return null;
  return {
    active: active as string | null,
    defaultWorkspaceId: defaultWorkspaceId as string | null,
    projectWorkspaces: Object.fromEntries(entries) as Record<string, string>,
  };
}

export const workspaceScopeCodec: StorageCodec<WorkspaceScope> = {
  decode: (stored) => decodeWorkspaceScope(JSON.parse(stored ?? "null")),
  encode: JSON.stringify,
};
