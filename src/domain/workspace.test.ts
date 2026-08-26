import { describe, expect, it } from "vitest";

import { createEmptyProject } from "./project";
import {
  addProjectTab,
  closeProjectTab,
  createProjectWorkspace,
  getActiveProjectTab,
  projectWorkspaceSchema,
  selectProjectTab,
  updateProjectTab,
} from "./workspace";

function namedProject(eventName: string) {
  return { ...createEmptyProject(), eventName };
}

describe("project workspace", () => {
  it("adds, selects, updates, and closes independent project tabs", () => {
    const firstWorkspace = createProjectWorkspace(namedProject("Ceremony"));
    const secondWorkspace = addProjectTab(firstWorkspace, namedProject("Reception"));

    expect(secondWorkspace.tabs.map((tab) => tab.id)).toEqual(["project-1", "project-2"]);
    expect(getActiveProjectTab(secondWorkspace).project.eventName).toBe("Reception");

    const updatedWorkspace = updateProjectTab(
      secondWorkspace,
      "project-1",
      namedProject("Welcome dinner"),
    );
    const selectedWorkspace = selectProjectTab(updatedWorkspace, "project-1");
    expect(getActiveProjectTab(selectedWorkspace).project.eventName).toBe("Welcome dinner");
    expect(selectedWorkspace.tabs[1]!.project.eventName).toBe("Reception");

    const closedWorkspace = closeProjectTab(selectedWorkspace, "project-1");
    expect(closedWorkspace.tabs).toHaveLength(1);
    expect(getActiveProjectTab(closedWorkspace).project.eventName).toBe("Reception");
  });

  it("requires unique tabs and an existing active tab", () => {
    const project = createEmptyProject();
    const result = projectWorkspaceSchema.safeParse({
      workspaceVersion: 1,
      activeTabId: "missing",
      tabs: [
        { id: "project-1", project },
        { id: "project-1", project },
      ],
    });

    expect(result.success).toBe(false);
  });
});
