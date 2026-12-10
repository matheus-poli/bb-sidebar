// @vitest-environment jsdom
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderSlot } from "./test-slot";
import { inbox, thread, listProps, loadInboxApp } from "./test-inbox";
import type { WorkspaceScope } from "./workspace-scope";

await loadInboxApp();

const projects = ["Alpha", "Beta", "Gamma"].map((name) => ({
  id: name,
  name,
  isPersonal: false,
  href: "",
  settingsHref: "",
}));

const inWork = (active: string | null): WorkspaceScope => ({
  active,
  defaultWorkspaceId: "personal",
  projectWorkspaces: { Alpha: "work", Beta: "work", Gamma: "personal" },
});

function renderWorkspaces(read: () => WorkspaceScope) {
  return renderSlot(inbox, listProps, {
    sidebarThreads: {
      status: "ready",
      projects,
      threads: projects.map(({ id }) => thread({ id, projectId: id, title: `${id} thread` })),
    },
    rpc: { listLifecycle: () => ({ rows: [] }), getWorkspaceScope: read },
  });
}

function pickerProjects() {
  fireEvent.keyDown(screen.getByRole("button", { name: /^Project scope:/ }), { key: "Enter" });
  const picker = screen.getByRole("grid", { name: "Projects" });
  return within(picker)
    .getAllByRole("row")
    .map((row) => row.textContent);
}

it("lists only the active workspace's threads and projects, and every one again when it is cleared", async () => {
  let scope = inWork("work");
  const slot = renderWorkspaces(() => scope);

  await waitFor(() => expect(screen.queryByText("Gamma thread")).toBeNull());
  expect(screen.getByText("Alpha thread")).toBeDefined();
  expect(screen.getByText("Beta thread")).toBeDefined();
  expect(pickerProjects()).toEqual(["All projects", "Alpha", "Beta"]);
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Filter projects" }), { key: "Escape" });

  scope = inWork(null);
  await slot.behavior.experimental_invalidateRpc(["workspaces"]);
  await waitFor(() => expect(screen.getByText("Gamma thread")).toBeDefined());
  expect(pickerProjects()).toEqual(["All projects", "Alpha", "Beta", "Gamma"]);
});

it("keeps a project filter from another workspace saved, and applies it when that workspace returns", async () => {
  let scope = inWork(null);
  const slot = renderWorkspaces(() => scope);
  await waitFor(() => expect(slot.inspection.rpcCalls.some((call) => call.method === "getWorkspaceScope")).toBe(true));
  pickerProjects();
  fireEvent.click(within(screen.getByRole("grid", { name: "Projects" })).getByRole("row", { name: "Gamma" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByText("Alpha thread")).toBeNull();

  scope = inWork("work");
  await slot.behavior.experimental_invalidateRpc(["workspaces"]);
  await waitFor(() => expect(screen.getByText("Alpha thread")).toBeDefined());
  expect(screen.getByText("Beta thread")).toBeDefined();
  expect(screen.queryByText("Gamma thread")).toBeNull();
  expect(screen.getByRole("button", { name: "Project scope: All projects" })).toBeDefined();

  scope = inWork("personal");
  await slot.behavior.experimental_invalidateRpc(["workspaces"]);
  await waitFor(() => expect(screen.getByText("Gamma thread")).toBeDefined());
  expect(screen.queryByText("Alpha thread")).toBeNull();
  expect(screen.getByRole("button", { name: "Project scope: Gamma" })).toBeDefined();
});
