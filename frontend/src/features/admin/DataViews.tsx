import { useState, type ReactNode } from "react";

import { useCurrentLocale } from "../../i18n/LocaleContext";

export type AdminViewMode = "table" | "grid";

function readPreferredView(key: string): AdminViewMode {
  const stored = globalThis.localStorage?.getItem?.(key);
  return stored === "grid" ? "grid" : "table";
}

export function DataViews<T>({
  section,
  items,
  keyFor,
  columns,
  renderCells,
  renderCard,
  empty,
}: {
  section: string;
  items: T[];
  keyFor: (item: T) => string | number;
  columns: string[];
  renderCells: (item: T) => ReactNode[];
  renderCard: (item: T) => ReactNode;
  empty: ReactNode;
}) {
  const storageKey = "incas.admin.view." + section;
  const [view, setView] = useState<AdminViewMode>(() => readPreferredView(storageKey));
  const de = useCurrentLocale() === "de";
  const chooseView = (next: AdminViewMode) => {
    globalThis.localStorage?.setItem?.(storageKey, next);
    setView(next);
  };
  const labels = de ? { table: "Tabelle", grid: "Karten" } : { table: "Table", grid: "Cards" };
  return (
    <>
      <div className="view-switcher" role="group" aria-label={de ? "Ansicht" : "View mode"}>
        {(["table", "grid"] as const).map((mode) => <button key={mode} type="button" className={`btn btn-sm ${view === mode ? "btn-primary" : "btn-ghost"}`} aria-pressed={view === mode} onClick={() => chooseView(mode)}>{labels[mode]}</button>)}
      </div>
      {!items.length ? <div className="state-box">{empty}</div> : view === "table" ? (
        <div className="table-wrap"><table className="data-table"><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{items.map((item) => <tr key={keyFor(item)}>{renderCells(item).map((cell, index) => <td key={columns[index] ?? index}>{cell}</td>)}</tr>)}</tbody></table></div>
      ) : (
        <div className={`admin-data-${view}`}>{items.map((item) => <article key={keyFor(item)} className="card">{renderCard(item)}</article>)}</div>
      )}
    </>
  );
}
