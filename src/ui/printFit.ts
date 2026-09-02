const PAGE_WIDTH_MM = 277; // A4 landscape minus 10mm margins
const PAGE_HEIGHT_MM = 190; // A4 landscape minus 10mm margins
const PRINT_TABLE_BASE_MM = 30; // .print-table-node CSS width

/**
 * Scales the print handout so the whole chart fits on a single page and the
 * tables keep the exact proportion they have on screen.
 *
 * The print layout mirrors the page geometry (A4 landscape, 10mm margins), so
 * its natural width is exactly the printable width. This temporarily lays the
 * (otherwise display:none) layout out on screen, measures the header, chart,
 * and unassigned-guest list in mm, then sizes the chart wrapper to fit the
 * remaining page area while preserving the chart's aspect ratio.
 *
 * Table size is anchored to the on-screen chart: the printed table nodes are
 * scaled so that table-width / chart-width in the PDF equals the same ratio as
 * on the visible canvas at the moment of printing (zoom cancels out of the
 * ratio, so only the Table size setting and window width matter).
 */
export function fitPrintLayoutForPrint(): void {
  const layout = document.querySelector<HTMLElement>(".print-layout");
  const wrap = layout?.querySelector<HTMLElement>(".print-chart-wrap");
  const canvas = layout?.querySelector<HTMLElement>(".print-canvas");
  if (!layout || !wrap || !canvas) return;

  wrap.style.width = "";
  wrap.style.height = "";

  layout.classList.add("is-measuring");
  void layout.offsetWidth; // force layout before measuring

  const layoutWidth = layout.getBoundingClientRect().width;
  const canvasRect = canvas.getBoundingClientRect();
  const header = layout.querySelector<HTMLElement>(".print-header");
  const unassigned = layout.querySelector<HTMLElement>(".print-unassigned");

  if (layoutWidth <= 0 || canvasRect.width <= 0 || canvasRect.height <= 0) {
    layout.classList.remove("is-measuring");
    return;
  }

  const pxPerMm = layoutWidth / PAGE_WIDTH_MM;
  const toMm = (px: number) => px / pxPerMm;

  const headerHeight =
    (header ? header.getBoundingClientRect().height : 0)
    + (header ? parseFloat(getComputedStyle(header).marginBottom) : 0);
  const unassignedHeight =
    (unassigned ? unassigned.getBoundingClientRect().height : 0)
    + (unassigned ? parseFloat(getComputedStyle(unassigned).marginTop) : 0);

  const chartWidthMm = toMm(canvasRect.width);
  const chartHeightMm = toMm(canvasRect.height);
  const availableHeightMm = PAGE_HEIGHT_MM - toMm(headerHeight) - toMm(unassignedHeight);

  if (chartWidthMm <= 0 || chartHeightMm <= 0 || availableHeightMm <= 0) {
    layout.classList.remove("is-measuring");
    return;
  }

  const scale = Math.min(
    PAGE_WIDTH_MM / chartWidthMm,
    availableHeightMm / chartHeightMm,
  );
  if (scale <= 0.05) {
    layout.classList.remove("is-measuring");
    return;
  }

  const fittedWidthMm = chartWidthMm * scale;
  wrap.style.width = `${fittedWidthMm}mm`;
  wrap.style.height = `${chartHeightMm * scale}mm`;

  layout.classList.remove("is-measuring");

  // Match the on-screen table proportions in the printout.
  const screenCanvas = document.querySelector<HTMLElement>(".seating-canvas");
  const screenTable = document.querySelector<HTMLElement>(".table-node");
  const screenCanvasWidth = screenCanvas?.getBoundingClientRect().width ?? 0;
  const screenTableWidth = screenTable?.getBoundingClientRect().width ?? 0;
  if (screenCanvasWidth > 0 && screenTableWidth > 0) {
    const screenRatio = screenTableWidth / screenCanvasWidth;
    layout.style.setProperty(
      "--print-node-scale",
      String((screenRatio * fittedWidthMm) / PRINT_TABLE_BASE_MM),
    );
  } else {
    layout.style.removeProperty("--print-node-scale");
  }
}
