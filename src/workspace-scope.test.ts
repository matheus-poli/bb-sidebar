import { expect, it } from "vitest";
import { NO_WORKSPACE_SCOPE, workspaceProjectFilter } from "./workspace-scope";

it("keeps the active workspace's projects and sends unlisted ones to the default workspace", () => {
  const inWork = workspaceProjectFilter({
    active: "work",
    defaultWorkspaceId: "work",
    projectWorkspaces: { prj_web: "work", prj_blog: "personal" },
  });
  expect(inWork?.("prj_web")).toBe(true);
  expect(inWork?.("prj_blog")).toBe(false);
  expect(inWork?.("prj_new")).toBe(true);

  const inPersonal = workspaceProjectFilter({
    active: "personal",
    defaultWorkspaceId: "work",
    projectWorkspaces: { prj_web: "work", prj_blog: "personal" },
  });
  expect(inPersonal?.("prj_new")).toBe(false);
});

it("filters nothing without an active workspace", () => {
  expect(workspaceProjectFilter(null)).toBeNull();
  expect(workspaceProjectFilter(NO_WORKSPACE_SCOPE)).toBeNull();
  expect(
    workspaceProjectFilter({ active: null, defaultWorkspaceId: "work", projectWorkspaces: { prj_web: "work" } }),
  ).toBeNull();
});
