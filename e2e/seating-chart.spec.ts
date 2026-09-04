import { expect, test } from "@playwright/test";

test("builds, assigns, persists, and prints a seating chart", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Rivera Wedding");
  await page.getByLabel("Choose guest CSV").setInputFiles({
    name: "guests.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("full name\nAlex Rivera\nMorgan Lee\n"),
  });
  await page.getByLabel("Choose image").setInputFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.getByRole("img", { name: "Uploaded room layout" })).toBeVisible();
  const zoomControl = page.getByRole("group", { name: "Chart zoom" });
  const zoomLayer = page.getByTestId("canvas-zoom-layer");
  await expect(zoomControl).toContainText("100%");
  await zoomControl.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoomControl).toContainText("125%");
  await expect(zoomLayer).toHaveCSS("width", /.+/);
  await expect(zoomLayer).toHaveAttribute("style", /width: 125%/);
  await zoomControl.getByRole("button", { name: "Zoom out" }).click();
  await expect(zoomControl).toContainText("100%");
  await page.getByLabel("Guest name").fill("Taylor Chen");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Taylor Chen", { exact: true })).toBeVisible();
  const guestPanel = page.getByRole("region", { name: "3 guests" });
  await guestPanel.getByLabel("Search guests").fill("taylor");
  await expect(guestPanel.getByText("Taylor Chen", { exact: true })).toBeVisible();
  await expect(guestPanel.getByText("Alex Rivera", { exact: true })).toBeHidden();
  await guestPanel.getByLabel("Search guests").fill("");

  await page.getByRole("spinbutton", { name: "Tables" }).fill("2");
  await page.getByRole("spinbutton", { name: "Seats each" }).fill("2");
  await page.getByRole("button", { name: "Rectangle" }).click();
  await page.getByRole("button", { name: "Create table layout" }).click();
  await expect(page.getByTestId("table-Table 1").locator(".table-surface.round")).toBeVisible();
  await expect(page.getByTestId("table-Table 2").locator(".table-surface.rectangle")).toBeVisible();
  await page.getByLabel("Table for Alex Rivera").selectOption({ label: "Table 1 (0/2)" });
  await page.getByLabel("Table for Morgan Lee").selectOption({ label: "Table 1 (1/2)" });
  await page.getByLabel("Table for Taylor Chen").selectOption({ label: "Table 2 (0/2)" });
  await expect(page.getByTestId("table-Table 1").locator(".table-surface")).toHaveAttribute(
    "style",
    /scale\(1\.025\)/,
  );

  await expect(page.getByText("0 unassigned")).toBeVisible();
  await guestPanel.getByLabel("Filter guests").selectOption("table:table-2");
  await expect(guestPanel.getByText("Taylor Chen", { exact: true })).toBeVisible();
  await expect(guestPanel.getByText("Alex Rivera", { exact: true })).toBeHidden();
  await guestPanel.getByLabel("Filter guests").selectOption("all");
  await expect(page.getByLabel("Alex Rivera, seat 1 at Table 1")).toBeVisible();
  const tableDetails = page.getByRole("complementary", { name: "Table details for Table 1" });
  await expect(tableDetails.getByText("Alex Rivera", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close table details" }).click();
  await expect(tableDetails).toBeHidden();
  await page.getByRole("button", { name: "Move Table 1" }).click();
  await expect(tableDetails).toBeVisible();
  await page.getByRole("button", { name: "Seats" }).click();
  await expect(page.getByLabel("Seat for Alex Rivera")).toHaveValue("0");
  await page.getByLabel("Seat for Alex Rivera").selectOption({ value: "1" });
  await expect(page.getByText("Alex Rivera and Morgan Lee swapped seats.")).toBeVisible();

  await expect(page.getByText("Saved locally")).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByLabel("Event name")).toHaveValue("Rivera Wedding");
  await expect(page.getByLabel("Table for Alex Rivera")).toHaveValue("table-1");
  await expect(page.getByLabel("Table for Taylor Chen")).toHaveValue("table-2");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("rivera-wedding.seating.json");

  const csvDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Assignments CSV/ }).click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toBe("rivera-wedding-seating-chart.csv");

  await page.evaluate(() => {
    window.print = () => {
      window.__printCalled = true;
    };
  });
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Printable PDF/ }).click();
  expect(await page.evaluate(() => Boolean(window.__printCalled))).toBe(true);

  // The print chart must be scaled to fit on a single A4-landscape page
  // (277 x 190 mm printable area with 10mm margins).
  await page.emulateMedia({ media: "print" });
  await expect(page.locator('.print-layout[data-print-kind="chart"]')).toBeVisible();
  await expect(page.locator(".screen-app")).toBeHidden();
  const fit = await page.evaluate(() => {
    const layout = document.querySelector<HTMLElement>('.print-layout[data-print-kind="chart"]');
    const wrap = document.querySelector<HTMLElement>(".print-chart-wrap");
    if (!layout || !wrap) return null;
    const pxPerMm = layout.getBoundingClientRect().width / 277;
    const wrapTopMm = wrap.getBoundingClientRect().top / pxPerMm;
    const wrapHeightMm = wrap.getBoundingClientRect().height / pxPerMm;
    const wrapWidthMm = wrap.getBoundingClientRect().width / pxPerMm;
    return { wrapWidthMm, wrapTopMm, wrapHeightMm, fits: wrapWidthMm <= 277 && wrapTopMm + wrapHeightMm <= 190.6 };
  });
  expect(fit).not.toBeNull();
  expect(fit!.wrapWidthMm).toBeLessThan(277); // square room image must be shrunk to fit the height
  expect(fit!.fits).toBe(true);

  // With guest names hidden, the PDF must contain tables only: no seat tags,
  // no guest names, and no unassigned-guest list.
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Hide names" }).click();
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Printable PDF/ }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-seat")).toHaveCount(0);
  await expect(page.locator(".print-unassigned")).toHaveCount(0);
  await expect(page.locator(".print-table-surface")).not.toHaveCount(0);
  await expect(page.locator('.print-layout[data-print-kind="chart"]')).not.toContainText("Alex Rivera");
  await expect(page.locator('.print-layout[data-print-kind="chart"]')).not.toContainText("Morgan Lee");
  await expect(page.locator('.print-layout[data-print-kind="chart"]')).not.toContainText("Taylor Chen");
});

