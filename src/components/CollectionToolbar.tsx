import React, { useState } from "react";
import {
  ArrowDownUp,
  Bookmark,
  BookmarkPlus,
  CheckSquare,
  Columns,
  FolderKanban,
  Grid,
  LayoutGrid,
  List,
  Rows3,
  Table2,
  Trash2,
} from "lucide-react";
import type {
  CollectionViewMode,
  CollectionViewPrefs,
  SavedView,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";

export interface ToolbarOption {
  value: string;
  label: string;
}

interface CollectionToolbarProps {
  prefs: CollectionViewPrefs;
  onChangePrefs: (next: CollectionViewPrefs) => void;
  groupOptions: ToolbarOption[];
  sortOptions: ToolbarOption[];
  columnOptions: ToolbarOption[];
  savedViews: SavedView[];
  onApplySavedView: (sv: SavedView) => void;
  onSaveCurrentView: (name: string) => Promise<void>;
  onDeleteSavedView: (id: number) => Promise<void>;
  onExpandAllGroups?: () => void;
  onCollapseAllGroups?: () => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedCount: number;
  totalCount: number;
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  strings: UIStrings["collectionViews"];
}

export const CollectionToolbar: React.FC<CollectionToolbarProps> = ({
  prefs,
  onChangePrefs,
  groupOptions,
  sortOptions,
  columnOptions,
  savedViews,
  onApplySavedView,
  onSaveCurrentView,
  onDeleteSavedView,
  onExpandAllGroups,
  onCollapseAllGroups,
  selectionMode,
  onToggleSelectionMode,
  selectedCount,
  totalCount,
  onSelectAll,
  onClearSelection,
  strings,
}) => {
  const [colsOpen, setColsOpen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [newViewName, setNewViewName] = useState("");
  const [savingView, setSavingView] = useState(false);

  const viewModes: Array<{
    id: CollectionViewMode;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: "list", label: strings.modeList, icon: List },
    { id: "cards", label: strings.modeCards, icon: LayoutGrid },
    { id: "grid", label: strings.modeGrid, icon: Grid },
    { id: "table_responsive", label: strings.modeTableResponsive, icon: Table2 },
    { id: "table_compact", label: strings.modeTableCompact, icon: Rows3 },
  ];

  const isTableMode =
    prefs.viewMode === "table_responsive" || prefs.viewMode === "table_compact";

  const toggleColumn = (colKey: string) => {
    const exists = prefs.visibleColumns.includes(colKey);
    const nextCols = exists
      ? prefs.visibleColumns.filter((c) => c !== colKey)
      : [...prefs.visibleColumns, colKey];
    if (nextCols.length === 0) return;
    onChangePrefs({ ...prefs, visibleColumns: nextCols });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 dark:border-slate-800 dark:bg-slate-900 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* 5 View Mode Switcher */}
        <div
          role="group"
          aria-label={strings.viewModeLabel}
          className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950"
        >
          {viewModes.map((m) => {
            const Icon = m.icon;
            const active = prefs.viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangePrefs({ ...prefs, viewMode: m.id })}
                title={m.label}
                aria-pressed={active}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? "bg-white text-sky-700 shadow-2xs dark:bg-slate-800 dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* GroupBy + SortBy + Columns + Saved Views + Multi-select */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Group By */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950">
            <FolderKanban className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            <span className="hidden sm:inline text-[11px] font-medium text-slate-500">
              {strings.groupByLabel}:
            </span>
            <select
              value={prefs.groupBy}
              onChange={(e) =>
                onChangePrefs({ ...prefs, groupBy: e.target.value, collapsedGroups: [] })
              }
              aria-label={strings.groupByLabel}
              className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none dark:text-slate-200"
            >
              {groupOptions.map((o) => (
                <option key={o.value} value={o.value} className="dark:bg-slate-900">
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {prefs.groupBy !== "none" && (onExpandAllGroups || onCollapseAllGroups) && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
              {onExpandAllGroups && (
                <button
                  type="button"
                  onClick={onExpandAllGroups}
                  className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {strings.expandAllBtn}
                </button>
              )}
              {onCollapseAllGroups && (
                <button
                  type="button"
                  onClick={onCollapseAllGroups}
                  className="border-l border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {strings.collapseAllBtn}
                </button>
              )}
            </div>
          )}

          {/* Sort By + Direction */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950">
            <select
              value={prefs.sortBy}
              onChange={(e) => onChangePrefs({ ...prefs, sortBy: e.target.value })}
              aria-label={strings.sortByLabel}
              className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none dark:text-slate-200"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value} className="dark:bg-slate-900">
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                onChangePrefs({
                  ...prefs,
                  sortDir: prefs.sortDir === "asc" ? "desc" : "asc",
                })
              }
              title={prefs.sortDir === "asc" ? "ASC" : "DESC"}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 cursor-pointer dark:hover:bg-slate-800"
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Table Column Visibility Selector */}
          {isTableMode && columnOptions.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setColsOpen((v) => !v);
                  setViewsOpen(false);
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  colsOpen
                    ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                }`}
              >
                <Columns className="h-3.5 w-3.5" />
                <span>{strings.columnsBtn}</span>
              </button>
              {colsOpen && (
                <div className="absolute left-0 right-auto sm:left-auto sm:right-0 z-30 mt-1.5 w-48 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900 space-y-1">
                  {columnOptions.map((col) => (
                    <label
                      key={col.value}
                      className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={prefs.visibleColumns.includes(col.value)}
                        onChange={() => toggleColumn(col.value)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-sky-700"
                      />
                      <span>{col.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Saved Views Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setViewsOpen((v) => !v);
                setColsOpen(false);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                viewsOpen
                  ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{strings.savedViewsBtn}</span>
              {savedViews.length > 0 && (
                <span className="font-mono text-[10px] tabular-nums opacity-75">
                  ({savedViews.length})
                </span>
              )}
            </button>
            {viewsOpen && (
              <div className="absolute left-0 right-auto sm:left-auto sm:right-0 z-30 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {strings.savedViewsBtn}
                </div>
                {savedViews.length === 0 ? (
                  <p className="text-[11px] text-slate-400">{strings.noSavedViews}</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {savedViews.map((sv) => (
                      <div
                        key={sv.id}
                        className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-100 bg-slate-50 px-2 py-1 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onApplySavedView(sv);
                            setViewsOpen(false);
                          }}
                          className="flex-1 truncate text-left text-xs font-medium text-slate-800 hover:text-sky-700 cursor-pointer dark:text-slate-200"
                        >
                          {sv.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteSavedView(sv.id)}
                          aria-label="Delete saved view"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newViewName.trim() || savingView) return;
                    setSavingView(true);
                    void (async () => {
                      try {
                        await onSaveCurrentView(newViewName.trim());
                        setNewViewName("");
                      } finally {
                        setSavingView(false);
                      }
                    })();
                  }}
                  className="flex items-center gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-800"
                >
                  <input
                    type="text"
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder={strings.saveViewPlaceholder}
                    className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={!newViewName.trim() || savingView}
                    title={strings.saveViewBtn}
                    className="inline-flex items-center justify-center rounded-md bg-sky-700 p-1.5 text-white hover:bg-sky-800 disabled:opacity-40 cursor-pointer"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Multi-Select Toggle */}
          <button
            type="button"
            onClick={onToggleSelectionMode}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              selectionMode
                ? "border-sky-600 bg-sky-700 text-white dark:bg-sky-600"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{strings.selectBtn}</span>
          </button>
        </div>
      </div>

      {selectionMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
          <span className="font-mono font-semibold tabular-nums text-sky-800 dark:text-sky-300">
            {selectedCount} / {totalCount} {strings.selectedCountLabel}
          </span>
          <div className="flex items-center gap-2">
            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                className="font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
              >
                {strings.selectAllBtn}
              </button>
            )}
            {onClearSelection && selectedCount > 0 && (
              <button
                type="button"
                onClick={onClearSelection}
                className="font-medium text-slate-500 hover:underline cursor-pointer dark:text-slate-400"
              >
                {strings.clearSelectionBtn}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
