import { describe, expect, it, vi } from "vitest";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { loadPlugin } from "./test-server";

type CallRpcArgs = Parameters<BbPluginApi["sdk"]["plugins"]["callRpc"]>[0];

const workspacesState = {
  active: "work",
  hidden: [],
  defaultWorkspaceId: "personal",
  workspaces: [{ id: "work", name: "Work", iconSrc: "data:," }],
  projects: [
    { id: "prj_web", name: "web", workspace: "work", isMain: false },
    { id: "prj_blog", name: "blog", workspace: "personal", isMain: false },
  ],
};

function workspacesPlugin(state: unknown = workspacesState) {
  return vi.fn(async ({ pluginId, method, outputSchema }: CallRpcArgs) => {
    if (pluginId !== "workspaces") throw new Error(`Plugin ${pluginId} is not installed`);
    if (method === "workspaces_state") return outputSchema.parse(state);
    if (method === "workspaces_subscribe") return outputSchema.parse({ ok: true });
    throw new Error(`Unexpected RPC ${pluginId}.${method}`);
  });
}

describe("Workspaces plugin", () => {
  it("returns the active workspace with each project's workspace, and subscribes to its changes", async () => {
    const harness = await loadPlugin();
    const callRpc = workspacesPlugin();
    harness.inspection.sdk.stub("plugins.callRpc", callRpc as BbPluginApi["sdk"]["plugins"]["callRpc"]);

    await expect(harness.behavior.callRpc("getWorkspaceScope", {})).resolves.toEqual({
      active: "work",
      defaultWorkspaceId: "personal",
      projectWorkspaces: { prj_web: "work", prj_blog: "personal" },
    });

    const subscriptions = callRpc.mock.calls.filter(([args]) => args.method === "workspaces_subscribe");
    expect(subscriptions.map(([args]) => args.input)).toEqual([{ method: "workspacesChanged" }]);
    expect(subscriptions.map(([args]) => args.pluginId)).toEqual(["workspaces"]);
  });

  it("shows every project when the Workspaces plugin is not installed", async () => {
    const harness = await loadPlugin();
    const callRpc = vi.fn(async ({ pluginId }: CallRpcArgs) => {
      throw new Error(`Plugin ${pluginId} is not installed`);
    });
    harness.inspection.sdk.stub("plugins.callRpc", callRpc as BbPluginApi["sdk"]["plugins"]["callRpc"]);

    await expect(harness.behavior.callRpc("getWorkspaceScope", {})).resolves.toEqual({
      active: null,
      defaultWorkspaceId: null,
      projectWorkspaces: {},
    });
    expect(callRpc.mock.calls.map(([args]) => args.method)).toEqual(["workspaces_state"]);
  });

  it("rereads the workspace in every client when the Workspaces plugin reports a change", async () => {
    const harness = await loadPlugin();

    await expect(harness.behavior.callRpc("workspacesChanged", { active: null, hidden: ["work"] })).resolves.toEqual({
      ok: true,
    });
    expect(harness.inspection.experimental_rpcInvalidations).toContainEqual(["workspaces"]);
  });
});
