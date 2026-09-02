# Seating Chart

A local, browser-only tool for arranging event guests at tables and exact seats.

Use **New** or **Open** to keep multiple seating projects open in tabs. Open tabs are restored automatically on the same browser. Closing a populated tab removes it from the local workspace, so download a project file first when you need a separate backup.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Guest lists must be CSV files containing a `Name` or `Full Name` column. All project data stays in the browser unless you explicitly download a `.seating.json` project file.

Use **Export CSV** to download the current guest-to-table assignments as `Name` and `Table` columns. Unassigned guests remain in the export and are labeled `Unassigned`.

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

