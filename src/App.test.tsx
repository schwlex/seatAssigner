import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { clearProjectWorkspace } from "./domain/persistence";
import { csvToUrlParam } from "./domain/shareUrl";

describe("App", () => {
  beforeEach(async () => {
    await clearProjectWorkspace();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("creates a layout and assigns a manually added guest", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Add" }));
    const tableCount = screen.getByRole("spinbutton", { name: "Tables" });
    await user.clear(tableCount);
    await user.type(tableCount, "2");
    await user.click(screen.getByRole("button", { name: "Create table layout" }));

    const tableSelect = screen.getByLabelText("Table for Alex Rivera") as HTMLSelectElement;
    const firstTableOption = Array.from(tableSelect.options).find((option) => option.text === "Table 1 (0/8)");
    expect(firstTableOption).toBeDefined();
    await user.selectOptions(tableSelect, firstTableOption!.value);
    expect(screen.getByText("Alex Rivera was assigned to Table 1.")).toBeInTheDocument();
    expect(screen.getByText("0 unassigned")).toBeInTheDocument();
    expect(screen.getByLabelText("Alex Rivera, seat 1 at Table 1")).toBeVisible();

    const detailsPane = screen.getByRole("complementary", { name: "Table details for Table 1" });
    expect(within(detailsPane).getByText("Alex Rivera")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close table details" }));
    expect(screen.queryByRole("complementary", { name: "Table details for Table 1" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Move Table 1" }));
    const reopenedDetailsPane = screen.getByRole("complementary", { name: "Table details for Table 1" });
    expect(reopenedDetailsPane).toBeVisible();

    const rectangleButton = within(reopenedDetailsPane).getByRole("button", { name: "Rectangle" });
    await user.click(rectangleButton);
    expect(rectangleButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("table-Table 1").querySelector(".table-surface.rectangle")).toBeVisible();

    await user.click(within(reopenedDetailsPane).getByRole("button", { name: "Add a seat to Table 1" }));
    expect(within(reopenedDetailsPane).getByRole("spinbutton", { name: "Seats" })).toHaveValue(9);
    await user.click(within(reopenedDetailsPane).getByRole("button", { name: "Remove a seat from Table 1" }));
    expect(within(reopenedDetailsPane).getByRole("spinbutton", { name: "Seats" })).toHaveValue(8);

    await user.click(screen.getByRole("button", { name: "Seats" }));
    expect(screen.getByLabelText("Seat for Alex Rivera")).toHaveValue("0");
  });

  it("zooms the chart without requiring a room image", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");
    await user.click(screen.getByRole("button", { name: "Create table layout" }));

    const zoomControl = screen.getByRole("group", { name: "Chart zoom" });
    expect(within(zoomControl).getByText("100%")).toBeVisible();

    await user.click(within(zoomControl).getByRole("button", { name: "Zoom in" }));

    expect(within(zoomControl).getByText("125%")).toBeVisible();
    expect(screen.getByTestId("canvas-zoom-layer")).toHaveStyle({ width: "125%" });

    const zoomOut = within(zoomControl).getByRole("button", { name: "Zoom out" });
    await user.click(zoomOut);
    await user.click(zoomOut);
    await user.click(zoomOut);

    expect(within(zoomControl).getByText("50%")).toBeVisible();
    await user.click(zoomOut);
    expect(within(zoomControl).getByText("25%")).toBeVisible();
    expect(zoomOut).toBeDisabled();
    expect(screen.getByTestId("canvas-zoom-layer")).toHaveStyle({ width: "25%" });
    expect(screen.getByTestId("table-Table 1").style.transform).toContain("scale(0.25)");
  });

  it("hides guest names and resizes tables from the chart toolbar", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Create table layout" }));

    const tableSelect = screen.getByLabelText("Table for Alex Rivera") as HTMLSelectElement;
    const firstTableOption = Array.from(tableSelect.options).find((option) => option.text === "Table 1 (0/8)");
    expect(firstTableOption).toBeDefined();
    await user.selectOptions(tableSelect, firstTableOption!.value);

    const tableNode = screen.getByTestId("table-Table 1");
    expect(within(tableNode).getByText("Alex Rivera")).toBeVisible();

    const namesControl = screen.getByRole("group", { name: "Chart names" });
    const showNames = within(namesControl).getByRole("button", { name: "Show names" });
    const hideNames = within(namesControl).getByRole("button", { name: "Hide names" });
    expect(showNames).toHaveAttribute("aria-pressed", "true");
    await user.click(hideNames);
    expect(showNames).toHaveAttribute("aria-pressed", "false");
    expect(hideNames).toHaveAttribute("aria-pressed", "true");
    expect(within(tableNode).queryByText("Alex Rivera")).not.toBeInTheDocument();
    expect(tableNode.querySelector(".assigned-seat")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Seats" }));
    expect(within(tableNode).queryByText("Alex Rivera")).not.toBeInTheDocument();
    await user.click(showNames);
    expect(within(tableNode).getByText("Alex Rivera")).toBeVisible();

    const sizeControl = screen.getByRole("group", { name: "Table size" });
    expect(within(sizeControl).getByText("100%")).toBeVisible();
    await user.click(within(sizeControl).getByRole("button", { name: "Larger tables" }));
    expect(within(sizeControl).getByText("125%")).toBeVisible();
    expect(tableNode.style.transform).toContain("scale(1.25)");

    await user.click(within(sizeControl).getByRole("button", { name: "Smaller tables" }));
    await user.click(within(sizeControl).getByRole("button", { name: "Smaller tables" }));
    expect(within(sizeControl).getByText("75%")).toBeVisible();
    expect(tableNode.style.transform).toContain("scale(0.75)");

    const smaller = within(sizeControl).getByRole("button", { name: "Smaller tables" });
    await user.click(smaller);
    expect(within(sizeControl).getByText("50%")).toBeVisible();
    expect(smaller).toBeDisabled();
  });

  it("checks off guests in the checklist view", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.type(screen.getByLabelText("Guest name"), "Morgan Lee");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Create table layout" }));

    await user.click(screen.getByRole("button", { name: "Checklist" }));
    const checklist = screen.getByRole("region", { name: "Guest checklist" });
    expect(within(checklist).getByText("Alex Rivera")).toBeVisible();
    expect(within(checklist).getByText("Morgan Lee")).toBeVisible();
    expect(within(checklist).getByText("0 of 2 arrived")).toBeVisible();

    await user.type(within(checklist).getByLabelText("Search checklist"), "morgan");
    expect(within(checklist).queryByText("Alex Rivera")).not.toBeInTheDocument();
    expect(within(checklist).getByText("Morgan Lee")).toBeVisible();
    await user.clear(within(checklist).getByLabelText("Search checklist"));

    const alexCheck = within(checklist).getByRole("checkbox", { name: "Alex Rivera" });
    await user.click(alexCheck);
    expect(alexCheck).toBeChecked();
    expect(within(checklist).getByText("1 of 2 arrived")).toBeVisible();

    await user.click(within(checklist).getByRole("button", { name: "By table" }));
    expect(within(checklist).getByRole("heading", { name: "Unassigned" })).toBeVisible();
  });

  it("loads a guest list from a shared link", async () => {
    const csv = "Name\nAda Lovelace\nGrace Hopper";
    window.history.replaceState(null, "", `/?csv=${csvToUrlParam(csv)}`);
    render(<App />);

    expect(await screen.findByText("2 guests loaded from the link.")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(window.location.search).not.toContain("csv");
  });

  it("copies a guest list link from the export menu", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Ada Lovelace");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Export" }));
    await user.click(screen.getByRole("menuitem", { name: /Guest list link/ }));

    expect(await screen.findByText("Guest list link copied to clipboard.")).toBeInTheDocument();
  });

  it("imports guest names from a CSV", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");
    const file = new File(["Name,Meal\nAda Lovelace,Vegan\nGrace Hopper,Fish"], "guests.csv", {
      type: "text/csv",
    });

    await user.upload(screen.getByLabelText("Choose guest CSV"), file);

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.getByText("2 guests imported from guests.csv.")).toBeInTheDocument();
  });

  it("filters the guest list by name without changing project data", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.type(screen.getByLabelText("Guest name"), "Morgan Lee");
    await user.click(screen.getByRole("button", { name: "Add" }));

    const guestPanel = screen.getByRole("region", { name: "2 guests" });
    await user.type(within(guestPanel).getByLabelText("Search guests"), "alex");
    expect(within(guestPanel).getByText("Alex Rivera")).toBeVisible();
    expect(within(guestPanel).queryByText("Morgan Lee")).not.toBeInTheDocument();

    await user.clear(within(guestPanel).getByLabelText("Search guests"));
    expect(within(guestPanel).getByText("Morgan Lee")).toBeVisible();
  });

  it("filters guests by assignment status and table", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Saved locally");

    await user.type(screen.getByLabelText("Guest name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.type(screen.getByLabelText("Guest name"), "Morgan Lee");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Create table layout" }));

    const guestPanel = screen.getByRole("region", { name: "2 guests" });
    const tableSelect = within(guestPanel).getByLabelText("Table for Alex Rivera") as HTMLSelectElement;
    await user.selectOptions(tableSelect, tableSelect.options[1]!.value);

    await user.selectOptions(within(guestPanel).getByLabelText("Filter guests"), "assigned");
    expect(within(guestPanel).getByText("Alex Rivera")).toBeVisible();
    expect(within(guestPanel).queryByText("Morgan Lee")).not.toBeInTheDocument();

    await user.selectOptions(within(guestPanel).getByLabelText("Filter guests"), "unassigned");
    expect(within(guestPanel).getByText("Morgan Lee")).toBeVisible();
    expect(within(guestPanel).queryByText("Alex Rivera")).not.toBeInTheDocument();

    await user.selectOptions(within(guestPanel).getByLabelText("Filter guests"), "table:table-1");
    expect(within(guestPanel).getByText("Alex Rivera")).toBeVisible();
    expect(within(guestPanel).queryByText("Morgan Lee")).not.toBeInTheDocument();
  });

  it("auto-saves and restores the active project", async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);
    await screen.findByText("Saved locally");
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Summer dinner");
    await user.type(screen.getByLabelText("Guest name"), "Morgan Lee");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByText("Saved locally")).toBeInTheDocument());
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    firstRender.unmount();

    render(<App />);
    expect(await screen.findByDisplayValue("Summer dinner")).toBeInTheDocument();
    expect(screen.getAllByText("Morgan Lee").length).toBeGreaterThan(0);
  });

  it("keeps projects independent when switching and closing tabs", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<App />);
    await screen.findByText("Saved locally");

    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Ceremony");
    await user.click(screen.getByRole("button", { name: "New" }));
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Reception");
    await user.type(screen.getByLabelText("Guest name"), "Morgan Lee");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByRole("tab", { name: "Reception" })).toHaveAttribute("aria-selected", "true");

    screen.getByRole("tab", { name: "Reception" }).focus();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(screen.getByRole("tab", { name: "Ceremony" })).toHaveFocus());
    expect(screen.getByLabelText("Event name")).toHaveValue("Ceremony");
    expect(screen.queryByText("Morgan Lee")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Reception" }));
    expect(screen.getByLabelText("Event name")).toHaveValue("Reception");
    expect(within(screen.getByRole("region", { name: "1 guest" })).getByText("Morgan Lee")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Close Reception" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(screen.getByLabelText("Event name")).toHaveValue("Ceremony");
  });

  it("restores multiple tabs and the last active project", async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);
    await screen.findByText("Saved locally");
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Ceremony");
    await user.click(screen.getByRole("button", { name: "New" }));
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Reception");
    await waitFor(() => expect(screen.getByText("Saved locally")).toBeInTheDocument());
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    firstRender.unmount();

    render(<App />);

    expect(await screen.findByRole("tab", { name: "Reception" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Ceremony" })).toBeVisible();
    expect(screen.getByLabelText("Event name")).toHaveValue("Reception");
  });
});
