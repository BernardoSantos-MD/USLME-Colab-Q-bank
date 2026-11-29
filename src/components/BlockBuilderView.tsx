import React, { useState, useEffect } from "react";
import {
  Play,
  Trash2,
  CheckCircle2,
  Clock,
  FileDown,
  FolderKanban,
  Plus,
  Pencil,
  Sparkles,
  Square,
  QrCode,
  X,
} from "lucide-react";
import type {
  Block,
  BlockFilters,
  BlockMode,
  ErrorReason,
  FolderColorToken,
  FolderMatchMode,
  FolderScope,
  SimilarityFolder,
  StudyActivityView,
  StudyCheckinMethod,
  StudyPhase,
  StudySession,
  StudyStation,
  Tag,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { filterQuestionsForBlock } from "../db/sqlite";

interface BlockBuilderViewProps {
  tags: Tag[];
  blocks: Block[];
  similarityFolders?: SimilarityFolder[];
  folderStats?: Record<
    number,
    { questionCount: number; noteCount: number; accuracyPct: number | null }
  >;
  activeStudySession?: StudySession | null;
  checkinElapsedSec?: number;
  studyStations?: StudyStation[];
  strings: UIStrings;
  initialSubTab?: "builder" | "history";
  initialFolderId?: number | null;
  onSubTabChange?: (tab: "builder" | "history") => void;
  onCreateBlock: (
    name: string,
    mode: BlockMode,
    count: number,
    filters: BlockFilters,
    shuffle: boolean
  ) => Promise<void>;
  onOpenBlock: (blockId: number) => Promise<void>;
  onDeleteBlock: (blockId: number) => Promise<void>;
  onExportBlockPdf?: (blockId: number) => Promise<void>;
  onCheckIn?: (input: {
    stationId?: number | null;
    stationLabel: string;
    method: StudyCheckinMethod;
    activityView: StudyActivityView;
    notes?: string;
    folderId?: number | null;
    plannedGoalCount?: number;
    studyPhase?: StudyPhase;
  }) => Promise<void>;
  onCheckOut?: (sessionId: number, notes?: string) => Promise<void>;
  onOpenCheckinModal?: () => void;
  onSaveSimilarityFolder?: (input: {
    id?: number;
    name: string;
    description?: string;
    scope?: FolderScope;
    phase?: StudyPhase;
    colorToken?: FolderColorToken;
    matchMode?: FolderMatchMode;
    tagIds?: number[];
  }) => Promise<void>;
  onDeleteSimilarityFolder?: (id: number) => Promise<void>;
  onSeedSimilarityPresets?: () => Promise<void>;
}

const ERROR_REASONS: ErrorReason[] = [
  "Falta de conhecimento",
  "Leitura apressada",
  "Barreira do idioma",
  "Troca na última hora",
  "Interpretação da pergunta",
];

const FOLDER_COLOR_SWATCH: Record<FolderColorToken, string> = {
  sky: "bg-sky-600",
  emerald: "bg-emerald-600",
  amber: "bg-amber-500",
  rose: "bg-rose-600",
  indigo: "bg-indigo-600",
  violet: "bg-violet-600",
  slate: "bg-slate-600",
};

function formatDurationClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
    rem
  ).padStart(2, "0")}`;
}

export const BlockBuilderView: React.FC<BlockBuilderViewProps> = ({
  tags,
  blocks,
  similarityFolders = [],
  folderStats = {},
  activeStudySession = null,
  checkinElapsedSec = 0,
  studyStations = [],
  strings,
  initialSubTab = "builder",
  initialFolderId = null,
  onSubTabChange,
  onCreateBlock,
  onOpenBlock,
  onDeleteBlock,
  onExportBlockPdf,
  onCheckIn,
  onCheckOut,
  onOpenCheckinModal,
  onSaveSimilarityFolder,
  onDeleteSimilarityFolder,
  onSeedSimilarityPresets,
}) => {
  const [mobileTab, setMobileTab] = useState<"builder" | "folders" | "history">(
    initialSubTab
  );
  const [name, setName] = useState("");
  const [mode, setMode] = useState<BlockMode>("tutor");
  const [count, setCount] = useState<number>(40);
  const [shuffle, setShuffle] = useState(true);
  const [filters, setFilters] = useState<BlockFilters>({
    step: "ALL",
    tagIds: [],
    status: "all",
    errorReason: "ALL",
    search: "",
    folderId: initialFolderId ?? undefined,
  });

  useEffect(() => {
    if (initialFolderId) {
      setFilters((prev) => ({ ...prev, folderId: initialFolderId }));
    }
  }, [initialFolderId]);

  const [matchingCount, setMatchingCount] = useState<number>(0);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Embedded Live Check-In Station controls
  const [stationId, setStationId] = useState<number | null>(
    studyStations[0]?.id ?? null
  );
  const [checkinFolderId, setCheckinFolderId] = useState<number | "">("");
  const [checkinGoal, setCheckinGoal] = useState<number>(40);
  const [checkinBusy, setCheckinBusy] = useState(false);

  // Similarity Folder Editor State
  const [folderEditorOpen, setFolderEditorOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<number | undefined>();
  const [folderName, setFolderName] = useState("");
  const [folderDesc, setFolderDesc] = useState("");
  const [folderScope, setFolderScope] = useState<FolderScope>("both");
  const [folderPhase, setFolderPhase] = useState<StudyPhase>("consolidation");
  const [folderColor, setFolderColor] = useState<FolderColorToken>("sky");
  const [folderMatchMode, setFolderMatchMode] =
    useState<FolderMatchMode>("any_tag");
  const [folderTagIds, setFolderTagIds] = useState<number[]>([]);
  const [savingFolder, setSavingFolder] = useState(false);
  const [seedingPresets, setSeedingPresets] = useState(false);

  useEffect(() => {
    if (
      studyStations.length > 0 &&
      !studyStations.some((s) => s.id === stationId)
    ) {
      setStationId(studyStations[0].id);
    }
  }, [studyStations, stationId]);

  useEffect(() => {
    let active = true;
    void filterQuestionsForBlock(filters).then((matched) => {
      if (active) setMatchingCount(matched.length);
    });
    return () => {
      active = false;
    };
  }, [filters, similarityFolders]);

  const toggleTag = (id: number) => {
    setFilters((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(id)
        ? prev.tagIds.filter((x) => x !== id)
        : [...prev.tagIds, id],
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (matchingCount === 0) {
      setErrorMsg(strings.bank.emptyTitle);
      return;
    }
    setCreating(true);
    try {
      const actualCount = Math.max(1, Math.min(count, matchingCount));
      const folderNameMatch = filters.folderId
        ? similarityFolders.find((f) => f.id === filters.folderId)?.name
        : undefined;
      const defaultName =
        name.trim() ||
        `${folderNameMatch || (filters.step === "ALL" ? "Mixed" : filters.step)} (${actualCount}Q)`;
      await onCreateBlock(defaultName, mode, count, filters, shuffle);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create block."
      );
    } finally {
      setCreating(false);
    }
  };

  const switchMobileTab = (next: "builder" | "folders" | "history") => {
    setMobileTab(next);
    if (next === "builder" || next === "history") {
      onSubTabChange?.(next);
    }
  };

  const openNewFolderEditor = () => {
    setEditingFolderId(undefined);
    setFolderName("");
    setFolderDesc("");
    setFolderScope("both");
    setFolderPhase("consolidation");
    setFolderColor("sky");
    setFolderMatchMode("any_tag");
    setFolderTagIds([]);
    setFolderEditorOpen(true);
  };

  const openEditFolder = (f: SimilarityFolder) => {
    setEditingFolderId(f.id);
    setFolderName(f.name);
    setFolderDesc(f.description);
    setFolderScope(f.scope);
    setFolderPhase(f.phase);
    setFolderColor(f.colorToken);
    setFolderMatchMode(f.matchMode);
    setFolderTagIds([...(f.tagIds ?? f.tags.map((t) => t.id))]);
    setFolderEditorOpen(true);
  };

  const handleSaveFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveSimilarityFolder || !folderName.trim()) return;
    setSavingFolder(true);
    try {
      await onSaveSimilarityFolder({
        id: editingFolderId,
        name: folderName.trim(),
        description: folderDesc.trim(),
        scope: folderScope,
        phase: folderPhase,
        colorToken: folderColor,
        matchMode: folderMatchMode,
        tagIds: folderTagIds,
      });
      setFolderEditorOpen(false);
    } finally {
      setSavingFolder(false);
    }
  };

  const handleToggleCheckinInline = async () => {
    if (!onCheckIn || !onCheckOut) return;
    setCheckinBusy(true);
    try {
      if (activeStudySession) {
        await onCheckOut(activeStudySession.id);
      } else {
        const st =
          studyStations.find((s) => s.id === stationId) ?? studyStations[0];
        await onCheckIn({
          stationId: st?.id ?? null,
          stationLabel: st?.label || "Study Desk",
          method: "button",
          activityView: "blocks",
          folderId: checkinFolderId === "" ? null : checkinFolderId,
          plannedGoalCount: checkinGoal > 0 ? checkinGoal : 0,
        });
      }
    } finally {
      setCheckinBusy(false);
    }
  };

  const phaseLabel = (p: StudyPhase) => {
    if (p === "consolidation") return strings.planner.phase1Label;
    if (p === "dedicated") return strings.planner.phase2Label;
    return strings.planner.phase3Label;
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-6 lg:px-8 space-y-5 sm:space-y-6">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance dark:text-slate-100">
          {strings.planner.navTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {strings.planner.subtitle}
        </p>
      </div>

      {/* Embedded Live Study Check-In Station */}
      {(onCheckIn || onOpenCheckinModal) && (
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <div className="flex items-center gap-2">
                <Clock
                  className={`h-4 w-4 shrink-0 ${
                    activeStudySession
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-sky-700 dark:text-sky-400"
                  }`}
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {strings.planner.checkinStationTitle}
                </span>
              </div>
              <span className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {activeStudySession
                  ? formatDurationClock(checkinElapsedSec)
                  : "00:00:00"}
              </span>
              {activeStudySession && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {activeStudySession.stationLabel}
                  {activeStudySession.plannedGoalCount
                    ? ` · Goal: ${activeStudySession.plannedGoalCount}Q`
                    : ""}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!activeStudySession && studyStations.length > 0 && (
                <select
                  value={stationId ?? ""}
                  onChange={(e) => setStationId(Number(e.target.value))}
                  aria-label={strings.checkin.stationLabel}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  {studyStations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              )}

              {!activeStudySession && similarityFolders.length > 0 && (
                <select
                  value={checkinFolderId}
                  onChange={(e) =>
                    setCheckinFolderId(
                      e.target.value ? Number(e.target.value) : ""
                    )
                  }
                  aria-label={strings.planner.activeFolderLabel}
                  className="max-w-[190px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="">{strings.planner.allFoldersChip}</option>
                  {similarityFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}

              {!activeStudySession && (
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={checkinGoal}
                  onChange={(e) =>
                    setCheckinGoal(Math.max(0, Number(e.target.value) || 0))
                  }
                  title={strings.planner.goalCountLabel}
                  aria-label={strings.planner.goalCountLabel}
                  className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              )}

              {onCheckIn && onCheckOut && (
                <button
                  type="button"
                  disabled={checkinBusy}
                  onClick={() => void handleToggleCheckinInline()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    activeStudySession
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {activeStudySession ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  <span>
                    {activeStudySession
                      ? strings.checkin.checkOutBtn
                      : strings.checkin.checkInBtn}
                  </span>
                </button>
              )}

              {onOpenCheckinModal && (
                <button
                  type="button"
                  onClick={onOpenCheckinModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR / NFC</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Mobile Sub-tabs */}
      <div className="lg:hidden grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/90">
        <button
          type="button"
          onClick={() => switchMobileTab("builder")}
          className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "builder"
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {strings.blocks.builderTab}
        </button>
        <button
          type="button"
          onClick={() => switchMobileTab("folders")}
          className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "folders"
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {strings.planner.foldersTitle.split(" ")[0]}{" "}
          <span className="font-mono tabular-nums opacity-75">
            ({similarityFolders.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchMobileTab("history")}
          className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "history"
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {strings.blocks.historyTab}{" "}
          <span className="font-mono tabular-nums opacity-75">
            ({blocks.length})
          </span>
        </button>
      </div>

      {/* Similarity Folders Workbench */}
      {onSaveSimilarityFolder && (
        <section
          className={`${
            mobileTab === "folders" ? "block" : "hidden"
          } lg:block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.planner.foldersTitle}
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {strings.planner.foldersSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSeedSimilarityPresets && (
                <button
                  type="button"
                  disabled={seedingPresets}
                  onClick={() => {
                    setSeedingPresets(true);
                    void onSeedSimilarityPresets().finally(() =>
                      setSeedingPresets(false)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                  <span>{strings.planner.seedPresetsBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={openNewFolderEditor}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{strings.planner.newFolderBtn}</span>
              </button>
            </div>
          </div>

          {folderEditorOpen && (
            <form
              onSubmit={(e) => void handleSaveFolderSubmit(e)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {editingFolderId
                    ? strings.tagsManager.editBtn
                    : strings.planner.newFolderBtn}
                </span>
                <button
                  type="button"
                  onClick={() => setFolderEditorOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  required
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder={strings.planner.folderNamePlaceholder}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={folderDesc}
                  onChange={(e) => setFolderDesc(e.target.value)}
                  placeholder={strings.planner.folderDescPlaceholder}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <select
                  value={folderScope}
                  onChange={(e) => setFolderScope(e.target.value as FolderScope)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="both">{strings.planner.folderScopeAll}</option>
                  <option value="questions">{strings.planner.folderScopeQuestions}</option>
                  <option value="notes">{strings.planner.folderScopeNotes}</option>
                </select>
                <select
                  value={folderPhase}
                  onChange={(e) => setFolderPhase(e.target.value as StudyPhase)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="consolidation">{strings.planner.phase1Label}</option>
                  <option value="dedicated">{strings.planner.phase2Label}</option>
                  <option value="custom">{strings.planner.phase3Label}</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  {(Object.keys(FOLDER_COLOR_SWATCH) as FolderColorToken[]).map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFolderColor(c)}
                        aria-label={c}
                        className={`h-5 w-5 rounded-full cursor-pointer ${FOLDER_COLOR_SWATCH[c]} ${
                          folderColor === c
                            ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white"
                            : "opacity-70 hover:opacity-100"
                        }`}
                      />
                    )
                  )}
                </div>

                <select
                  value={folderMatchMode}
                  onChange={(e) =>
                    setFolderMatchMode(e.target.value as FolderMatchMode)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="any_tag">{strings.planner.folderMatchAny}</option>
                  <option value="all_tags">{strings.planner.folderMatchAll}</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {tags.map((t) => {
                  const selected = folderTagIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setFolderTagIds((prev) =>
                          prev.includes(t.id)
                            ? prev.filter((x) => x !== t.id)
                            : [...prev, t.id]
                        )
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        selected
                          ? "border-sky-700 bg-sky-700 text-white"
                          : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFolderEditorOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {strings.register.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingFolder || !folderName.trim()}
                  className="rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                >
                  {strings.planner.saveFolderBtn}
                </button>
              </div>
            </form>
          )}

          {similarityFolders.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {similarityFolders.map((f) => {
                const st = folderStats[f.id];
                const selectedInBuilder = filters.folderId === f.id;
                return (
                  <div
                    key={f.id}
                    className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-colors ${
                      selectedInBuilder
                        ? "border-sky-600 bg-sky-50/40 dark:border-sky-500 dark:bg-sky-950/30"
                        : "border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40"
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 rounded-sm shrink-0 ${
                              FOLDER_COLOR_SWATCH[f.colorToken] || "bg-sky-600"
                            }`}
                          />
                          <h3 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {f.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditFolder(f)}
                            aria-label="Edit folder"
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          {onDeleteSimilarityFolder && (
                            <button
                              type="button"
                              onClick={() => void onDeleteSimilarityFolder(f.id)}
                              aria-label="Delete folder"
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {f.description && (
                        <p className="line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {f.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{phaseLabel(f.phase)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {st?.questionCount ?? 0}Q · {st?.noteCount ?? 0}N
                        </span>
                        {st?.accuracyPct !== null && st?.accuracyPct !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                              {st.accuracyPct}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFilters((prev) => ({ ...prev, folderId: f.id }));
                        setName(f.name);
                        setMobileTab("builder");
                      }}
                      className="inline-flex w-fit items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                    >
                      <Play className="h-3 w-3" />
                      <span>{strings.planner.buildBlockFromFolder}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreate}
          className={`${
            mobileTab === "builder" ? "block" : "hidden"
          } lg:block min-w-0 lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5`}
        >
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Mode & Block Name */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.blocks.modeLabel}
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode("tutor")}
                  className={`min-h-[38px] rounded-md px-2 py-2 text-xs font-semibold transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    mode === "tutor"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {strings.blocks.tutorMode}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("timed")}
                  className={`min-h-[38px] rounded-md px-2 py-2 text-xs font-semibold transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    mode === "timed"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {strings.blocks.timedMode}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {mode === "tutor"
                  ? strings.blocks.tutorDesc
                  : strings.blocks.timedDesc}
              </p>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="block-name-input"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {strings.blocks.blockNameLabel}
              </label>
              <input
                id="block-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cardio & Renal — Incorrect"
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Similarity Folder Filter (when folders exist) */}
          {similarityFolders.length > 0 && (
            <div className="min-w-0">
              <label
                htmlFor="block-folder-select"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {strings.planner.activeFolderLabel}
              </label>
              <select
                id="block-folder-select"
                value={filters.folderId ?? ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    folderId: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">{strings.planner.allFoldersChip}</option>
                {similarityFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({folderStats[f.id]?.questionCount ?? 0}Q)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Step Filter */}
          <div className="min-w-0">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {strings.blocks.stepLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(["ALL", "Step 1", "Step 2 CK", "Step 3"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      step: s as "ALL" | USMLEStep,
                    }))
                  }
                  className={`min-h-[38px] rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    filters.step === s
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {s === "ALL" ? strings.bank.allSteps : s}
                </button>
              ))}
            </div>
          </div>

          {/* Status & Error Reason Filters */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="block-status-select"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {strings.blocks.statusLabel}
              </label>
              <select
                id="block-status-select"
                value={filters.status}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: e.target.value as BlockFilters["status"],
                  }))
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="all">{strings.bank.statusAll}</option>
                <option value="incorrect">{strings.bank.statusIncorrect}</option>
                <option value="flagged">{strings.bank.statusFlagged}</option>
                <option value="unseen">{strings.bank.statusUnseen}</option>
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="block-error-select"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {strings.blocks.errorFilterLabel}
              </label>
              <select
                id="block-error-select"
                value={filters.errorReason}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    errorReason: e.target.value as BlockFilters["errorReason"],
                  }))
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="ALL">{strings.bank.allSteps}</option>
                {ERROR_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tags Filter */}
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.blocks.tagsFilterLabel}
                {filters.tagIds.length > 0 && (
                  <span className="ml-1.5 font-mono tabular-nums text-sky-700 dark:text-sky-400">
                    ({filters.tagIds.length})
                  </span>
                )}
              </label>
              {filters.tagIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, tagIds: [] }))
                  }
                  className="py-0.5 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                >
                  {strings.blocks.clearTags}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
              {tags.map((t) => {
                const active = filters.tagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTag(t.id)}
                    className={`min-h-[36px] max-w-full truncate rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                      active
                        ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question Count & Presets */}
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="block-count-input"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {strings.blocks.countLabel}
              </label>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                max{" "}
                <span className="font-mono font-medium tabular-nums">
                  {matchingCount}
                </span>
              </span>
            </div>
            <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
              <input
                id="block-count-input"
                type="number"
                min={1}
                max={Math.max(1, 40)}
                value={count}
                onChange={(e) =>
                  setCount(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full min-[420px]:w-28 min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <div className="grid grid-cols-4 gap-1.5 flex-1 min-w-0 sm:max-w-xs">
                {[5, 10, 20, 40].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCount(preset)}
                    className={`min-h-[40px] rounded-lg border px-2 py-2 font-mono text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                      count === preset
                        ? "border-sky-700 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-300"
                        : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Summary, Shuffle & Start Block CTA */}
          <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div className="min-w-0 space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400">
                  {matchingCount}
                </span>{" "}
                {strings.blocks.matchedCount}
              </div>
              <label className="inline-flex items-center gap-2 py-1 text-xs text-slate-600 cursor-pointer dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={shuffle}
                  onChange={(e) => setShuffle(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                />
                <span>{strings.blocks.shuffleLabel}</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={creating || matchingCount === 0}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              <Play className="h-4 w-4 shrink-0" />
              <span>
                {creating
                  ? "..."
                  : `${strings.blocks.startBlock} (1 of ${Math.min(count, matchingCount || 0)})`}
              </span>
            </button>
          </div>
        </form>

        {/* Block History Panel */}
        <div
          className={`${
            mobileTab === "history" ? "block" : "hidden"
          } lg:block min-w-0 lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {strings.blocks.historyTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {strings.blocks.historySubtitle}
              </p>
            </div>
            {blocks.length > 0 && (
              <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {blocks.length}
              </span>
            )}
          </div>

          {blocks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {strings.blocks.noBlocks}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
              {blocks.map((b) => {
                const answered = b.answeredCount ?? 0;
                const correct = b.correctCount ?? 0;
                const pct =
                  answered > 0 ? Math.round((correct / answered) * 100) : 0;

                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBlock(b.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer group focus-visible:outline-none"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {b.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        <span className="truncate text-sm font-medium text-slate-900 group-hover:text-sky-700 dark:text-slate-100 dark:group-hover:text-sky-400">
                          {b.name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 pl-6 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {b.mode === "tutor"
                            ? strings.blocks.tutorMode
                            : strings.blocks.timedMode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {answered}/{b.totalQuestions}
                        </span>
                        {answered > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                              {pct}%
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenBlock(b.id)}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400 dark:hover:bg-slate-800"
                      >
                        {b.status === "in_progress"
                          ? strings.blocks.resume
                          : strings.blocks.review}
                      </button>
                      {onExportBlockPdf && (
                        <button
                          type="button"
                          onClick={() => void onExportBlockPdf(b.id)}
                          aria-label={strings.pdfExport.exportBtn}
                          title={strings.pdfExport.exportBtn}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-sky-50 hover:text-sky-700 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:text-slate-400 dark:hover:bg-sky-950/40 dark:hover:text-sky-400"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteBlock(b.id)}
                        aria-label="Delete block"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
