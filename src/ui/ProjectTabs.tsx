import { useEffect, useRef, type KeyboardEvent } from "react";

import type { ProjectTab } from "../domain/workspace";

type ProjectTabsProps = {
  tabs: ProjectTab[];
  activeTabId: string;
  onSelect: (tabId: string) => void;
  onClose: (tabId: string) => void;
};

function tabName(tab: ProjectTab): string {
  return tab.project.eventName.trim() || "Untitled event";
}

export function ProjectTabs({ tabs, activeTabId, onSelect, onClose }: ProjectTabsProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = tabs.findIndex((tab) => tab.id === activeTabId);

  useEffect(() => {
    tabRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [activeIndex]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    onSelect(tabs[nextIndex]!.id);
    window.requestAnimationFrame(() => tabRefs.current[nextIndex]?.focus());
  };

  return (
    <nav className="project-tabs-bar screen-only" aria-label="Open projects">
      <div className="project-tab-list" role="tablist" aria-label="Open seating projects">
        {tabs.map((tab, index) => {
          const name = tabName(tab);
          const isActive = tab.id === activeTabId;
          return (
            <div className={`project-tab${isActive ? " is-active" : ""}`} key={tab.id}>
              <button
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                id={`tab-${tab.id}`}
                className="project-tab-button"
                type="button"
                role="tab"
                aria-controls="project-workspace"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                title={name}
                onClick={() => onSelect(tab.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                {name}
              </button>
              {tabs.length > 1 ? (
                <button
                  className="project-tab-close"
                  type="button"
                  aria-label={`Close ${name}`}
                  onClick={() => onClose(tab.id)}
                >
                  ×
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
