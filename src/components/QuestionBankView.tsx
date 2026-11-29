import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Search,
  Flag,
  Pencil,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Sun,
  Moon,
  Play,
  ExternalLink,
  X,
  Lightbulb,
  Star,
  Share2,
  Check,
  Tag as TagIcon,
  FolderKanban,
  Layers,
  Pin,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type {
  CollectionViewPrefs,
  Question,
  SavedView,
  SimilarityFolder,
  StudyNote,
  Tag,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { PWAInstallButton } from "./PWAInstallButton";
import { ConfirmModal } from "./ConfirmModal";
import { ShareModal, type SharePayload } from "./ShareModal";
import { ResilientClinicalImage } from "./ClinicalImageLightbox";
import { CollectionToolbar } from "./CollectionToolbar";
import {
  assignQuestionsToFolder,
  bulkAssignTagToEntities,
  bulkDeleteEntities,
  deleteSavedView,
  getDefaultViewPrefs,
  getSavedViews,
  loadCollectionViewPrefs,
  resolveFolderMatches,
  saveCollectionViewPrefs,
  saveSavedView,
  toggleEntityPinned,
} from "../db/extendedDb";

interface QuestionBankViewProps {
  questions: Question[];
  notes?: StudyNote[];
  tags: Tag[];
  similarityFolders?: SimilarityFolder[];
  darkMode: boolean;
  strings: UIStrings;
  defaultReviewerName: string;
  onToggleDarkMode: () => void;
  onNewQuestion: () => void;
  onEditQuestion: (q: Question) => void;
  onDeleteQuestion: (id: number) => Promise<void>;
  onToggleFlag: (id: number) => Promise<void>;
  onStudySingleQuestion: (q: Question) => Promise<void>;
  onSaveQuestionReview: (
    questionId: number,
    rating: number,
    reviewComment: string,
    lastReviewedBy: string
  ) => Promise<void>;
  onExportSqlite: () => Promise<void>;
  onImportSqlite: (file: File) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenTagManager?: () => void;
  onLaunchFolderBlock?: (folderId: number) => void;
  onBuildBlockFromIds?: (questionIds: number[], title: string) => Promise<void>;
  onDataChanged?: () => Promise<void> | void;
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  questions,
  notes = [],
  tags,
  similarityFolders = [],
  darkMode,
  strings,
  defaultReviewerName,
  onToggleDarkMode,
  onNewQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onToggleFlag,
  onStudySingleQuestion,
  onSaveQuestionReview,
  onExportSqlite,
  onImportSqlite,
  onResetDemo,
  onOpenTagManager,
  onLaunchFolderBlock,
  onBuildBlockFromIds,
  onDataChanged,
}) => {
  const [search, setSearch] = useState("");
  const [stepFilter, setStepFilter] = useState<"ALL" | USMLEStep>("ALL");
  const [tagFilter, setTagFilter] = useState<number | "ALL">("ALL");
  const [folderFilter, setFolderFilter] = useState<number | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "incorrect" | "flagged" | "unseen"
  >("all");
  const [showSummaries, setShowSummaries] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deletingQuestion, setDeletingQuestion] = useState<Question | null>(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewerName, setReviewerName] = useState(defaultReviewerName);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewSavedToast, setReviewSavedToast] = useState(false);

  // View preferences, saved views, selection & bulk actions
  const [viewPrefs, setViewPrefs] = useState<CollectionViewPrefs>(() =>
    getDefaultViewPrefs("question")
  );
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkTagId, setBulkTagId] = useState<string>("");
  const [bulkFolderId, setBulkFolderId] = useState<string>("");
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void loadCollectionViewPrefs("question").then(setViewPrefs);
    void getSavedViews("question").then(setSavedViews);
  }, []);

  const updateViewPrefs = (next: CollectionViewPrefs) => {
    setViewPrefs(next);
    void saveCollectionViewPrefs("question", next);
  };

  const questionFolders = useMemo(
    () => similarityFolders.filter((f) => f.scope === "both" || f.scope === "questions"),
    [similarityFolders]
  );

  const folderMatchesById = useMemo(() => {
    const map = new Map<number, Set<number>>();
    for (const f of questionFolders) {
      map.set(f.id, resolveFolderMatches(f, questions, notes).questionIds);
    }
    return map;
  }, [questionFolders, questions, notes]);

  const openPreview = (q: Question) => {
    setPreviewQuestion(q);
    setReviewRating(q.rating || 0);
    setReviewComment(q.reviewComment || "");
    setReviewerName(q.lastReviewedBy || defaultReviewerName);
    setReviewSavedToast(false);
  };

  const filtered = useMemo(() => {
    const activeFolderIds =
      folderFilter !== "ALL" ? folderMatchesById.get(folderFilter) : null;

    const list = questions.filter((q) => {
      if (activeFolderIds && !activeFolderIds.has(q.id)) return false;
      if (stepFilter !== "ALL" && q.step !== stepFilter) return false;
      if (tagFilter !== "ALL" && !q.tags.some((t) => t.id === tagFilter))
        return false;
      if (statusFilter === "incorrect" && q.lastAttemptCorrect !== 0)
        return false;
      if (statusFilter === "flagged" && !q.isFlagged) return false;
      if (statusFilter === "unseen" && q.attemptCount > 0) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        const hay = `${q.title} ${q.clinicalSummary} ${q.stemEn} ${q.stemTranslated} ${q.notes} ${q.tags
          .map((t) => t.name)
          .join(" ")}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });

    const dir = viewPrefs.sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (viewPrefs.pinnedFirst !== false && Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      if (viewPrefs.sortBy === "title") {
        return a.title.localeCompare(b.title) * dir;
      }
      if (viewPrefs.sortBy === "step") {
        return a.step.localeCompare(b.step) * dir;
      }
      if (viewPrefs.sortBy === "rating") {
        return ((a.rating || 0) - (b.rating || 0)) * dir;
      }
      return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * dir;
    });
  }, [
    questions,
    folderFilter,
    folderMatchesById,
    stepFilter,
    tagFilter,
    statusFilter,
    search,
    viewPrefs.sortBy,
    viewPrefs.sortDir,
    viewPrefs.pinnedFirst,
  ]);

  const groupedSections = useMemo(() => {
    const gBy = viewPrefs.groupBy;
    if (!gBy || gBy === "none") {
      return [{ key: "all", label: "", items: filtered }];
    }
    const buckets = new Map<string, { label: string; items: Question[] }>();
    const addTo = (key: string, label: string, q: Question) => {
      const existing = buckets.get(key);
      if (existing) existing.items.push(q);
      else buckets.set(key, { label, items: [q] });
    };

    for (const q of filtered) {
      if (gBy === "step") {
        addTo(q.step, q.step, q);
      } else if (gBy === "status") {
        const st =
          q.lastAttemptCorrect === 1
            ? strings.bank.lastCorrect
            : q.lastAttemptCorrect === 0
              ? strings.bank.lastWrong
              : strings.bank.unsolved;
        addTo(st, st, q);
      } else if (gBy === "errorReason") {
        const er = q.errorReason || strings.collectionViews.noGroupLabel;
        addTo(er, er, q);
      } else if (gBy === "rating") {
        const rt = q.rating > 0 ? `${q.rating}/5 ★` : strings.collectionViews.noGroupLabel;
        addTo(rt, rt, q);
      } else if (gBy === "tag") {
        if (q.tags.length === 0) {
          addTo("__none__", strings.collectionViews.noGroupLabel, q);
        } else {
          for (const t of q.tags) {
            addTo(`tag_${t.id}`, t.name, q);
          }
        }
      } else if (gBy === "folder") {
        let matchedAny = false;
        for (const f of questionFolders) {
          if (folderMatchesById.get(f.id)?.has(q.id)) {
            addTo(`folder_${f.id}`, f.name, q);
            matchedAny = true;
          }
        }
        if (!matchedAny) {
          addTo("__none__", strings.collectionViews.noGroupLabel, q);
        }
      }
    }

    return Array.from(buckets.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      items: v.items,
    }));
  }, [filtered, viewPrefs.groupBy, questionFolders, folderMatchesById, strings]);

  const toggleGroupCollapse = (key: string) => {
    const cur = viewPrefs.collapsedGroups ?? [];
    const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
    updateViewPrefs({ ...viewPrefs, collapsedGroups: next });
  };

  const toggleSelectId = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleTogglePin = async (q: Question) => {
    await toggleEntityPinned("question", q.id);
    await onDataChanged?.();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await onImportSqlite(file);
      e.target.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6">
      {/* Workspace Header & SQLite Local-First Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {strings.bank.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums">{questions.length}</span>{" "}
            {strings.bank.subtitleCount} ·{" "}
            <span className="font-mono tabular-nums">
              {questions.filter((q) => q.lastAttemptCorrect === 0).length}
            </span>{" "}
            {strings.bank.wrongLastAttempt}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {darkMode ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                {strings.bank.lightTheme}
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                {strings.bank.darkTheme}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onExportSqlite}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            {strings.bank.exportSqlite}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            {strings.bank.importSqlite}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".sqlite,.db"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {strings.bank.resetDemo}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs dark:border-amber-800 dark:bg-amber-950/50">
              <span className="text-amber-900 dark:text-amber-200">
                {strings.bank.confirm}
              </span>
              <button
                type="button"
                onClick={async () => {
                  setConfirmReset(false);
                  await onResetDemo();
                }}
                className="font-semibold text-red-700 hover:underline cursor-pointer dark:text-red-400"
              >
                {strings.bank.yes}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-slate-600 hover:underline cursor-pointer dark:text-slate-400"
              >
                {strings.bank.no}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 md:grid-cols-12 items-center">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={strings.bank.searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          {(["ALL", "Step 1", "Step 2 CK", "Step 3"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStepFilter(s)}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                stepFilter === s
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              {s === "ALL" ? strings.bank.allSteps : s}
            </button>
          ))}
        </div>

        <div className="md:col-span-2 flex items-center gap-1.5">
          <select
            value={tagFilter}
            onChange={(e) =>
              setTagFilter(
                e.target.value === "ALL" ? "ALL" : Number(e.target.value)
              )
            }
            className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">{strings.bank.allTags}</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {onOpenTagManager && (
            <button
              type="button"
              onClick={onOpenTagManager}
              title={strings.tagsManager.openBtn}
              aria-label={strings.tagsManager.openBtn}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-sky-700 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-sky-400"
            >
              <TagIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="md:col-span-3 flex items-center justify-between gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as typeof statusFilter)
            }
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{strings.bank.statusAll}</option>
            <option value="incorrect">{strings.bank.statusIncorrect}</option>
            <option value="flagged">{strings.bank.statusFlagged}</option>
            <option value="unseen">{strings.bank.statusUnseen}</option>
          </select>

          <button
            type="button"
            onClick={() => setShowSummaries((v) => !v)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap cursor-pointer ${
              showSummaries
                ? "border-sky-700 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-300"
                : "border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            }`}
          >
            {showSummaries
              ? strings.bank.hideSummaries
              : strings.bank.showSummaries}
          </button>
        </div>
      </div>

      {/* Similarity Folders Filter Chips */}
      {questionFolders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFolderFilter("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              folderFilter === "ALL"
                ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            <span>{strings.planner.allFoldersChip}</span>
          </button>
          {questionFolders.map((f) => {
            const count = folderMatchesById.get(f.id)?.size ?? 0;
            const active = folderFilter === f.id;
            return (
              <div key={f.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setFolderFilter(active ? "ALL" : f.id)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    active && onLaunchFolderBlock
                      ? "rounded-l-lg border-sky-600 bg-sky-700 text-white"
                      : active
                        ? "rounded-lg border-sky-600 bg-sky-700 text-white"
                        : "rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <span>{f.name}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {count}
                  </span>
                </button>
                {active && onLaunchFolderBlock && count > 0 && (
                  <button
                    type="button"
                    onClick={() => onLaunchFolderBlock(f.id)}
                    className="inline-flex items-center gap-1 rounded-r-lg border border-l-0 border-sky-600 bg-sky-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-900 cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span className="hidden sm:inline">{strings.planner.buildBlockFromFolder}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-View & Organization Toolbar */}
      <CollectionToolbar
        prefs={viewPrefs}
        onChangePrefs={updateViewPrefs}
        groupOptions={[
          { value: "none", label: strings.collectionViews.groupNone },
          { value: "folder", label: strings.planner.foldersTitle },
          { value: "step", label: strings.register.stepLabel },
          { value: "tag", label: strings.register.tagsLabel },
          { value: "status", label: strings.blocks.statusLabel },
          { value: "errorReason", label: strings.simulator.errorReasonLabel },
          { value: "rating", label: strings.simulator.ratingLabel },
        ]}
        sortOptions={[
          { value: "created_desc", label: strings.collectionViews.sortCreated },
          { value: "title", label: strings.collectionViews.sortTitle },
          { value: "step", label: strings.collectionViews.sortStep },
          { value: "rating", label: strings.collectionViews.sortRating },
        ]}
        columnOptions={[
          { value: "step", label: strings.register.stepLabel },
          { value: "tags", label: strings.register.tagsLabel },
          { value: "status", label: strings.blocks.statusLabel },
          { value: "rating", label: strings.simulator.ratingLabel },
          { value: "errorReason", label: strings.simulator.errorReasonLabel },
        ]}
        savedViews={savedViews}
        onApplySavedView={(sv) => {
          updateViewPrefs({
            viewMode: sv.viewMode,
            groupBy: sv.groupBy,
            sortBy: sv.sortBy,
            sortDir: sv.sortDir,
            visibleColumns: sv.visibleColumns,
            pinnedFirst: viewPrefs.pinnedFirst ?? true,
            collapsedGroups: [],
          });
        }}
        onSaveCurrentView={async (name) => {
          const updated = await saveSavedView({
            entityType: "question",
            name,
            viewMode: viewPrefs.viewMode,
            groupBy: viewPrefs.groupBy,
            sortBy: viewPrefs.sortBy,
            sortDir: viewPrefs.sortDir,
            visibleColumns: viewPrefs.visibleColumns,
            filtersJson: JSON.stringify({ stepFilter, tagFilter, folderFilter, statusFilter }),
          });
          setSavedViews(updated);
        }}
        onDeleteSavedView={async (id) => {
          const updated = await deleteSavedView(id, "question");
          setSavedViews(updated);
        }}
        onExpandAllGroups={() => updateViewPrefs({ ...viewPrefs, collapsedGroups: [] })}
        onCollapseAllGroups={() =>
          updateViewPrefs({
            ...viewPrefs,
            collapsedGroups: groupedSections.map((g) => g.key),
          })
        }
        selectionMode={selectionMode}
        onToggleSelectionMode={() => {
          setSelectionMode((v) => !v);
          setSelectedIds(new Set());
        }}
        selectedCount={selectedIds.size}
        totalCount={filtered.length}
        onSelectAll={() => setSelectedIds(new Set(filtered.map((q) => q.id)))}
        onClearSelection={() => setSelectedIds(new Set())}
        strings={strings.collectionViews}
      />

      {/* Question Collection */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {strings.bank.emptyTitle}
          </p>
          <button
            type="button"
            onClick={onNewQuestion}
            className="mt-4 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 cursor-pointer"
          >
            {strings.nav.newQuestion}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedSections.map((section) => {
            const isCollapsed = (viewPrefs.collapsedGroups ?? []).includes(section.key);
            const showCol = (col: string) => viewPrefs.visibleColumns.includes(col);

            const renderActions = (q: Question, compact = false) => (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void onStudySingleQuestion(q)}
                  className={`inline-flex items-center gap-1 rounded-lg bg-sky-700 font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600 dark:hover:bg-sky-500 ${
                    compact ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
                  }`}
                >
                  <Play className="h-3 w-3" />
                  <span>{strings.bank.study}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTogglePin(q)}
                  title={q.isPinned ? strings.collectionViews.unpinBtn : strings.collectionViews.pinBtn}
                  className={`rounded-lg border p-1.5 cursor-pointer ${
                    q.isPinned
                      ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
                      : "border-slate-200 text-slate-400 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSharePayload({ kind: "question", question: q })}
                  aria-label={strings.bank.share}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleFlag(q.id)}
                  aria-label="Toggle flag"
                  className={`rounded-lg border p-1.5 cursor-pointer ${
                    q.isFlagged
                      ? "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                      : "border-slate-200 text-slate-400 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditQuestion(q)}
                  aria-label={strings.bank.edit}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingQuestion(q)}
                  aria-label="Delete question"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-slate-800 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );

            const renderStatus = (q: Question) => {
              const statusText =
                q.lastAttemptCorrect === 1
                  ? strings.bank.lastCorrect
                  : q.lastAttemptCorrect === 0
                    ? strings.bank.lastWrong
                    : strings.bank.unsolved;
              const statusColor =
                q.lastAttemptCorrect === 1
                  ? "text-emerald-700 dark:text-emerald-400"
                  : q.lastAttemptCorrect === 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-slate-500 dark:text-slate-400";
              return <span className={`font-medium ${statusColor}`}>{statusText}</span>;
            };

            return (
              <div key={section.key} className="space-y-2.5">
                {section.label && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapse(section.key)}
                      className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer dark:text-slate-200"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      )}
                      <span>{section.label}</span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-500">
                        ({section.items.length})
                      </span>
                    </button>
                    {onBuildBlockFromIds && section.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          void onBuildBlockFromIds(
                            section.items.map((x) => x.id),
                            section.label
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50 cursor-pointer dark:border-sky-800 dark:bg-slate-950 dark:text-sky-300"
                      >
                        <Layers className="h-3 w-3" />
                        <span>{strings.collectionViews.groupActionBlock}</span>
                      </button>
                    )}
                  </div>
                )}

                {!isCollapsed && (
                  <>
                    {/* Mode 1: List or Mode 2: Cards */}
                    {(viewPrefs.viewMode === "list" || viewPrefs.viewMode === "cards") && (
                      <div
                        className={
                          viewPrefs.viewMode === "list"
                            ? "divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
                            : "space-y-3"
                        }
                      >
                        {section.items.map((q) => (
                          <div
                            key={q.id}
                            className={`flex flex-col gap-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                              viewPrefs.viewMode === "list"
                                ? "px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                                : "rounded-xl border border-slate-200 bg-white px-5 py-4 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {selectionMode && (
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(q.id)}
                                  onChange={() => toggleSelectId(q.id)}
                                  className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700 cursor-pointer"
                                />
                              )}
                              <div
                                onClick={() => openPreview(q)}
                                className="min-w-0 flex-1 cursor-pointer space-y-1"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  {q.isPinned && (
                                    <Pin className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                                  )}
                                  <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {q.title}
                                  </span>
                                  {showSummaries && q.clinicalSummary && (
                                    <span className="text-sm font-medium text-sky-700 dark:text-sky-400">
                                      — {q.clinicalSummary}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    {q.step}
                                  </span>
                                  {q.tags.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{q.tags.map((t) => t.name).join(", ")}</span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  {renderStatus(q)}
                                  {q.rating > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                        {q.rating}/5
                                      </span>
                                    </>
                                  )}
                                  {q.hintUsedCount > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                                        <Lightbulb className="h-3 w-3" />
                                        {q.hintUsedCount} {strings.bank.hintsUsedLabel}
                                      </span>
                                    </>
                                  )}
                                  {q.errorReason && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-amber-700 dark:text-amber-400">
                                        {q.errorReason}
                                      </span>
                                    </>
                                  )}
                                </div>

                                {viewPrefs.viewMode === "cards" && (
                                  <p className="text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                                    {q.stemEn}
                                  </p>
                                )}
                              </div>
                            </div>

                            {renderActions(q, viewPrefs.viewMode === "list")}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Mode 3: Grid */}
                    {viewPrefs.viewMode === "grid" && (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {section.items.map((q) => (
                          <div
                            key={q.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {selectionMode && (
                                    <input
                                      type="checkbox"
                                      checked={selectedIds.has(q.id)}
                                      onChange={() => toggleSelectId(q.id)}
                                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700 cursor-pointer"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openPreview(q)}
                                    className="truncate text-left font-mono text-xs font-bold text-slate-900 hover:text-sky-700 cursor-pointer dark:text-slate-100"
                                  >
                                    {q.title}
                                  </button>
                                </div>
                                <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
                                  {q.step}
                                </span>
                              </div>
                              {showSummaries && q.clinicalSummary && (
                                <p className="text-xs font-semibold text-sky-700 dark:text-sky-400 line-clamp-1">
                                  {q.clinicalSummary}
                                </p>
                              )}
                              <p
                                onClick={() => openPreview(q)}
                                className="text-xs leading-relaxed text-slate-600 line-clamp-3 cursor-pointer dark:text-slate-400"
                              >
                                {q.stemEn}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                {renderStatus(q)}
                                {q.tags.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="truncate max-w-[200px]">
                                      {q.tags.map((t) => t.name).join(", ")}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800 flex justify-end">
                              {renderActions(q, true)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Mode 4 & 5: Responsive Table & Compact Table */}
                    {(viewPrefs.viewMode === "table_responsive" ||
                      viewPrefs.viewMode === "table_compact") && (
                      <>
                        {/* Mobile stacked fallback (< 768px) to guarantee zero horizontal overflow */}
                        <div className="md:hidden space-y-2.5">
                          {section.items.map((q) => (
                            <div
                              key={q.id}
                              className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-900"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {selectionMode && (
                                    <input
                                      type="checkbox"
                                      checked={selectedIds.has(q.id)}
                                      onChange={() => toggleSelectId(q.id)}
                                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openPreview(q)}
                                    className="truncate text-left font-mono text-xs font-bold text-slate-900 dark:text-slate-100"
                                  >
                                    {q.title}
                                  </button>
                                </div>
                                {renderStatus(q)}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {q.step}
                                {q.tags.length > 0 ? ` · ${q.tags.map((t) => t.name).join(", ")}` : ""}
                              </div>
                              <div className="flex justify-end pt-1">
                                {renderActions(q, true)}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Desktop Table (>= 768px) */}
                        <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                          <table className="w-full border-collapse text-left">
                            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                              <tr>
                                {selectionMode && <th className="w-8 px-3 py-2.5" />}
                                <th className="px-3 py-2.5">{strings.register.titleLabel}</th>
                                {showCol("step") && <th className="px-3 py-2.5">{strings.register.stepLabel}</th>}
                                {showCol("tags") && <th className="px-3 py-2.5">{strings.register.tagsLabel}</th>}
                                {showCol("status") && <th className="px-3 py-2.5">{strings.blocks.statusLabel}</th>}
                                {showCol("rating") && <th className="px-3 py-2.5">{strings.simulator.ratingLabel}</th>}
                                {showCol("errorReason") && <th className="px-3 py-2.5">{strings.simulator.errorReasonLabel}</th>}
                                <th className="px-3 py-2.5 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                              {section.items.map((q) => {
                                const cellPad =
                                  viewPrefs.viewMode === "table_compact" ? "px-3 py-1.5" : "px-3 py-2.5";
                                return (
                                  <tr
                                    key={q.id}
                                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                                  >
                                    {selectionMode && (
                                      <td className={cellPad}>
                                        <input
                                          type="checkbox"
                                          checked={selectedIds.has(q.id)}
                                          onChange={() => toggleSelectId(q.id)}
                                          className="h-4 w-4 rounded border-slate-300 text-sky-700 cursor-pointer"
                                        />
                                      </td>
                                    )}
                                    <td className={`${cellPad} max-w-[260px]`}>
                                      <button
                                        type="button"
                                        onClick={() => openPreview(q)}
                                        className="flex items-center gap-1.5 truncate text-left font-mono text-xs font-semibold text-slate-900 hover:text-sky-700 cursor-pointer dark:text-slate-100"
                                      >
                                        {q.isPinned && <Pin className="h-3 w-3 text-sky-600 shrink-0" />}
                                        <span className="truncate">{q.title}</span>
                                      </button>
                                      {showSummaries && q.clinicalSummary && (
                                        <div className="truncate text-[11px] text-sky-700 dark:text-sky-400">
                                          {q.clinicalSummary}
                                        </div>
                                      )}
                                    </td>
                                    {showCol("step") && (
                                      <td className={`${cellPad} text-xs text-slate-600 whitespace-nowrap dark:text-slate-300`}>
                                        {q.step}
                                      </td>
                                    )}
                                    {showCol("tags") && (
                                      <td className={`${cellPad} max-w-[200px] truncate text-xs text-slate-600 dark:text-slate-400`}>
                                        {q.tags.map((t) => t.name).join(", ") || "—"}
                                      </td>
                                    )}
                                    {showCol("status") && (
                                      <td className={`${cellPad} text-xs whitespace-nowrap`}>
                                        {renderStatus(q)}
                                      </td>
                                    )}
                                    {showCol("rating") && (
                                      <td className={`${cellPad} font-mono text-xs tabular-nums text-amber-600 whitespace-nowrap`}>
                                        {q.rating > 0 ? `${q.rating}/5` : "—"}
                                      </td>
                                    )}
                                    {showCol("errorReason") && (
                                      <td className={`${cellPad} text-xs text-slate-600 dark:text-slate-400`}>
                                        {q.errorReason || "—"}
                                      </td>
                                    )}
                                    <td className={`${cellPad} text-right`}>
                                      <div className="inline-flex justify-end">
                                        {renderActions(q, true)}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Multi-Select Bulk Action Bar */}
      {selectionMode && selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs text-white shadow-2xl">
          <span className="font-mono font-bold tabular-nums">
            {selectedIds.size} {strings.collectionViews.selectedCountLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {tags.length > 0 && (
              <select
                value={bulkTagId}
                onChange={(e) => {
                  const tid = Number(e.target.value);
                  setBulkTagId("");
                  if (!tid) return;
                  void (async () => {
                    await bulkAssignTagToEntities("question", Array.from(selectedIds), tid);
                    await onDataChanged?.();
                  })();
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">+ {strings.collectionViews.bulkAssignTag}</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {questionFolders.length > 0 && (
              <select
                value={bulkFolderId}
                onChange={(e) => {
                  const fid = Number(e.target.value);
                  setBulkFolderId("");
                  if (!fid) return;
                  void (async () => {
                    await assignQuestionsToFolder(fid, Array.from(selectedIds));
                    await onDataChanged?.();
                  })();
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">+ {strings.collectionViews.bulkAssignFolder}</option>
                {questionFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}

            {onBuildBlockFromIds && (
              <button
                type="button"
                onClick={() => {
                  const ids = Array.from(selectedIds);
                  setSelectionMode(false);
                  setSelectedIds(new Set());
                  void onBuildBlockFromIds(ids, `Selected (${ids.length}Q)`);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{strings.collectionViews.bulkBuildBlock}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmBulkDelete(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{strings.collectionViews.bulkDelete}</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Preview Modal */}
      {previewQuestion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                  {previewQuestion.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewQuestion.step} ·{" "}
                  {previewQuestion.tags.map((t) => t.name).join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-sm">
              <p className="leading-relaxed text-slate-800 dark:text-slate-200">
                {previewQuestion.stemEn}
              </p>

              {previewQuestion.labsText && (
                <pre className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {previewQuestion.labsText}
                </pre>
              )}

              {(previewQuestion.clinicalImageWebp || previewQuestion.imageUrl) && (
                <ResilientClinicalImage
                  imageWebp={previewQuestion.clinicalImageWebp}
                  imageUrl={previewQuestion.imageUrl}
                  imageCitation={previewQuestion.imageCitation}
                  alt="Clinical vignette image"
                  maxHeightClass="max-h-56"
                  strings={strings.media}
                />
              )}

              <div className="space-y-2">
                {previewQuestion.options.map((opt) => (
                  <div
                    key={opt.letter}
                    className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
                      opt.letter === previewQuestion.correctOption
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-300"
                    }`}
                  >
                    <div className={opt.letter === previewQuestion.correctOption ? "font-semibold" : ""}>
                      <span className="font-mono font-bold mr-2">
                        {opt.letter})
                      </span>
                      {opt.text}
                    </div>
                    {opt.explanation && (
                      <p className="pl-6 text-[11px] leading-relaxed opacity-90">
                        {opt.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {previewQuestion.hint && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>Hint:</strong> {previewQuestion.hint}
                </div>
              )}

              {previewQuestion.explanation && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {previewQuestion.explanation}
                </div>
              )}

              {previewQuestion.sourceUrl && (
                <a
                  href={previewQuestion.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  Source <ExternalLink className="h-3 w-3" />
                </a>
              )}

              {/* Question Review & 1-5 Star Rating */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {strings.simulator.reviewSectionTitle}
                  </span>
                  {previewQuestion.lastReviewedBy && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {strings.bank.reviewedBy} {previewQuestion.lastReviewedBy}
                      {previewQuestion.lastReviewedAt
                        ? ` · ${previewQuestion.lastReviewedAt.slice(0, 10)}`
                        : ""}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-0.5 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            star <= reviewRating
                              ? "fill-amber-400 text-amber-500"
                              : "text-slate-300 dark:text-slate-600"
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {reviewRating}/5
                    </span>
                  </div>

                  <input
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={strings.simulator.reviewerLabel}
                    className="flex-1 min-w-[160px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <textarea
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={strings.simulator.reviewCommentLabel}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />

                <div className="flex items-center justify-end gap-2">
                  {reviewSavedToast && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      {strings.simulator.savedToast}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={savingReview}
                    onClick={async () => {
                      setSavingReview(true);
                      try {
                        const cleanName = reviewerName.trim() || "Anonymous";
                        await onSaveQuestionReview(
                          previewQuestion.id,
                          reviewRating,
                          reviewComment,
                          cleanName
                        );
                        setPreviewQuestion((prev) =>
                          prev
                            ? {
                                ...prev,
                                rating: reviewRating,
                                reviewComment,
                                lastReviewedBy: cleanName,
                                lastReviewedAt: new Date().toISOString(),
                              }
                            : prev
                        );
                        setReviewSavedToast(true);
                        setTimeout(() => setReviewSavedToast(false), 2000);
                      } finally {
                        setSavingReview(false);
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {strings.simulator.saveReview}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  setSharePayload({ kind: "question", question: previewQuestion })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                <Share2 className="h-3.5 w-3.5" />
                {strings.bank.share}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const q = previewQuestion;
                    setPreviewQuestion(null);
                    onEditQuestion(q);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                >
                  {strings.bank.edit}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = previewQuestion;
                    setPreviewQuestion(null);
                    void onStudySingleQuestion(q);
                  }}
                  className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                >
                  {strings.bank.study}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />

      <ConfirmModal
        open={Boolean(deletingQuestion)}
        title="Delete Question?"
        description={`Remove "${deletingQuestion?.title}" from your local SQLite database?`}
        danger
        confirmLabel="Delete"
        cancelLabel={strings.register.cancel}
        onConfirm={async () => {
          if (deletingQuestion) {
            await onDeleteQuestion(deletingQuestion.id);
            setDeletingQuestion(null);
          }
        }}
        onCancel={() => setDeletingQuestion(null)}
      />

      <ConfirmModal
        open={confirmBulkDelete}
        title={strings.collectionViews.bulkDelete}
        description={`Remove ${selectedIds.size} selected questions from your local SQLite database?`}
        danger
        confirmLabel={strings.collectionViews.bulkDelete}
        cancelLabel={strings.register.cancel}
        onConfirm={async () => {
          await bulkDeleteEntities("question", Array.from(selectedIds));
          setConfirmBulkDelete(false);
          setSelectionMode(false);
          setSelectedIds(new Set());
          await onDataChanged?.();
        }}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
