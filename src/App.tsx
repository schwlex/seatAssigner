import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  DragOverlay,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

import { createAssignmentsCsv, parseGuestCsv } from "./domain/csv";
import {
  loadProjectWorkspace,
  saveProjectWorkspace,
} from "./domain/persistence";
import {
  addGuest,
  addTable,
  assignGuestToSeat,
  assignGuestToTable,
  createEmptyProject,
  createLayout,
  deleteTable,
  moveTable,
  parseProject,
  removeGuest,
  renameGuest,
  replaceGuests,
  setGuestArrived,
  updateTable,
  type BackgroundImage,
  type Guest,
  type ProjectResult,
  type SeatingProjectV1,
  type SeatingTable,
  type TableShape,
} from "./domain/project";
import { buildGuestListShareUrl, csvFromUrlParam } from "./domain/shareUrl";
import {
  addProjectTab,
  closeProjectTab,
  createProjectWorkspace,
  getActiveProjectTab,
  selectProjectTab,
  updateProjectTab,
  type ProjectWorkspaceV1,
} from "./domain/workspace";
import { ChecklistView, PrintChecklist, type ChecklistSort } from "./ui/ChecklistView";
import { GuestSidebar } from "./ui/GuestSidebar";
import { Header } from "./ui/Header";
import { PrintView } from "./ui/PrintView";
import { fitPrintLayoutForPrint } from "./ui/printFit";
import { ProjectTabs } from "./ui/ProjectTabs";
import { SeatingCanvas } from "./ui/SeatingCanvas";
import { SetupPanel } from "./ui/SetupPanel";
import { TableInspector } from "./ui/TableInspector";

type Status = { kind: "info" | "error"; message: string };
type EditorState = { workspace: ProjectWorkspaceV1; status: Status | null };
const MIN_CANVAS_ZOOM = 25;
const MAX_CANVAS_ZOOM = 200;
const CANVAS_ZOOM_STEP = 25;
const MIN_TABLE_SCALE = 50;
const MAX_TABLE_SCALE = 150;
const TABLE_SCALE_STEP = 25;
const TABLE_SHAPES: readonly TableShape[] = ["round", "rectangle"];

type EditorAction =
  | { type: "set-workspace"; workspace: ProjectWorkspaceV1; status?: Status | null }
  | { type: "set-project"; tabId: string; project: SeatingProjectV1; status?: Status | null }
  | { type: "add-project"; project: SeatingProjectV1; status: Status }
  | { type: "select-project"; tabId: string }
  | { type: "close-project"; tabId: string; status: Status }
  | { type: "set-status"; status: Status | null };

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  if (action.type === "set-status") return { ...state, status: action.status };
  if (action.type === "set-workspace") {
    return {
      workspace: action.workspace,
      status: action.status === undefined ? state.status : action.status,
    };
  }
  if (action.type === "set-project") {
    return {
      workspace: updateProjectTab(state.workspace, action.tabId, action.project),
      status: action.status === undefined ? state.status : action.status,
    };
  }
  if (action.type === "add-project") {
    return {
      workspace: addProjectTab(state.workspace, action.project),
      status: action.status,
    };
  }
  if (action.type === "select-project") {
    return {
      workspace: selectProjectTab(state.workspace, action.tabId),
      status: null,
    };
  }
  return {
    workspace: closeProjectTab(state.workspace, action.tabId),
    status: action.status,
  };
}

function hasProjectContent(project: SeatingProjectV1): boolean {
  return project.guests.length > 0 || project.tables.length > 0 || Boolean(project.backgroundImage);
}

function readImage(file: File): Promise<BackgroundImage> {
  const supportedTypes = ["image/png", "image/jpeg", "image/webp"] as const;
  if (!supportedTypes.some((mimeType) => mimeType === file.type)) {
    return Promise.reject(new Error("Choose a PNG, JPEG, or WebP image."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("The image could not be read."));
        return;
      }
      const dataUrl = reader.result;
      const image = new Image();
      image.onerror = () => reject(new Error("The selected file is not a valid image."));
      image.onload = () => {
        resolve({
          name: file.name,
          mimeType: file.type as BackgroundImage["mimeType"],
          dataUrl,
          width: image.naturalWidth,
          height: image.naturalHeight,
        });
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The selected file could not be read."));
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("The selected file could not be read."));
    };
    reader.readAsText(file);
  });
}

