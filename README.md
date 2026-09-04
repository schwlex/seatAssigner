# Seating Chart

A local, browser-only tool for arranging event guests at tables and exact seats.

Use **New** or **Open** to keep multiple seating projects open in tabs. Open tabs are restored automatically on the same browser. Closing a populated tab removes it from the local workspace, so download a project file first when you need a separate backup.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Guest lists must be CSV files containing a `Name` or `Full Name` column. All project data stays in the browser unless you explicitly download a `.seating.json` project file.

Use the **Export** menu to share or hand out the chart:
- **Assignments CSV** downloads the current guest-to-table assignments as `Name` and `Table` columns. Unassigned guests remain in the export and are labeled `Unassigned`.
- **Printable PDF** opens the browser's print dialog with the full seating-chart handout, which you can print or save as a PDF.
- **Printable Checklist** prints the guest checklist (searchable and sortable by name or table from the Checklist view, where guests can be checked off as they arrive).
- **Guest list link** copies a link that opens this page with the current guest list pre-loaded — send it to someone and their browser opens with the list ready.

To make the app available to other devices on the same Wi-Fi network:

```bash
npm run host
```

Open the network URL printed by Vite from the other device. CSV headers may be `Name`, `name`, or `Full Name`; underscore and hyphen variants are also accepted.

## Checks

```bash
npm run lint
npm test
npm run build
npm run test:e2e
```

