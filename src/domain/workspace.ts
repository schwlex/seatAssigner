import { z } from "zod";

import { createEmptyProject, seatingProjectSchema, type SeatingProjectV1 } from "./project";

export type ProjectTab = {
  id: string;
  project: SeatingProjectV1;
};

export type ProjectWorkspaceV1 = {
  workspaceVersion: 1;
  activeTabId: string;
  tabs: ProjectTab[];
};

export const projectWorkspaceSchema = z
  .object({
    workspaceVersion: z.literal(1),
    activeTabId: z.string().min(1),
    tabs: z
      .array(
        z
          .object({
            id: z.string().min(1),
            project: seatingProjectSchema,
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine((workspace, context) => {
    const tabIds = new Set<string>();
    workspace.tabs.forEach((tab, index) => {
      if (tabIds.has(tab.id)) {
        context.addIssue({
          code: "custom",
          path: ["tabs", index, "id"],
          message: "Project tab IDs must be unique.",
        });
      }
      tabIds.add(tab.id);
    });

    if (!tabIds.has(workspace.activeTabId)) {
      context.addIssue({
        code: "custom",
        path: ["activeTabId"],
        message: "The active project tab must exist.",
      });
    }
  });

function createTabId(tabs: readonly ProjectTab[]): string {
  const existingIds = new Set(tabs.map((tab) => tab.id));
  let index = 1;
  while (existingIds.has(`project-${index}`)) index += 1;
  return `project-${index}`;
}

export function createProjectWorkspace(
  project: SeatingProjectV1 = createEmptyProject(),
): ProjectWorkspaceV1 {
  return {
    workspaceVersion: 1,
    activeTabId: "project-1",
    tabs: [{ id: "project-1", project }],
  };
}

export function getActiveProjectTab(workspace: ProjectWorkspaceV1): ProjectTab {
  return workspace.tabs.find((tab) => tab.id === workspace.activeTabId) ?? workspace.tabs[0]!;
}

export function addProjectTab(
  workspace: ProjectWorkspaceV1,
  project: SeatingProjectV1,
): ProjectWorkspaceV1 {
  const id = createTabId(workspace.tabs);
  return {
    ...workspace,
    activeTabId: id,
    tabs: [...workspace.tabs, { id, project }],
  };
}

export function updateProjectTab(
  workspace: ProjectWorkspaceV1,
  tabId: string,
  project: SeatingProjectV1,
): ProjectWorkspaceV1 {
  if (!workspace.tabs.some((tab) => tab.id === tabId)) return workspace;
  return {
    ...workspace,
    tabs: workspace.tabs.map((tab) => (tab.id === tabId ? { ...tab, project } : tab)),
  };
}

export function selectProjectTab(
  workspace: ProjectWorkspaceV1,
  tabId: string,
): ProjectWorkspaceV1 {
  if (workspace.activeTabId === tabId || !workspace.tabs.some((tab) => tab.id === tabId)) {
    return workspace;
  }
  return { ...workspace, activeTabId: tabId };
}

export function closeProjectTab(
  workspace: ProjectWorkspaceV1,
  tabId: string,
): ProjectWorkspaceV1 {
  if (workspace.tabs.length === 1) return workspace;
  const closedIndex = workspace.tabs.findIndex((tab) => tab.id === tabId);
  if (closedIndex === -1) return workspace;

  const tabs = workspace.tabs.filter((tab) => tab.id !== tabId);
  const activeTabId = workspace.activeTabId === tabId
    ? tabs[Math.min(closedIndex, tabs.length - 1)]!.id
    : workspace.activeTabId;

  return { ...workspace, activeTabId, tabs };
}