function projectFileStem(project: SeatingProjectV1): string {
  return project.eventName
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "seating-chart";
}

function downloadFile(contents: BlobPart[], mimeType: string, fileName: string): void {
  const blob = new Blob(contents, { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function copyTextToClipboard(text: string): Promise<void> {
  const clipboard = window.navigator.clipboard;
  if (clipboard?.writeText) return clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (copied) resolve();
    else reject(new Error("Copy failed."));
  });
}

function downloadProject(project: SeatingProjectV1): void {
  downloadFile(
    [JSON.stringify(project, null, 2)],
    "application/json",
    `${projectFileStem(project)}.seating.json`,
  );
}

function downloadAssignmentsCsv(project: SeatingProjectV1): void {
  downloadFile(
    ["\uFEFF", createAssignmentsCsv(project)],
    "text/csv;charset=utf-8",
    `${projectFileStem(project)}-seating-chart.csv`,
  );
}

export default function App() {
  const [{ workspace, status }, dispatch] = useReducer(editorReducer, {
    workspace: createProjectWorkspace(),
    status: null,
  });
  const activeTab = getActiveProjectTab(workspace);
  const project = activeTab.project;
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState("Loading…");
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [activeGuestName, setActiveGuestName] = useState<string | null>(null);
  const [tableCount, setTableCount] = useState(6);
  const [tableShapes, setTableShapes] = useState<TableShape[]>(["round"]);
  const [canvasZoom, setCanvasZoom] = useState(100);
  const [checklistSort, setChecklistSort] = useState<ChecklistSort>("name");
  const [printKind, setPrintKind] = useState<"chart" | "checklist">("chart");
  const canvasRef = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const resetProjectControls = useCallback((nextProject: SeatingProjectV1) => {
    setSelectedTableId(null);
    setActiveGuestName(null);
    setTableCount(Math.max(1, nextProject.tables.length || 6));
    setTableShapes([nextProject.tableDefaults.shape]);
    setCanvasZoom(100);
  }, []);

  useEffect(() => {
    let active = true;
    const importGuestsFromUrl = (savedWorkspace: ProjectWorkspaceV1 | null) => {
      const params = new URLSearchParams(window.location.search);
      const encoded = params.get("csv");
      if (encoded === null) return;

      const url = new URL(window.location.href);
      url.searchParams.delete("csv");
      try {
        window.history.replaceState(null, "", `${url.pathname}${url.search}`);
      } catch {
        // history is unavailable (e.g. file://) — proceed without cleaning the URL.
      }

      const csv = csvFromUrlParam(encoded);
      const result = csv ? parseGuestCsv(csv) : null;
      if (!result?.ok) {
        dispatch({
          type: "set-status",
          status: { kind: "error", message: "That guest list link is not valid." },
        });
        return;
      }

      const workspaceForImport = savedWorkspace ?? createProjectWorkspace();
      const activeTab = getActiveProjectTab(workspaceForImport);
      const replaceInPlace = !hasProjectContent(activeTab.project)
        && workspaceForImport.tabs.length === 1;
      const nextProject = replaceGuests(
        replaceInPlace ? activeTab.project : createEmptyProject(),
        result.names,
      );
      if (replaceInPlace) {
        dispatch({
          type: "set-project",
          tabId: activeTab.id,
          project: nextProject,
          status: {
            kind: "info",
            message: `${result.names.length} guests loaded from the link.`,
          },
        });
      } else {
        resetProjectControls(nextProject);
        dispatch({
          type: "add-project",
          project: nextProject,
          status: {
            kind: "info",
            message: `${result.names.length} guests loaded from the link in a new tab.`,
          },
        });
      }
    };

    loadProjectWorkspace()
      .then((savedWorkspace) => {
        if (!active) return;
        if (savedWorkspace) {
          dispatch({ type: "set-workspace", workspace: savedWorkspace });
          resetProjectControls(getActiveProjectTab(savedWorkspace).project);
        }
        setHydrated(true);
        setSaveState("Saved locally");
        importGuestsFromUrl(savedWorkspace);
      })
      .catch(() => {
        if (!active) return;
        setHydrated(true);
        setSaveState("Local save unavailable");
        importGuestsFromUrl(null);
      });
    return () => {
      active = false;
    };
  }, [resetProjectControls]);

  useEffect(() => {
    if (!hydrated) return;
    setSaveState("Saving…");
    const timeout = window.setTimeout(() => {
      saveProjectWorkspace(workspace)
        .then(() => setSaveState("Saved locally"))
        .catch(() => setSaveState("Local save unavailable"));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [hydrated, workspace]);

  useEffect(() => {
    if (selectedTableId && !project.tables.some((table) => table.id === selectedTableId)) {
      setSelectedTableId(null);
    }
  }, [project.tables, selectedTableId]);

  const setStatus = useCallback((message: string, kind: Status["kind"] = "info") => {
    dispatch({ type: "set-status", status: { kind, message } });
  }, []);

  const commitProject = useCallback((nextProject: SeatingProjectV1, message?: string, tabId = activeTab.id) => {
    dispatch({
      type: "set-project",
      tabId,
      project: nextProject,
      status: message ? { kind: "info", message } : undefined,
    });
  }, [activeTab.id]);

  const commitResult = useCallback((result: ProjectResult): boolean => {
    if (!result.ok) {
      setStatus(result.error, "error");
      return false;
    }
    commitProject(result.project, result.message);
    return true;
  }, [commitProject, setStatus]);

  const collisionDetection = useCallback<CollisionDetection>((arguments_) => {
    const pointerCollisions = pointerWithin(arguments_);
    const collisions = pointerCollisions.length > 0 ? pointerCollisions : rectIntersection(arguments_);
    const activeKind = arguments_.active.data.current?.kind;
    if (activeKind !== "guest") return collisions;

    const collisionKind = (collisionId: string | number) =>
      arguments_.droppableContainers.find((container) => container.id === collisionId)?.data.current?.kind;

    const seatCollision = collisions.find((collision) =>
      collisionKind(collision.id) === "seat",
    );
    if (seatCollision) return [seatCollision];
    return collisions.filter((collision) =>
      collisionKind(collision.id) === "table-drop",
    );
  }, []);

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveGuestName(null);
    const activeData = event.active.data.current;
    if (activeData?.kind === "table") {
      const tableId = String(activeData.tableId);
      const table = project.tables.find((candidate) => candidate.id === tableId);
      const bounds = canvasRef.current?.getBoundingClientRect();
      if (table && bounds && bounds.width > 0 && bounds.height > 0) {
        commitProject(
          moveTable(
            project,
            tableId,
            table.x + event.delta.x / bounds.width,
            table.y + event.delta.y / bounds.height,
          ),
        );
      }
      return;
    }

    if (activeData?.kind !== "guest" || !activeData.guestId || !event.over) return;
    const overData = event.over.data.current;
    if (overData?.kind === "seat") {
      commitResult(
        assignGuestToSeat(
          project,
          String(activeData.guestId),
          String(overData.tableId),
          Number(overData.seatIndex),
        ),
      );
    } else if (overData?.kind === "table-drop") {
      commitResult(assignGuestToTable(project, String(activeData.guestId), String(overData.tableId)));
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const activeData = event.active.data.current;
    if (activeData?.kind !== "guest" || !activeData.guestId) {
      setActiveGuestName(null);
      return;
    }
    const guest = project.guests.find((candidate) => candidate.id === String(activeData.guestId));
    setActiveGuestName(guest?.name ?? null);
  };

  const selectedTable = project.tables.find((table) => table.id === selectedTableId);
  const selectedTableOccupancy = selectedTable
    ? project.guests.filter((guest) => guest.tableId === selectedTable.id).length
    : 0;
  const selectedTableGuests = selectedTable
    ? project.guests.filter((guest) => guest.tableId === selectedTable.id)
    : [];

  const handleCsvSelected = async (file: File) => {
    let text: string;
    try {
      text = await readTextFile(file);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The CSV could not be read.", "error");
      return;
    }
    const result = parseGuestCsv(text);
    if (!result.ok) {
      setStatus(result.error, "error");
      return;
    }
    if (project.guests.length > 0 && !window.confirm("Replace the current guest list? Existing assignments will be cleared.")) {
      return;
    }
    commitProject(replaceGuests(project, result.names), `${result.names.length} guests imported from ${file.name}.`);
  };

  const handleImageSelected = async (file: File) => {
    try {
      const backgroundImage = await readImage(file);
      setCanvasZoom(100);
      commitProject({ ...project, backgroundImage }, `${file.name} is now the room background.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The image could not be read.", "error");
    }
  };

  const handleCreateLayout = () => {
    if (!Number.isInteger(tableCount) || tableCount < 1) {
      setStatus("Enter at least one table.", "error");
      return;
    }
    if (project.tables.length > 0 && !window.confirm("Replace all tables? Current guest assignments will be cleared.")) {
      return;
    }
    const nextProject = createLayout(project, tableCount, project.tableDefaults.capacity, tableShapes);
    setSelectedTableId(nextProject.tables[0]?.id ?? null);
    commitProject(nextProject, `${tableCount} tables created.`);
  };

  const handleDeleteTable = () => {
    if (!selectedTable) return;
    const occupancy = project.guests.filter((guest) => guest.tableId === selectedTable.id).length;
    if (
      occupancy > 0
      && !window.confirm(`Delete ${selectedTable.name}? Its ${occupancy} guests will become unassigned.`)
    ) {
      return;
    }
    commitResult(deleteTable(project, selectedTable.id));
  };

  const handleRemoveGuest = (guest: Guest) => {
    if (guest.tableId && !window.confirm(`Remove ${guest.name} from this project?`)) return;
    commitResult(removeGuest(project, guest.id));
  };

  const handleOpenProject = async (file: File) => {
    let text: string;
    try {
      text = await readTextFile(file);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The project file could not be read.", "error");
      return;
    }
    const result = parseProject(text);
    if (!result.ok) {
      setStatus(result.error, "error");
      return;
    }
    resetProjectControls(result.project);
    dispatch({
      type: "add-project",
      project: result.project,
      status: { kind: "info", message: `${file.name} opened in a new tab.` },
    });
  };

  const handleNewProject = () => {
    const nextProject = createEmptyProject();
    resetProjectControls(nextProject);
    dispatch({
      type: "add-project",
      project: nextProject,
      status: { kind: "info", message: "A new seating chart opened in a new tab." },
    });
  };

  const handleSelectProject = (tabId: string) => {
    if (tabId === activeTab.id) return;
    const tab = workspace.tabs.find((candidate) => candidate.id === tabId);
    if (!tab) return;
    resetProjectControls(tab.project);
    dispatch({ type: "select-project", tabId });
  };

  const handleCloseProject = (tabId: string) => {
    const tab = workspace.tabs.find((candidate) => candidate.id === tabId);
    if (!tab || workspace.tabs.length === 1) return;
    const name = tab.project.eventName.trim() || "Untitled event";
    if (
      hasProjectContent(tab.project)
      && !window.confirm(`Close ${name}? Download the project first if you want to keep a separate backup.`)
    ) {
      return;
    }

    const nextWorkspace = closeProjectTab(workspace, tabId);
    if (tabId === activeTab.id) {
      resetProjectControls(getActiveProjectTab(nextWorkspace).project);
    }
    dispatch({
      type: "close-project",
      tabId,
      status: { kind: "info", message: `${name} was closed.` },
    });
  };

  const handleToggleArrived = (guestId: string, arrived: boolean) => {
    commitProject(setGuestArrived(project, guestId, arrived));
  };

  const printWith = (kind: "chart" | "checklist") => {
    flushSync(() => setPrintKind(kind));
    if (kind === "chart") fitPrintLayoutForPrint();
    document.body.dataset.printKind = kind;
    window.print();
  };

  const handleShareGuests = () => {
    if (project.guests.length === 0) {
      setStatus("Add some guests first, then copy the link.", "error");
      return;
    }
    const names = project.guests.map((guest) => guest.name);
    copyTextToClipboard(buildGuestListShareUrl(window.location.href, names))
      .then(() => setStatus("Guest list link copied to clipboard."))
      .catch(() => setStatus("Could not copy the link — copy the URL from the address bar.", "error"));
  };

  const workspaceInstructions = project.viewMode === "tables"
    ? "Drag guests onto tables, or use the table menus in the guest list."
    : project.viewMode === "seats"
      ? "Drag names between seats, or choose a seat from the guest list."
      : "Check off guests as they arrive.";

  const projectSummary = useMemo(() => {
    const assigned = project.guests.filter((guest) => guest.tableId !== null).length;
    return `${assigned} of ${project.guests.length} guests assigned`;
  }, [project.guests]);

  return (
    <>
      <div className="screen-app screen-only">
        <Header
          eventName={project.eventName}
          saveState={saveState}
          onEventNameChange={(eventName) => commitProject({ ...project, eventName })}
          onNew={handleNewProject}
          onOpen={(file) => void handleOpenProject(file)}
          onSave={() => downloadProject(project)}
          onExportCsv={() => downloadAssignmentsCsv(project)}
          onPrint={() => printWith("chart")}
          onPrintChecklist={() => printWith("checklist")}
          onShareGuests={handleShareGuests}
        />

        <ProjectTabs
          tabs={workspace.tabs}
          activeTabId={workspace.activeTabId}
          onSelect={handleSelectProject}
          onClose={handleCloseProject}
        />

        <div
          id="project-workspace"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab.id}`}
        >
          <div className={`status-bar${status?.kind === "error" ? " is-error" : ""}`} role="status" aria-live="polite">
            {status?.message ?? projectSummary}
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={collisionDetection}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setActiveGuestName(null)}
          >
            <main className="workspace">
            <aside className="sidebar">
              <SetupPanel
                backgroundImage={project.backgroundImage}
                tableCount={tableCount}
                tableCapacity={project.tableDefaults.capacity}
                tableShapes={tableShapes}
                hasGuests={project.guests.length > 0}
                hasTables={project.tables.length > 0}
                onCsvSelected={(file) => void handleCsvSelected(file)}
                onImageSelected={(file) => void handleImageSelected(file)}
                onRemoveImage={() => {
                  const nextProject = { ...project };
                  delete nextProject.backgroundImage;
                  setCanvasZoom(100);
                  commitProject(nextProject, "Room image removed.");
                }}
                onTableCountChange={setTableCount}
                onCapacityChange={(capacity) => {
                  if (Number.isInteger(capacity) && capacity > 0) {
                    commitProject({ ...project, tableDefaults: { ...project.tableDefaults, capacity } });
                  }
                }}
                onShapeToggle={(shape: TableShape) => {
                  const nextShapes = TABLE_SHAPES.filter((candidate) =>
                    candidate === shape
                      ? !tableShapes.includes(candidate)
                      : tableShapes.includes(candidate),
                  );
                  if (nextShapes.length === 0) {
                    setStatus("Choose at least one table shape.", "error");
                    return;
                  }
                  setTableShapes(nextShapes);
                  commitProject({
                    ...project,
                    tableDefaults: { ...project.tableDefaults, shape: nextShapes[0]! },
                  });
                }}
                onCreateLayout={handleCreateLayout}
              />
              <GuestSidebar
                project={project}
                onAddGuest={(name) => commitResult(addGuest(project, name))}
                onRenameGuest={(guestId, name) => commitResult(renameGuest(project, guestId, name))}
                onRemoveGuest={handleRemoveGuest}
                onAssignTable={(guestId, tableId) => commitResult(assignGuestToTable(project, guestId, tableId))}
                onAssignSeat={(guestId, tableId, seatIndex) =>
                  commitResult(assignGuestToSeat(project, guestId, tableId, seatIndex))
                }
              />
            </aside>

            <section className="chart-panel" aria-labelledby="chart-heading">
              <div className="chart-toolbar">
                <div>
                  <div className="chart-title-line">
                    <h1 id="chart-heading">Room layout</h1>
                    <span>{projectSummary}</span>
                  </div>
                  <p>{workspaceInstructions}</p>
                </div>
                <div className="chart-actions">
                  <div className="segmented-control" role="group" aria-label="Chart names">
                    <button
                      type="button"
                      className={project.showGuestNames ? "active" : ""}
                      aria-pressed={project.showGuestNames}
                      title="Guest names are shown on the chart"
                      onClick={() => commitProject({ ...project, showGuestNames: true })}
                    >
                      Show names
                    </button>
                    <button
                      type="button"
                      className={project.showGuestNames ? "" : "active"}
                      aria-pressed={!project.showGuestNames}
                      title="Guest names are hidden on the chart"
                      onClick={() => commitProject({ ...project, showGuestNames: false })}
                    >
                      Hide names
                    </button>
                  </div>
                  <div className="zoom-control" role="group" aria-label="Chart zoom">
                    <button
                      type="button"
                      aria-label="Zoom out"
                      disabled={canvasZoom === MIN_CANVAS_ZOOM}
                      onClick={() => setCanvasZoom((zoom) => Math.max(MIN_CANVAS_ZOOM, zoom - CANVAS_ZOOM_STEP))}
                    >
                      −
                    </button>
                    <span aria-live="polite" aria-atomic="true">{canvasZoom}%</span>
                    <button
                      type="button"
                      aria-label="Zoom in"
                      disabled={canvasZoom === MAX_CANVAS_ZOOM}
                      onClick={() => setCanvasZoom((zoom) => Math.min(MAX_CANVAS_ZOOM, zoom + CANVAS_ZOOM_STEP))}
                    >
                      +
                    </button>
                  </div>
                  <div className="zoom-control" role="group" aria-label="Table size">
                    <span className="stepper-label">Table size</span>
                    <button
                      type="button"
                      aria-label="Smaller tables"
                      title="Make tables smaller"
                      disabled={project.tableScalePercent === MIN_TABLE_SCALE}
                      onClick={() =>
                        commitProject({
                          ...project,
                          tableScalePercent: Math.max(
                            MIN_TABLE_SCALE,
                            project.tableScalePercent - TABLE_SCALE_STEP,
                          ),
                        })
                      }
                    >
                      −
                    </button>
                    <span aria-live="polite" aria-atomic="true">{project.tableScalePercent}%</span>
                    <button
                      type="button"
                      aria-label="Larger tables"
                      title="Make tables larger"
                      disabled={project.tableScalePercent === MAX_TABLE_SCALE}
                      onClick={() =>
                        commitProject({
                          ...project,
                          tableScalePercent: Math.min(
                            MAX_TABLE_SCALE,
                            project.tableScalePercent + TABLE_SCALE_STEP,
                          ),
                        })
                      }
                    >
                      +
                    </button>
                  </div>
                  <div className="segmented-control" aria-label="Chart detail">
                    <button
                      type="button"
                      className={project.viewMode === "tables" ? "active" : ""}
                      aria-pressed={project.viewMode === "tables"}
                      onClick={() => commitProject({ ...project, viewMode: "tables" })}
                    >
                      Tables
                    </button>
                    <button
                      type="button"
                      className={project.viewMode === "seats" ? "active" : ""}
                      aria-pressed={project.viewMode === "seats"}
                      onClick={() => commitProject({ ...project, viewMode: "seats" })}
                    >
                      Seats
                    </button>
                    <button
                      type="button"
                      className={project.viewMode === "checklist" ? "active" : ""}
                      aria-pressed={project.viewMode === "checklist"}
                      onClick={() => commitProject({ ...project, viewMode: "checklist" })}
                    >
                      Checklist
                    </button>
                  </div>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => {
                      const nextShape = tableShapes[project.tables.length % tableShapes.length]!;
                      const nextProject = addTable(project, nextShape);
                      setSelectedTableId(nextProject.tables.at(-1)?.id ?? null);
                      commitProject(nextProject, "A new table was added.");
                    }}
                  >
                    + Add table
                  </button>
                </div>
              </div>

              <div className="chart-stage">
                {project.viewMode === "checklist" ? (
                  <div className="checklist-card">
                    <ChecklistView
                      project={project}
                      sort={checklistSort}
                      onSortChange={setChecklistSort}
                      onToggleArrived={handleToggleArrived}
                    />
                  </div>
                ) : (
                  <>
                <div className="canvas-shell">
                  <div
                    className="canvas-zoom-layer"
                    data-testid="canvas-zoom-layer"
                    style={{
                      width: `${canvasZoom}%`,
                      marginInline: canvasZoom <= 100 ? "auto" : 0,
                    }}
                  >
                    <SeatingCanvas
                      project={project}
                      canvasScale={canvasZoom / 100}
                      selectedTableId={selectedTableId}
                      canvasRef={canvasRef}
                      onSelectTable={(tableId) => setSelectedTableId(tableId || null)}
                    />
                  </div>
                </div>
                {selectedTable ? (
                  <TableInspector
                    table={selectedTable}
                    guests={selectedTableGuests}
                    occupancy={selectedTableOccupancy}
                    onUpdate={(patch: Partial<Pick<SeatingTable, "name" | "shape" | "capacity">>) =>
                      commitResult(updateTable(project, selectedTable.id, patch))
                    }
                    onDelete={handleDeleteTable}
                    onClose={() => setSelectedTableId(null)}
                  />
                ) : null}
                  </>
                )}
              </div>
            </section>
            </main>
            <DragOverlay>
              {activeGuestName ? <div className="drag-overlay">{activeGuestName}</div> : null}
            </DragOverlay>
          </DndContext>
        </div>
      </div>
      {printKind === "checklist"
        ? <PrintChecklist project={project} sort={checklistSort} />
        : <PrintView project={project} />}
    </>
  );
}
