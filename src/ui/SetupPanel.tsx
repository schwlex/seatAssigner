import type { ChangeEvent } from "react";

import type { BackgroundImage, TableShape } from "../domain/project";

type SetupPanelProps = {
  backgroundImage?: BackgroundImage;
  tableCount: number;
  tableCapacity: number;
  tableShapes: readonly TableShape[];
  hasGuests: boolean;
  hasTables: boolean;
  onCsvSelected: (file: File) => void;
  onImageSelected: (file: File) => void;
  onRemoveImage: () => void;
  onTableCountChange: (count: number) => void;
  onCapacityChange: (capacity: number) => void;
  onShapeToggle: (shape: TableShape) => void;
  onCreateLayout: () => void;
};

export function SetupPanel({
  backgroundImage,
  tableCount,
  tableCapacity,
  tableShapes,
  hasGuests,
  hasTables,
  onCsvSelected,
  onImageSelected,
  onRemoveImage,
  onTableCountChange,
  onCapacityChange,
  onShapeToggle,
  onCreateLayout,
}: SetupPanelProps) {
  const readFile = (event: ChangeEvent<HTMLInputElement>, callback: (file: File) => void) => {
    const file = event.target.files?.[0];
    if (file) callback(file);
    event.target.value = "";
  };

  return (
    <details className="setup-panel" open={!hasGuests || !hasTables}>
      <summary>
        <span>Set up your chart</span>
        <span className="setup-summary">Guests, room image, and tables</span>
      </summary>

      <div className="setup-content">
        <section className="setup-section">
          <div className="section-number" aria-hidden="true">1</div>
          <div className="setup-section-body">
            <h2>Guest list</h2>
            <p>Choose a CSV with a “Name” or “Full Name” column.</p>
            <label className="file-button">
              <span>{hasGuests ? "Replace guest CSV" : "Choose guest CSV"}</span>
              <input
                type="file"
                accept="text/csv,.csv"
                onChange={(event) => readFile(event, onCsvSelected)}
              />
            </label>
          </div>
        </section>

        <section className="setup-section">
          <div className="section-number" aria-hidden="true">2</div>
          <div className="setup-section-body">
            <h2>Room image <span className="optional">Optional</span></h2>
            <p>Use a floor plan or venue image as the background.</p>
            <div className="inline-actions">
              <label className="file-button">
                <span>{backgroundImage ? "Replace image" : "Choose image"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => readFile(event, onImageSelected)}
                />
              </label>
              {backgroundImage ? (
                <button className="text-button" type="button" onClick={onRemoveImage}>
                  Remove
                </button>
              ) : null}
            </div>
            {backgroundImage ? <p className="file-name">{backgroundImage.name}</p> : null}
          </div>
        </section>

        <section className="setup-section setup-section-tables">
          <div className="section-number" aria-hidden="true">3</div>
          <div className="setup-section-body">
            <h2>Tables</h2>
            <div className="compact-fields">
              <label>
                <span>Tables</span>
                <input
                  type="number"
                  min="1"
                  value={tableCount}
                  onChange={(event) => onTableCountChange(Number(event.target.value))}
                />
              </label>
              <label>
                <span>Seats each</span>
                <input
                  type="number"
                  min="1"
                  value={tableCapacity}
                  onChange={(event) => onCapacityChange(Number(event.target.value))}
                />
              </label>
              <div className="shape-field">
                <span>Shapes</span>
                <div className="table-shape-options" role="group" aria-label="Table shapes">
                  <button
                    type="button"
                    aria-pressed={tableShapes.includes("round")}
                    onClick={() => onShapeToggle("round")}
                  >
                    Round
                  </button>
                  <button
                    type="button"
                    aria-pressed={tableShapes.includes("rectangle")}
                    onClick={() => onShapeToggle("rectangle")}
                  >
                    Rectangle
                  </button>
                </div>
              </div>
            </div>
            <button className="button button-primary create-layout-button" type="button" onClick={onCreateLayout}>
              {hasTables ? "Replace table layout" : "Create table layout"}
            </button>
          </div>
        </section>
      </div>
    </details>
  );
}
