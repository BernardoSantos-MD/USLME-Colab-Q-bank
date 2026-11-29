import React, { useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Clock,
  FileText,
  Layers,
  Loader2,
  MessageSquare,
  Play,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import type { DraftEntityType, DraftRecord, DraftStatus } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import type { AutosaveIndicatorState } from "../hooks/useAutosaveDraft";
import {
  deleteDraft,
  listDrafts,
  setDraftStatus,
} from "../db/extendedDb";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "../utils/timezone";

export const AutosaveStatusBadge: React.FC<{
  enabled: boolean;
  state: AutosaveIndicatorState;
  lastSavedAt?: string;
  timezone?: string;
  strings: UIStrings["drafts"];
}> = ({ enabled, state, lastSavedAt, timezone, strings }) => {
  if (!enabled) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
        <span>{strings.autosaveDisabledBadge}</span>
      </span>
    );
  }
  if (state === "editing") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
        <Clock className="h-3 w-3" />
        <span>{strings.statusEditing}</span>
      </span>
    );
  }
  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-400">
        <Loader2 className="h-3 w-3 animate-spin" />
        <span>{strings.statusSaving}</span>
      </span>
    );
  }
  if (state === "saved") {
    const hhmm = lastSavedAt
      ? formatDateTimeInTimezone(lastSavedAt, timezone || getConfiguredTimezone(), {
          timeOnly: true,
        })
      : "";
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <Check className="h-3 w-3" />
        <span>
          {strings.statusSaved}
          {hhmm ? ` · ${hhmm}` : ""}
        </span>
      </span>
    );
  }
  return null;
};

interface DraftsDrawerModalProps {
  open: boolean;
  onClose: () => void;
  onResumeDraft: (draft: DraftRecord) => void;
  onDraftsUpdated?: () => void;
  initialFilter?: DraftEntityType | "all";
  timezone?: string;
  strings: UIStrings["drafts"];
}

export const DraftsDrawerModal: React.FC<DraftsDrawerModalProps> = ({
  open,
  onClose,
  onResumeDraft,
  onDraftsUpdated,
  initialFilter = "all",
  timezone,
  strings,
}) => {
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [statusTab, setStatusTab] = useState<DraftStatus>("active");
  const [entityFilter, setEntityFilter] = useState<DraftEntityType | "all">(
    initialFilter
  );
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const list = await listDrafts(
        entityFilter === "all" ? undefined : entityFilter,
        statusTab
      );
      setDrafts(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setEntityFilter(initialFilter);
    }
  }, [open, initialFilter]);

  useEffect(() => {
    if (open) {
      void reload();
    }
  }, [open, statusTab, entityFilter]);

  if (!open) return null;

  const entityBadge = (type: DraftEntityType) => {
    if (type === "question") {
      return {
        label: strings.typeQuestion,
        icon: Stethoscope,
        cls: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
      };
    }
    if (type === "flashcard") {
      return {
        label: strings.typeFlashcard,
        icon: Layers,
        cls: "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
      };
    }
    if (type === "note") {
      return {
        label: strings.typeNote,
        icon: FileText,
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
      };
    }
    return {
      label: strings.typeComment,
      icon: MessageSquare,
      cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.drawerTitle}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.drawerTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {strings.drawerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStatusTab("active")}
              className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                statusTab === "active"
                  ? "bg-sky-700 text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {strings.tabActive}
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("archived")}
              className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                statusTab === "archived"
                  ? "bg-sky-700 text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {strings.tabArchived}
            </button>
          </div>

          <select
            value={entityFilter}
            onChange={(e) =>
              setEntityFilter(e.target.value as DraftEntityType | "all")
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{strings.filterAllTypes}</option>
            <option value="question">{strings.typeQuestion}</option>
            <option value="note">{strings.typeNote}</option>
            <option value="flashcard">{strings.typeFlashcard}</option>
            <option value="comment">{strings.typeComment}</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              <span>...</span>
            </div>
          ) : drafts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {strings.emptyState}
            </div>
          ) : (
            drafts.map((d) => {
              const badge = entityBadge(d.entityType);
              const Icon = badge.icon;
              return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{badge.label}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {formatDateTimeInTimezone(
                          d.updatedAt,
                          timezone || getConfiguredTimezone()
                        )}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 truncate dark:text-slate-100">
                      {d.titlePreview || strings.untitledDraft}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onResumeDraft(d);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                    >
                      <Play className="h-3 w-3" />
                      <span>{strings.resumeBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          await setDraftStatus(
                            d.id,
                            d.status === "active" ? "archived" : "active"
                          );
                          await reload();
                          onDraftsUpdated?.();
                        })();
                      }}
                      title={
                        d.status === "active"
                          ? strings.archiveBtn
                          : strings.unarchiveBtn
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      {d.status === "active" ? (
                        <>
                          <Archive className="h-3 w-3" />
                          <span>{strings.archiveBtn}</span>
                        </>
                      ) : (
                        <>
                          <ArchiveRestore className="h-3 w-3" />
                          <span>{strings.unarchiveBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          await deleteDraft(d.id);
                          await reload();
                          onDraftsUpdated?.();
                        })();
                      }}
                      title={strings.deleteBtn}
                      aria-label={strings.deleteBtn}
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
