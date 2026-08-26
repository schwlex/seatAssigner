import { del, get, set } from "idb-keyval";

import { seatingProjectSchema } from "./project";
import {
  createProjectWorkspace,
  projectWorkspaceSchema,
  type ProjectWorkspaceV1,
} from "./workspace";

const LEGACY_ACTIVE_PROJECT_KEY = "seating-chart-active-project-v1";
const PROJECT_WORKSPACE_KEY = "seating-chart-project-workspace-v1";

export async function loadProjectWorkspace(): Promise<ProjectWorkspaceV1 | null> {
  const storedWorkspace = await get<unknown>(PROJECT_WORKSPACE_KEY);
  if (storedWorkspace !== undefined) {
    const result = projectWorkspaceSchema.safeParse(storedWorkspace);
    return result.success ? result.data : null;
  }

  const legacyProject = await get<unknown>(LEGACY_ACTIVE_PROJECT_KEY);
  if (legacyProject === undefined) return null;
  const result = seatingProjectSchema.safeParse(legacyProject);
  return result.success ? createProjectWorkspace(result.data) : null;
}

export async function saveProjectWorkspace(workspace: ProjectWorkspaceV1): Promise<void> {
  await set(PROJECT_WORKSPACE_KEY, workspace);
}

export async function clearProjectWorkspace(): Promise<void> {
  await Promise.all([
    del(PROJECT_WORKSPACE_KEY),
    del(LEGACY_ACTIVE_PROJECT_KEY),
  ]);
}