test("checks off guests in the checklist view and prints it", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Choose guest CSV").setInputFiles({
    name: "guests.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Name\nAda Lovelace\nGrace Hopper\n"),
  });
  await expect(page.getByText(/2 guests imported/)).toBeVisible();

  await page.getByRole("button", { name: "Checklist" }).click();
  const panel = page.getByRole("region", { name: "Guest checklist" });
  await expect(panel.getByText("Ada Lovelace")).toBeVisible();
  await expect(panel.getByText("Grace Hopper")).toBeVisible();
  await expect(panel.getByText("0 of 2 arrived")).toBeVisible();

  await page.getByLabel("Search checklist").fill("ada");
  await expect(panel.getByText("Ada Lovelace")).toBeVisible();
  await expect(panel.getByText("Grace Hopper")).toHaveCount(0);
  await page.getByLabel("Search checklist").fill("");

  const adaCheckbox = panel.getByRole("checkbox", { name: "Ada Lovelace" });
  await adaCheckbox.check();
  await expect(adaCheckbox).toBeChecked();
  await expect(panel.getByText("1 of 2 arrived")).toBeVisible();

  await page.getByRole("button", { name: "By table" }).click();
  await expect(panel.getByRole("heading", { name: "Unassigned" })).toBeVisible();

  await page.evaluate(() => {
    window.print = () => {
      window.__printCalled = true;
    };
  });
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Printable Checklist/ }).click();
  expect(await page.evaluate(() => Boolean(window.__printCalled))).toBe(true);

  await page.emulateMedia({ media: "print" });
  const checklistPrint = page.locator('.print-layout[data-print-kind="checklist"]');
  await expect(checklistPrint).toBeVisible();
  await expect(page.locator('.print-layout[data-print-kind="chart"]')).toBeHidden();
  await expect(checklistPrint).toContainText("Ada Lovelace");
  await expect(checklistPrint).toContainText("Grace Hopper");
  await expect(checklistPrint.locator(".print-checklist-row")).toHaveCount(2);
});

test("loads a guest list from a shared link", async ({ page }) => {
  const csv = "Name\nAda Lovelace\nGrace Hopper\n";
  const param = Buffer.from(csv).toString("base64url");
  await page.goto(`/?csv=${param}`);

  await expect(page.getByText("2 guests loaded from the link.")).toBeVisible();
  await expect(page.getByText("Ada Lovelace", { exact: true })).toBeVisible();
  await expect(page.getByText("Grace Hopper", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(1);
  const search = await page.evaluate(() => window.location.search);
  expect(search).not.toContain("csv");
});

test("shows an error for a malformed shared link without breaking the app", async ({ page }) => {
  await page.goto("/?csv=!!!not-base64!!!");

  await expect(page.getByText("That guest list link is not valid.")).toBeVisible();
  await expect(page.getByLabel("Event name")).toHaveValue("Untitled event");
  const search = await page.evaluate(() => window.location.search);
  expect(search).not.toContain("csv");

  // the app must remain fully usable afterwards
  await page.getByLabel("Guest name").fill("Ada Lovelace");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".guest-row", { hasText: "Ada Lovelace" })).toBeVisible();
});

