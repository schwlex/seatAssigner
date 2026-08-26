import { useRef } from "react";

type HeaderProps = {
  eventName: string;
  saveState: string;
  onEventNameChange: (name: string) => void;
  onNew: () => void;
  onOpen: (file: File) => void;
  onSave: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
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
}: HeaderProps) {
  const projectInputRef = useRef<HTMLInputElement>(null);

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
        <button className="button button-secondary" type="button" onClick={onExportCsv}>
          Export CSV
        </button>
        <button className="button button-primary" type="button" onClick={onPrint}>
          Print
        </button>
      </div>
    </header>
  );
}
