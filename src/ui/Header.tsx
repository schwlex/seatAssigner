import { useEffect, useRef, useState } from "react";

type HeaderProps = {
  eventName: string;
  saveState: string;
  onEventNameChange: (name: string) => void;
  onNew: () => void;
  onOpen: (file: File) => void;
  onSave: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
  onPrintChecklist: () => void;
  onShareGuests: () => void;
};

export function Header({
  eventName,
  saveState,
  onEventNameChange,
  onNew,
  onOpen,
  onSave,
  onExportCsv,
  onPrint,
  onPrintChecklist,
  onShareGuests,
}: HeaderProps) {
  const projectInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (!exportOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!exportMenuRef.current?.contains(event.target as Node)) setExportOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportOpen]);

  const runExport = (action: () => void) => {
    setExportOpen(false);
    action();
  };

  return (
    <header className="app-header screen-only">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div>
          <p className="eyebrow">Seating chart</p>
          <input
            className="event-name-input"
            aria-label="Event name"
            value={eventName}
            onChange={(event) => onEventNameChange(event.target.value)}
            onBlur={(event) => {
              if (!event.target.value.trim()) onEventNameChange("Untitled event");
            }}
          />
        </div>
      </div>

      <div className="header-actions">
        <span className="save-state">{saveState}</span>
        <button className="button button-quiet" type="button" onClick={onNew}>
          New
        </button>
        <button
          className="button button-quiet"
          type="button"
          onClick={() => projectInputRef.current?.click()}
        >
          Open
        </button>
        <input
          ref={projectInputRef}
          className="visually-hidden"
          type="file"
          accept="application/json,.json"
          aria-label="Open seating project"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onOpen(file);
            event.target.value = "";
          }}
        />
        <button className="button button-secondary" type="button" onClick={onSave}>
          Save project
        </button>
        <div className="export-control" ref={exportMenuRef}>
          <button
            className="button button-primary"
            type="button"
            aria-haspopup="menu"
            aria-expanded={exportOpen}
            onClick={() => setExportOpen((open) => !open)}
          >
            Export<span className="export-caret" aria-hidden="true">▾</span>
          </button>
          {exportOpen ? (
            <div className="export-menu" role="menu" aria-label="Export options">
              <button type="button" role="menuitem" onClick={() => runExport(onPrint)}>
                <span className="export-option-title">Printable PDF</span>
                <span className="export-option-hint">
                  Seating chart handout — opens the print dialog (save as PDF)
                </span>
              </button>
              <button type="button" role="menuitem" onClick={() => runExport(onPrintChecklist)}>
                <span className="export-option-title">Printable Checklist</span>
                <span className="export-option-hint">
                  Arrival checklist with check boxes — opens the print dialog (save as PDF)
                </span>
              </button>
              <button type="button" role="menuitem" onClick={() => runExport(onExportCsv)}>
                <span className="export-option-title">Assignments CSV</span>
                <span className="export-option-hint">
                  Guest-to-table list for spreadsheets
                </span>
              </button>
              <button type="button" role="menuitem" onClick={() => runExport(onShareGuests)}>
                <span className="export-option-title">Guest list link</span>
                <span className="export-option-hint">
                  Copy a link that opens this page with the guest list pre-loaded
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