test("keeps loaded guests after a reload (auto-save)", async ({ page }) => {
  const csv = "Name\nAda Lovelace\nGrace Hopper\n";
  const param = Buffer.from(csv).toString("base64url");
  await page.goto(`/?csv=${param}`);
  await expect(page.getByText("2 guests loaded from the link.")).toBeVisible();
  await expect(page.getByText("Saved locally")).toBeVisible();
  await page.waitForTimeout(350);
  await page.reload();
  await expect(page.getByText("Ada Lovelace", { exact: true })).toBeVisible();
  await expect(page.getByText("Grace Hopper", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(1);
});

test("opens a shared list in a new tab when the visitor already has work open", async ({ page }) => {
  // establish existing content and let it save
  await page.goto("/");
  await page.getByLabel("Event name").fill("Existing");
  await page.getByLabel("Guest name").fill("Existing Guest");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Saved locally")).toBeVisible();
  await page.waitForTimeout(350);

  // visit the shared link on the same browser
  const csv = "Name\nAda Lovelace\nGrace Hopper\n";
  const param = Buffer.from(csv).toString("base64url");
  await page.goto(`/?csv=${param}`);

  await expect(page.getByText("2 guests loaded from the link in a new tab.")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(2);

  // original work is untouched
  await page.getByRole("tab", { name: "Existing" }).click();
  await expect(page.locator(".guest-row", { hasText: "Existing Guest" })).toBeVisible();
  await expect(page.getByText("Ada Lovelace")).toHaveCount(0);
});

test("shows a helpful error when the clipboard is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      Object.defineProperty(window.navigator, "clipboard", { value: undefined, configurable: true });
    } catch {
      /* noop */
    }
    document.execCommand = () => false;
  });
  await page.goto("/");
  await page.getByLabel("Guest name").fill("Ada Lovelace");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Guest list link/ }).click();

  await expect(page.getByText(/Could not copy the link/)).toBeVisible();
  await expect(page.getByLabel("Event name")).toBeVisible();
});

test("round-trips a 250-guest list through the real export menu at scale", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const names = ["Cohen, Sara", "O'Brien", "שרה לוי"];
  for (let i = 4; i <= 250; i += 1) names.push(`Guest ${i}`);
  const quote = (value: string) =>
    /[",\n\r]/.test(value) ? `"${value.replace(/"/g, "\"\"")}"` : value;
  const csv = `Name\n${names.map(quote).join("\n")}\n`;

  await page.goto("/");
  await page.getByLabel("Choose guest CSV").setInputFiles({
    name: "guests.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv, "utf8"),
  });
  await expect(page.getByText("250 guests imported from guests.csv.")).toBeVisible();

  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: /Guest list link/ }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link.length).toBeLessThan(20000);

  // open the link in a brand-new browser profile
  const guestPage = await (await browser.newContext()).newPage();
  await guestPage.goto(link, { waitUntil: "networkidle" });
  await expect(guestPage.getByText("250 guests loaded from the link.")).toBeVisible();
  await expect(guestPage.locator(".guest-row")).toHaveCount(250);
  for (const name of ["Cohen, Sara", "O'Brien", "שרה לוי", "Guest 250"]) {
    await expect(guestPage.getByText(name, { exact: true })).toBeVisible();
  }
  await guestPage.context().close();
});

test("opens a saved project file", async ({ page }) => {
  await page.goto("/");
  const project = {
    schemaVersion: 1,
    eventName: "Imported Gala",
    viewMode: "tables",
    tableDefaults: { shape: "round", capacity: 8 },
    tables: [
      { id: "table-1", name: "Family", shape: "round", capacity: 8, x: 0.5, y: 0.5 },
    ],
    guests: [
      { id: "guest-1", name: "Jordan Kim", tableId: "table-1", seatIndex: 0 },
    ],
  };

  await page.getByLabel("Open seating project", { exact: true }).setInputFiles({
    name: "gala.seating.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });

  await expect(page.getByLabel("Event name")).toHaveValue("Imported Gala");
  await expect(page.getByLabel("Table for Jordan Kim")).toHaveValue("table-1");
  await expect(page.getByText("gala.seating.json opened in a new tab.")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(2);
  await expect(page.getByRole("tab", { name: "Imported Gala" })).toHaveAttribute("aria-selected", "true");
});

test("switches between independent project tabs", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Ceremony");
  await page.getByRole("button", { name: "New" }).click();
  await page.getByLabel("Event name").fill("Reception");
  await page.getByLabel("Guest name").fill("Morgan Lee");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await expect(page.getByRole("tab")).toHaveCount(2);
  await page.getByRole("tab", { name: "Ceremony" }).click();
  await expect(page.getByLabel("Event name")).toHaveValue("Ceremony");
  await expect(page.getByText("Morgan Lee", { exact: true })).toBeHidden();

  await page.getByRole("tab", { name: "Reception" }).click();
  await expect(
    page.getByRole("region", { name: "1 guest" }).getByText("Morgan Lee", { exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Close Reception" }).click();
  await expect(page.getByRole("tab")).toHaveCount(1);
  await expect(page.getByLabel("Event name")).toHaveValue("Ceremony");
});
