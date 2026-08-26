import { set } from "idb-keyval";
import { afterEach, describe, expect, it } from "vitest";

import { createEmptyProject } from "./project";
import {
  clearProjectWorkspace,
  loadProjectWorkspace,
  saveProjectWorkspace,
} from "./persistence";
import { addProjectTab, createProjectWorkspace } from "./workspace";

describe("project workspace persistence", () => {
  afterEach(async () => {
    await clearProjectWorkspace();
  });

  it("round-trips every open tab and the active tab", async () => {
    const firstProject = { ...createEmptyProject(), eventName: "Ceremony" };
    const secondProject = { ...createEmptyProject(), eventName: "Reception" };
    const workspace = addProjectTab(createProjectWorkspace(firstProject), secondProject);

    await saveProjectWorkspace(workspace);

    await expect(loadProjectWorkspace()).resolves.toEqual(workspace);
  });

  it("migrates the previous single-project save", async () => {
    const project = { ...createEmptyProject(), eventName: "Legacy dinner" };
    await set("seating-chart-active-project-v1", project);

    const workspace = await loadProjectWorkspace();

    expect(workspace?.tabs).toEqual([{ id: "project-1", project }]);
    expect(workspace?.activeTabId).toBe("project-1");
  });
});
