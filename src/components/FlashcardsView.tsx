import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  RotateCw,
  Download,
  Upload,
  Plus,
  Trash2,
  ExternalLink,
  Volume2,
  CheckCircle2,
  FolderOpen,
  Pencil,
  Check,
  X,
  Share2,
  Scissors,
  Loader2,
  Copy,
  Tag as TagIcon,
  Lock,
  Unlock,
  Pin,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type {
  ColabShareBundle,
  CollectionViewPrefs,
  DraftRecord,
  Flashcard,
  FlashcardDeck,
  FlashcardReleaseMode,
  Question,
  SavedView,
  Tag,
  TargetTranslationLanguage,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  exportFlashcardsToAnkiCsv,
  getFsrsPreview,
  Rating,
  reviewFsrsCard,
  type Grade,
} from "../utils/fsrs";
import { FlashcardCreatorModal } from "./FlashcardCreatorModal";
import { ConfirmModal } from "./ConfirmModal";
import { ShareModal, type SharePayload } from "./ShareModal";
import { ResilientClinicalImage } from "./ClinicalImageLightbox";
import { resolveDisplayImage } from "../utils/imageCompression";
import { speakOffline } from "../utils/speech";
import { FlashcardPrintModal } from "./FlashcardPrintModal";
import { generateFlashcardsApkg } from "../utils/ankiApkgExport";
import { copyTextToClipboard } from "../utils/clipboard";
import { CollectionToolbar } from "./CollectionToolbar";
import {
  bulkAssignTagToEntities,
  bulkDeleteEntities,
  bulkMoveFlashcardsToDeck,
  deleteSavedView,
  getDefaultViewPrefs,
  getSavedViews,
  loadCollectionViewPrefs,
  manuallyUnlockFlashcards,
  saveCollectionViewPrefs,
  saveSavedView,
  setFlashcardsLockState,
  toggleEntityPinned,
} from "../db/extendedDb";

interface FlashcardsViewProps {
  flashcards: Flashcard[];
  decks: FlashcardDeck[];
  questions?: Question[];
  tags?: Tag[];
  strings: UIStrings;
  targetLang: TargetTranslationLanguage;
  isGoogleConnected: boolean;
  autosaveEnabled?: boolean;
  defaultReleaseMode?: FlashcardReleaseMode;
  initialDraft?: DraftRecord | null;
  focusFlashcardRequest?: { flashcardId: number; nonce: number } | null;
  onDraftsChanged?: () => void;
  onDataChanged?: () => Promise<void> | void;
  onRequestGoogleSignIn: () => void;
  onCreateTag?: (name: string) => Promise<Tag>;
  onOpenTagManager?: () => void;
  onCreateFlashcard: (card: {
    deckId: number;
    questionId: number | null;
    sourceExcerpt: string;
    sourceType: Flashcard["sourceType"];
    cardType: "basic" | "cloze";
    front: string;
    back: string;
    imageWebp?: string | null;
    imageUrl?: string;
    imageCitation?: string;
    tagIds?: number[];
    unlockTrigger?: FlashcardReleaseMode;
    unlockOptionLetter?: string;
  }) => Promise<void>;
  onUpdateFlashcard: (card: {
    id: number;
    deckId: number;
    cardType: "basic" | "cloze";
    front: string;
    back: string;
    imageWebp?: string | null;
    imageUrl?: string;
    imageCitation?: string;
    tagIds?: number[];
    unlockTrigger?: FlashcardReleaseMode;
    unlockOptionLetter?: string;
  }) => Promise<void>;
  onReviewCard: (
    cardId: number,
    nextStateJson: string,
    dueDateIso: string,
    reps: number,
    lapses: number
  ) => Promise<void>;
  onDeleteCard: (cardId: number) => Promise<void>;
  onOpenQuestion: (questionId: number) => Promise<void>;
  onCreateDeck: (name: string, description?: string) => Promise<void>;
  onRenameDeck: (id: number, name: string, description?: string) => Promise<void>;
  onDeleteDeck: (id: number) => Promise<void>;
  onImportCardsFile: (file: File, deckId: number) => Promise<number>;
}

function renderClozeFront(text: string, revealed: boolean): React.ReactNode {
  const parts = text.split(/(\{\{c\d+::[^}]+\}\})/g);
  return parts.map((part, i) => {
    const match = part.match(/^\{\{c\d+::([^}]+)\}\}$/);
    if (!match) return <span key={i}>{part}</span>;
    const inner = match[1].split("::")[0];
    if (!revealed) {
      return (
        <span key={i} className="cloze-blank">
          [...]
        </span>
      );
    }
    return (
      <span key={i} className="cloze-blank">
        {inner}
      </span>
    );
  });
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  decks,
  questions = [],
  tags = [],
  strings,
  targetLang,
  isGoogleConnected,
  autosaveEnabled = true,
  defaultReleaseMode = "immediate",
  initialDraft = null,
  focusFlashcardRequest = null,
  onDraftsChanged,
  onDataChanged,
  onRequestGoogleSignIn,
  onCreateTag,
  onOpenTagManager,
  onCreateFlashcard,
  onUpdateFlashcard,
  onReviewCard,
  onDeleteCard,
  onOpenQuestion,
  onCreateDeck,
  onRenameDeck,
  onDeleteDeck,
  onImportCardsFile,
}) => {
  const [mode, setMode] = useState<"review" | "browse">("review");
  const [selectedDeckId, setSelectedDeckId] = useState<number | "ALL">("ALL");
  const [selectedTagId, setSelectedTagId] = useState<number | "ALL">("ALL");
  const [unlockFilter, setUnlockFilter] = useState<"all" | "available" | "locked">("all");
  const [showDeckManager, setShowDeckManager] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [editingDeckId, setEditingDeckId] = useState<number | null>(null);
  const [editingDeckName, setEditingDeckName] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [activeDraft, setActiveDraft] = useState<DraftRecord | null>(initialDraft);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [exportingApkg, setExportingApkg] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  const [confirmDeleteDeck, setConfirmDeleteDeck] =
    useState<FlashcardDeck | null>(null);
  const [confirmDeleteCard, setConfirmDeleteCard] = useState<Flashcard | null>(
    null
  );
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [copiedCardId, setCopiedCardId] = useState<number | null>(null);
  const [highlightedCardId, setHighlightedCardId] = useState<number | null>(null);

  // Collection views, grouping, saved views & bulk actions
  const [viewPrefs, setViewPrefs] = useState<CollectionViewPrefs>(() =>
    getDefaultViewPrefs("flashcard")
  );
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTagId, setBulkTagId] = useState<string>("");
  const [bulkDeckId, setBulkDeckId] = useState<string>("");
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialDraft) {
      setActiveDraft(initialDraft);
      setEditingCard(null);
      setCreateOpen(true);
    }
  }, [initialDraft]);

  useEffect(() => {
    if (!focusFlashcardRequest) return;
    const { flashcardId } = focusFlashcardRequest;
    const target = flashcards.find((c) => c.id === flashcardId);
    if (!target) return;
    setMode("browse");
    if (selectedDeckId !== "ALL" && target.deckId !== selectedDeckId) {
      setSelectedDeckId("ALL");
    }
    if (
      selectedTagId !== "ALL" &&
      !(target.tags ?? []).some((t) => t.id === selectedTagId)
    ) {
      setSelectedTagId("ALL");
    }
    if (
      (unlockFilter === "available" && target.unlockStatus === "locked") ||
      (unlockFilter === "locked" && target.unlockStatus !== "locked")
    ) {
      setUnlockFilter("all");
    }
    setCollapsedGroups({});
    setHighlightedCardId(flashcardId);
    const scrollTimer = window.setTimeout(() => {
      const nodes = document.querySelectorAll<HTMLElement>(
        `[data-flashcard-id="${flashcardId}"]`
      );
      const visible =
        Array.from(nodes).find((el) => el.offsetParent !== null) || nodes[0];
      visible?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setHighlightedCardId((prev) => (prev === flashcardId ? null : prev));
    }, 2600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusFlashcardRequest?.nonce]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [loadedPrefs, views] = await Promise.all([
          loadCollectionViewPrefs("flashcard"),
          getSavedViews("flashcard"),
        ]);
        if (!mounted) return;
        setViewPrefs(loadedPrefs);
        setSavedViews(views);
      } catch {
        // Ignore DB read issues on first boot
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handlePrefsChange = (next: CollectionViewPrefs) => {
    setViewPrefs(next);
    void saveCollectionViewPrefs("flashcard", next);
  };

  const handleSaveCurrentView = async (name: string) => {
    const updatedViews = await saveSavedView({
      entityType: "flashcard",
      name,
      viewMode: viewPrefs.viewMode,
      groupBy: viewPrefs.groupBy,
      sortBy: viewPrefs.sortBy,
      sortDir: viewPrefs.sortDir,
      visibleColumns: viewPrefs.visibleColumns,
      filtersJson: JSON.stringify({
        selectedDeckId,
        selectedTagId,
        unlockFilter,
      }),
    });
    setSavedViews(updatedViews);
  };

  const handleApplySavedView = (sv: SavedView) => {
    handlePrefsChange({
      viewMode: sv.viewMode,
      groupBy: sv.groupBy,
      sortBy: sv.sortBy,
      sortDir: sv.sortDir,
      visibleColumns: sv.visibleColumns,
      pinnedFirst: viewPrefs.pinnedFirst,
    });
    try {
      const f = JSON.parse(sv.filtersJson || "{}") as Record<string, unknown>;
      if (f.selectedDeckId === "ALL" || typeof f.selectedDeckId === "number") {
        setSelectedDeckId(f.selectedDeckId);
      }
      if (f.selectedTagId === "ALL" || typeof f.selectedTagId === "number") {
        setSelectedTagId(f.selectedTagId);
      }
      if (
        f.unlockFilter === "all" ||
        f.unlockFilter === "available" ||
        f.unlockFilter === "locked"
      ) {
        setUnlockFilter(f.unlockFilter);
      }
    } catch {
      // Ignore malformed filter JSON
    }
  };

  const handleDeleteSavedView = async (id: number) => {
    await deleteSavedView(id);
    setSavedViews((prev) => prev.filter((v) => v.id !== id));
  };

  const handleCopyCardText = async (card: Flashcard) => {
    const payload = card.back.trim()
      ? `${card.front}\n\n${card.back}`
      : card.front;
    const ok = await copyTextToClipboard(payload);
    if (ok) {
      setCopiedCardId(card.id);
      window.setTimeout(() => {
        setCopiedCardId((prev) => (prev === card.id ? null : prev));
      }, 1800);
    }
  };

  const filteredByDeckAndTag = useMemo(() => {
    return flashcards.filter((c) => {
      if (selectedDeckId !== "ALL" && c.deckId !== selectedDeckId) return false;
      if (
        selectedTagId !== "ALL" &&
        !(c.tags ?? []).some((t) => t.id === selectedTagId)
      ) {
        return false;
      }
      return true;
    });
  }, [flashcards, selectedDeckId, selectedTagId]);

  const lockedCountInScope = useMemo(
    () =>
      filteredByDeckAndTag.filter((c) => c.unlockStatus === "locked").length,
    [filteredByDeckAndTag]
  );

  const availableCardsInScope = useMemo(
    () =>
      filteredByDeckAndTag.filter((c) => c.unlockStatus !== "locked"),
    [filteredByDeckAndTag]
  );

  const filteredCards = useMemo(() => {
    const list = filteredByDeckAndTag.filter((c) => {
      if (unlockFilter === "available") return c.unlockStatus !== "locked";
      if (unlockFilter === "locked") return c.unlockStatus === "locked";
      return true;
    });

    const dir = viewPrefs.sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (viewPrefs.pinnedFirst !== false) {
        const pinDiff = (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
      }
      switch (viewPrefs.sortBy) {
        case "title":
          return a.front.localeCompare(b.front) * dir;
        case "created":
          return a.createdAt.localeCompare(b.createdAt) * dir;
        case "due":
        default:
          return a.dueDate.localeCompare(b.dueDate) * dir;
      }
    });
  }, [
    filteredByDeckAndTag,
    unlockFilter,
    viewPrefs.pinnedFirst,
    viewPrefs.sortBy,
    viewPrefs.sortDir,
  ]);

  const nowIso = new Date().toISOString();
  // Review queue strictly includes unlocked/available cards only
  const dueCards = availableCardsInScope.filter((c) => c.dueDate <= nowIso);
  const currentCard = dueCards[0] ?? null;

  const groupedCards = useMemo(() => {
    const gKey = viewPrefs.groupBy || "none";
    if (gKey === "none") {
      return [{ key: "all", label: "", items: filteredCards }];
    }
    const map = new Map<string, { key: string; label: string; items: Flashcard[] }>();
    const pushItem = (key: string, label: string, c: Flashcard) => {
      const existing = map.get(key);
      if (existing) existing.items.push(c);
      else map.set(key, { key, label, items: [c] });
    };

    for (const c of filteredCards) {
      if (gKey === "deck") {
        const label = c.deckName || "USMLE High-Yield";
        pushItem(`deck-${c.deckId}`, label, c);
      } else if (gKey === "question") {
        const label = c.questionId
          ? c.questionTitle || `Question #${c.questionId}`
          : strings.collectionViews.noGroupLabel;
        pushItem(`q-${c.questionId ?? "none"}`, label, c);
      } else if (gKey === "unlockStatus") {
        const isLocked = c.unlockStatus === "locked";
        pushItem(
          isLocked ? "locked" : "unlocked",
          isLocked
            ? strings.flashcardRules.lockedFilter
            : strings.flashcardRules.availableFilter,
          c
        );
      } else if (gKey === "cardType") {
        pushItem(
          c.cardType,
          c.cardType === "cloze" ? "Cloze" : "Basic",
          c
        );
      } else if (gKey === "tag") {
        if (!c.tags || c.tags.length === 0) {
          pushItem("untagged", strings.collectionViews.noGroupLabel, c);
        } else {
          for (const t of c.tags) {
            pushItem(`tag-${t.id}`, `#${t.name}`, c);
          }
        }
      } else {
        pushItem("all", "", c);
      }
    }

    return Array.from(map.values());
  }, [filteredCards, viewPrefs.groupBy, strings]);

  const targetDeckForNewOrImport =
    selectedDeckId === "ALL" ? decks[0]?.id ?? 1 : selectedDeckId;

  const handleGrade = async (grade: Grade) => {
    if (!currentCard) return;
    const updated = reviewFsrsCard(currentCard.fsrsStateJson, grade);
    setRevealed(false);
    await onReviewCard(
      currentCard.id,
      updated.nextStateJson,
      updated.dueDateIso,
      updated.reps,
      updated.lapses
    );
  };

  const activeDeckTitle =
    selectedDeckId === "ALL"
      ? strings.flashcards.allDecks
      : decks.find((d) => d.id === selectedDeckId)?.name || "USMLE High-Yield";

  const handleExportApkg = async () => {
    if (filteredCards.length === 0) return;
    setExportingApkg(true);
    setImportError(null);
    setImportStatus(null);
    try {
      const { blob, embeddedImageCount } = await generateFlashcardsApkg({
        cards: filteredCards,
        decks:
          selectedDeckId === "ALL"
            ? decks
            : decks.filter((d) => d.id === selectedDeckId),
        options: {
          deckFilterName: activeDeckTitle,
          includeImages: true,
          includeCitations: true,
          imagePlacement: "front",
        },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `uslme_colab_anki_${new Date()
        .toISOString()
        .slice(0, 10)}.apkg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setImportStatus(
        `${strings.flashcardPrint.apkgImageSummary} (${filteredCards.length} cards · ${embeddedImageCount} images embedded)`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to export .apkg package."
      );
    } finally {
      setExportingApkg(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportFlashcardsToAnkiCsv(filteredCards);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uslme_colab_flashcards_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const activeDecks =
      selectedDeckId === "ALL"
        ? decks
        : decks.filter((d) => d.id === selectedDeckId);
    const bundle: ColabShareBundle = {
      schemaVersion: 1,
      app: "USLME-Colab-Q-bank",
      exportedAt: new Date().toISOString(),
      decks: activeDecks.map((d) => ({
        name: d.name,
        description: d.description,
      })),
      flashcards: filteredCards.map((c) => ({
        deckName: c.deckName || "USMLE High-Yield",
        questionTitle: c.questionTitle ?? null,
        sourceExcerpt: c.sourceExcerpt,
        sourceType: c.sourceType,
        cardType: c.cardType,
        front: c.front,
        back: c.back,
        imageWebp: c.imageWebp,
        imageUrl: c.imageUrl,
        imageCitation: c.imageCitation,
        unlockStatus: c.unlockStatus,
        unlockTrigger: c.unlockTrigger,
        unlockOptionLetter: c.unlockOptionLetter,
      })),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uslme_colab_deck_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportStatus(null);
    try {
      const count = await onImportCardsFile(file, targetDeckForNewOrImport);
      setImportStatus(`Imported ${count} flashcards into selected deck.`);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to import flashcards."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleTogglePin = async (cardId: number) => {
    await toggleEntityPinned("flashcard", cardId);
    await onDataChanged?.();
  };

  const handleUnlockSingle = async (cardId: number) => {
    await manuallyUnlockFlashcards([cardId]);
    await onDataChanged?.();
  };

  const handleLockSingle = async (cardId: number) => {
    await setFlashcardsLockState([cardId], true);
    await onDataChanged?.();
  };

  const toggleSelectId = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);

  const handleBulkMoveDeck = async () => {
    const dId = Number(bulkDeckId);
    if (!dId || selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkMoveFlashcardsToDeck(selectedArray, dId);
      setBulkDeckId("");
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkAssignTag = async () => {
    const tId = Number(bulkTagId);
    if (!tId || selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkAssignTagToEntities("flashcard", selectedArray, tId);
      setBulkTagId("");
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkUnlock = async () => {
    if (selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await manuallyUnlockFlashcards(selectedArray);
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkDeleteEntities("flashcard", selectedArray);
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const visibleCols = useMemo(
    () => new Set(viewPrefs.visibleColumns),
    [viewPrefs.visibleColumns]
  );

  const previews = currentCard
    ? getFsrsPreview(currentCard.fsrsStateJson)
    : null;

  const editingQuestionObj = useMemo(() => {
    const qId = editingCard?.questionId;
    if (!qId) return undefined;
    return questions.find((q) => q.id === qId);
  }, [editingCard?.questionId, questions]);

  const renderCardActions = (c: Flashcard, compact = false) => {
    const isLocked = c.unlockStatus === "locked";
    const btnPad = compact ? "p-1" : "p-1.5";
    return (
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void handleTogglePin(c.id)}
          title={c.isPinned ? strings.collectionViews.unpinBtn : strings.collectionViews.pinBtn}
          aria-label={c.isPinned ? strings.collectionViews.unpinBtn : strings.collectionViews.pinBtn}
          className={`rounded-md ${btnPad} cursor-pointer ${
            c.isPinned
              ? "text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400"
              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          }`}
        >
          <Pin className="h-3.5 w-3.5" />
        </button>
        {isLocked ? (
          <button
            type="button"
            onClick={() => void handleUnlockSingle(c.id)}
            title={strings.flashcardRules.unlockNowBtn}
            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer whitespace-nowrap dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
          >
            <Unlock className="h-3 w-3" />
            {!compact && <span>{strings.flashcardRules.unlockNowBtn}</span>}
          </button>
        ) : (
          c.questionId && (
            <button
              type="button"
              onClick={() => void handleLockSingle(c.id)}
              title={strings.flashcardRules.lockedBadge}
              className={`rounded-md ${btnPad} text-slate-400 hover:bg-slate-100 hover:text-amber-700 cursor-pointer dark:hover:bg-slate-800`}
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => void handleCopyCardText(c)}
          aria-label={strings.media.copyTextBtn}
          title={strings.media.copyTextBtn}
          className={`rounded-md ${btnPad} text-slate-500 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-300`}
        >
          {copiedCardId === c.id ? (
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveDraft(null);
            setEditingCard(c);
          }}
          aria-label={strings.bank.edit}
          title={strings.bank.edit}
          className={`rounded-md ${btnPad} text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setSharePayload({ kind: "flashcard", card: c })}
          aria-label={strings.bank.share}
          title={strings.bank.share}
          className={`rounded-md ${btnPad} text-slate-500 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800`}
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>
        {c.questionId && (
          <button
            type="button"
            onClick={() => void onOpenQuestion(c.questionId!)}
            className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:text-sky-400"
          >
            Q
          </button>
        )}
        <button
          type="button"
          onClick={() => setConfirmDeleteCard(c)}
          aria-label="Delete card"
          className={`rounded-md ${btnPad} text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const renderCardsSection = (items: Flashcard[]) => {
    if (viewPrefs.viewMode === "table_responsive" || viewPrefs.viewMode === "table_compact") {
      const isCompact = viewPrefs.viewMode === "table_compact";
      return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Mobile stacked cards fallback for responsive table on <768px */}
          {!isCompact && (
            <div className="divide-y divide-slate-200 md:hidden dark:divide-slate-800">
              {items.map((c) => {
                const isLocked = c.unlockStatus === "locked";
                const isHighlighted = highlightedCardId === c.id;
                return (
                  <div
                    key={c.id}
                    data-flashcard-id={c.id}
                    className={`p-3.5 space-y-2 transition-shadow ${
                      isHighlighted
                        ? "ring-2 ring-inset ring-sky-500 bg-sky-50/40 dark:bg-sky-950/30"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        {selectionMode && (
                          <input
                            type="checkbox"
                            checked={selectedIds.has(c.id)}
                            onChange={() => toggleSelectId(c.id)}
                            className="mt-1 h-4 w-4 accent-sky-600"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {c.front}
                          </div>
                          {c.back && (
                            <p className="mt-0.5 text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                              {c.back}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-1.5">
                        <span className="font-medium text-sky-700 dark:text-sky-400">
                          {c.deckName || "USMLE High-Yield"}
                        </span>
                        <span>·</span>
                        <span>{c.cardType === "cloze" ? "Cloze" : "Basic"}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{c.dueDate.slice(0, 10)}</span>
                        {isLocked && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              {strings.flashcardRules.lockedBadge}
                            </span>
                          </>
                        )}
                      </div>
                      {renderCardActions(c, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Table view */}
          <div className={`${!isCompact ? "hidden md:block" : ""} overflow-x-auto`}>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  {selectionMode && <th className="w-8 px-3 py-2" />}
                  {visibleCols.has("front") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5"}>Front</th>
                  )}
                  {visibleCols.has("back") && !isCompact && (
                    <th className="px-4 py-2.5">Back</th>
                  )}
                  {visibleCols.has("deck") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Deck</th>
                  )}
                  {visibleCols.has("type") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Type</th>
                  )}
                  {visibleCols.has("status") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Status</th>
                  )}
                  {visibleCols.has("due") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Due</th>
                  )}
                  {visibleCols.has("reps") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Reps</th>
                  )}
                  {visibleCols.has("tags") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Tags</th>
                  )}
                  <th className={`${isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5"} text-right`}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((c) => {
                  const isLocked = c.unlockStatus === "locked";
                  const isHighlighted = highlightedCardId === c.id;
                  const rowPad = isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5";
                  return (
                    <tr
                      key={c.id}
                      data-flashcard-id={c.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                        isHighlighted
                          ? "bg-sky-50/70 ring-2 ring-inset ring-sky-500 dark:bg-sky-950/40"
                          : ""
                      }`}
                    >
                      {selectionMode && (
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(c.id)}
                            onChange={() => toggleSelectId(c.id)}
                            className="h-3.5 w-3.5 accent-sky-600"
                          />
                        </td>
                      )}
                      {visibleCols.has("front") && (
                        <td className={`${rowPad} max-w-[280px]`}>
                          <div className="truncate font-semibold text-slate-900 dark:text-slate-100">
                            {c.front}
                          </div>
                        </td>
                      )}
                      {visibleCols.has("back") && !isCompact && (
                        <td className="px-4 py-2.5 max-w-[240px]">
                          <div className="truncate text-slate-600 dark:text-slate-400">
                            {c.back}
                          </div>
                        </td>
                      )}
                      {visibleCols.has("deck") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap text-sky-700 dark:text-sky-400`}>
                          {c.deckName || "USMLE High-Yield"}
                        </td>
                      )}
                      {visibleCols.has("type") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap text-slate-600 dark:text-slate-400`}>
                          {c.cardType === "cloze" ? "Cloze" : "Basic"}
                        </td>
                      )}
                      {visibleCols.has("status") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap`}>
                          <span
                            className={`font-medium ${
                              isLocked
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-emerald-700 dark:text-emerald-400"
                            }`}
                          >
                            {isLocked
                              ? strings.flashcardRules.lockedBadge
                              : strings.flashcardRules.availableFilter}
                          </span>
                        </td>
                      )}
                      {visibleCols.has("due") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-400`}>
                          {c.dueDate.slice(0, 10)}
                        </td>
                      )}
                      {visibleCols.has("reps") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-400`}>
                          {c.reps}
                        </td>
                      )}
                      {visibleCols.has("tags") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} max-w-[160px] truncate font-mono text-[11px] text-slate-500`}>
                          {(c.tags ?? []).map((t) => `#${t.name}`).join(" ")}
                        </td>
                      )}
                      <td className={`${rowPad} text-right`}>
                        <div className="inline-flex justify-end">
                          {renderCardActions(c, isCompact)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (viewPrefs.viewMode === "cards" || viewPrefs.viewMode === "grid") {
      const gridClass =
        viewPrefs.viewMode === "grid"
          ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-4 md:grid-cols-2";
      return (
        <div className={gridClass}>
          {items.map((c) => {
            const thumbSrc = resolveDisplayImage(c.imageWebp, c.imageUrl);
            const isLocked = c.unlockStatus === "locked";
            const isHighlighted = highlightedCardId === c.id;
            return (
              <div
                key={c.id}
                data-flashcard-id={c.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-4 dark:bg-slate-900 space-y-3 transition-shadow ${
                  isHighlighted
                    ? "border-sky-500 ring-2 ring-sky-500"
                    : isLocked
                    ? "border-amber-200 dark:border-amber-900/60"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {selectionMode && (
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c.id)}
                          onChange={() => toggleSelectId(c.id)}
                          className="mt-1 h-4 w-4 accent-sky-600 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-3">
                          {c.front}
                        </div>
                        {c.back && (
                          <div className="text-xs text-slate-600 line-clamp-3 dark:text-slate-400">
                            {c.back}
                          </div>
                        )}
                      </div>
                    </div>
                    {thumbSrc && (
                      <img
                        src={thumbSrc}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-950"
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-x-1.5 min-w-0">
                    <span className="font-medium text-sky-700 dark:text-sky-400">
                      {c.deckName || "USMLE High-Yield"}
                    </span>
                    <span>·</span>
                    <span>{c.cardType === "cloze" ? "Cloze" : "Basic"}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{c.dueDate.slice(0, 10)}</span>
                    {isLocked && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {strings.flashcardRules.lockedBadge}
                          {c.unlockOptionLetter ? ` (${c.unlockOptionLetter})` : ""}
                        </span>
                      </>
                    )}
                  </div>
                  {renderCardActions(c, true)}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    // Default: "list" view
    return (
      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {items.map((c) => {
          const thumbSrc = resolveDisplayImage(c.imageWebp, c.imageUrl);
          const isLocked = c.unlockStatus === "locked";
          const isHighlighted = highlightedCardId === c.id;
          return (
            <div
              key={c.id}
              data-flashcard-id={c.id}
              className={`flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between transition-shadow ${
                isHighlighted
                  ? "ring-2 ring-inset ring-sky-500 bg-sky-50/40 dark:bg-sky-950/30"
                  : ""
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {selectionMode && (
                  <input
                    type="checkbox"
                    checked={selectedIds.has(c.id)}
                    onChange={() => toggleSelectId(c.id)}
                    className="mt-1 h-4 w-4 accent-sky-600 shrink-0"
                  />
                )}
                {thumbSrc && (
                  <img
                    src={thumbSrc}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-950"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {c.front}
                  </div>
                  {c.back && (
                    <div className="text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                      {c.back}
                    </div>
                  )}
                  {c.imageCitation && (
                    <div className="text-[11px] text-slate-500 truncate dark:text-slate-400">
                      {strings.media.sourcePrefix}: {c.imageCitation}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                    <span className="font-medium text-sky-700 dark:text-sky-400">
                      {c.deckName || "USMLE High-Yield"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{c.cardType === "cloze" ? "Cloze" : "Basic"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Due: {c.dueDate.slice(0, 10)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {c.reps} reps
                    </span>
                    {isLocked && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {strings.flashcardRules.lockedBadge}
                          {c.unlockOptionLetter ? ` (${c.unlockOptionLetter})` : ""}
                        </span>
                      </>
                    )}
                    {(c.tags ?? []).map((tg) => (
                      <React.Fragment key={tg.id}>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          #{tg.name}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {renderCardActions(c, false)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {strings.flashcards.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
              {dueCards.length}
            </span>{" "}
            {strings.flashcards.dueNow} ·{" "}
            <span className="font-mono tabular-nums">
              {availableCardsInScope.length}
            </span>{" "}
            {strings.flashcards.totalInDeck}
            {lockedCountInScope > 0 && (
              <>
                {" · "}
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {lockedCountInScope}
                </span>{" "}
                {strings.flashcardRules.lockedFilter}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode("review")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                mode === "review"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {strings.flashcards.reviewTab} ({dueCards.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("browse")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                mode === "browse"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {strings.flashcards.browseTab} ({filteredCards.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowDeckManager((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
              showDeckManager
                ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {strings.flashcards.manageDecks}
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Upload className="h-3.5 w-3.5" />
            {strings.flashcards.importCards}
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,.csv,.tsv,.txt"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportApkg}
            disabled={filteredCards.length === 0 || exportingApkg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
          >
            {exportingApkg ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {strings.flashcards.exportApkg}
          </button>

          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            disabled={filteredCards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Scissors className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
            {strings.flashcards.printCardsBtn}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredCards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Download className="h-3.5 w-3.5" />
            {strings.flashcards.exportCsv}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={filteredCards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Download className="h-3.5 w-3.5" />
            {strings.flashcards.exportJson}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDraft(null);
              setEditingCard(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
          >
            <Plus className="h-3.5 w-3.5" />
            {strings.flashcards.newCard}
          </button>
        </div>
      </div>

      {/* Deck, Tag & Unlock Status Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedDeckId("ALL");
            setRevealed(false);
          }}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
            selectedDeckId === "ALL"
              ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          {strings.flashcards.allDecks} ({flashcards.length})
        </button>
        {decks.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => {
              setSelectedDeckId(d.id);
              setRevealed(false);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedDeckId === d.id
                ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {d.name} ·{" "}
            <span className="font-mono tabular-nums">
              {d.dueCount ?? 0}/{d.cardCount ?? 0}
            </span>
          </button>
        ))}

        {tags.length > 0 && (
          <select
            value={selectedTagId}
            onChange={(e) => {
              setSelectedTagId(
                e.target.value === "ALL" ? "ALL" : Number(e.target.value)
              );
              setRevealed(false);
            }}
            aria-label={strings.tagsManager.filterByTag}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">{strings.tagsManager.allTagsFilter}</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.name}
              </option>
            ))}
          </select>
        )}

        {mode === "browse" && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ["all", strings.flashcardRules.allFilter],
                ["available", strings.flashcardRules.availableFilter],
                ["locked", `${strings.flashcardRules.lockedFilter} (${lockedCountInScope})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setUnlockFilter(val)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  unlockFilter === val
                    ? "bg-sky-700 text-white dark:bg-sky-600"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {onOpenTagManager && (
          <button
            type="button"
            onClick={onOpenTagManager}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <TagIcon className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
            {strings.tagsManager.openBtn}
          </button>
        )}
      </div>

      {importStatus && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {importStatus}
        </div>
      )}
      {importError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {importError}
        </div>
      )}

      {/* Deck Manager Panel */}
      {showDeckManager && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.flashcards.manageDecks}
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newDeckName.trim()) return;
                await onCreateDeck(newDeckName);
                setNewDeckName("");
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder={strings.flashcards.newDeckPlaceholder}
                className="w-56 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={!newDeckName.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {strings.flashcards.createDeck}
              </button>
            </form>
          </div>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {decks.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
              >
                {editingDeckId === d.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={editingDeckName}
                      onChange={(e) => setEditingDeckName(e.target.value)}
                      className="flex-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (editingDeckName.trim()) {
                          await onRenameDeck(d.id, editingDeckName, d.description);
                        }
                        setEditingDeckId(null);
                      }}
                      className="rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDeckId(null)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {d.name}
                      </span>
                      <span className="ml-2 font-mono text-slate-500 tabular-nums">
                        ({d.cardCount ?? 0} cards)
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDeckId(d.id);
                          setEditingDeckName(d.name);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {d.id !== 1 && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDeck(d)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === "review" ? (
        currentCard ? (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {currentCard.deckName || "USMLE High-Yield"} ·{" "}
                  {currentCard.cardType === "cloze" ? "Cloze" : "Basic"} · Reps:{" "}
                  {currentCard.reps}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => speakOffline(currentCard.front, "en-US")}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-700 cursor-pointer dark:text-slate-400"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {strings.simulator.listen}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCardText(currentCard)}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-700 cursor-pointer whitespace-nowrap dark:text-slate-400"
                  >
                    {copiedCardId === currentCard.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        {strings.media.copiedTextToast}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {strings.media.copyTextBtn}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCard(currentCard)}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-700 cursor-pointer dark:text-slate-400"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {strings.bank.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSharePayload({ kind: "flashcard", card: currentCard })
                    }
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-700 cursor-pointer dark:text-slate-400"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {strings.bank.share}
                  </button>
                  {currentCard.questionId && (
                    <button
                      type="button"
                      onClick={() => onOpenQuestion(currentCard.questionId!)}
                      className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                    >
                      {strings.flashcards.viewOriginalQuestion}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="py-4 text-lg font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                {currentCard.cardType === "cloze"
                  ? renderClozeFront(currentCard.front, revealed)
                  : currentCard.front}
              </div>

              {(currentCard.imageWebp || currentCard.imageUrl) && (
                <ResilientClinicalImage
                  imageWebp={currentCard.imageWebp}
                  imageUrl={currentCard.imageUrl}
                  imageCitation={currentCard.imageCitation}
                  alt="Clinical flashcard figure"
                  maxHeightClass="max-h-60"
                  strings={strings.media}
                />
              )}

              {revealed ? (
                <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
                  {currentCard.back && (
                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {currentCard.back}
                    </div>
                  )}

                  {currentCard.sourceExcerpt && (
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Source excerpt: "{currentCard.sourceExcerpt}"
                    </p>
                  )}

                  {previews && (
                    <div className="grid grid-cols-2 gap-2.5 pt-3 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => handleGrade(Rating.Again)}
                        className="flex flex-col items-center rounded-lg border border-red-200 bg-red-50 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        <span>{strings.flashcards.again}</span>
                        <span className="mt-0.5 font-mono text-[11px] font-normal">
                          {previews[Rating.Again]}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGrade(Rating.Hard)}
                        className="flex flex-col items-center rounded-lg border border-amber-200 bg-amber-50 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        <span>{strings.flashcards.hard}</span>
                        <span className="mt-0.5 font-mono text-[11px] font-normal">
                          {previews[Rating.Hard]}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGrade(Rating.Good)}
                        className="flex flex-col items-center rounded-lg border border-sky-200 bg-sky-50 py-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300"
                      >
                        <span>{strings.flashcards.good}</span>
                        <span className="mt-0.5 font-mono text-[11px] font-normal">
                          {previews[Rating.Good]}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGrade(Rating.Easy)}
                        className="flex flex-col items-center rounded-lg border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <span>{strings.flashcards.easy}</span>
                        <span className="mt-0.5 font-mono text-[11px] font-normal">
                          {previews[Rating.Easy]}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    <RotateCw className="h-4 w-4" />
                    {strings.flashcards.showAnswer}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {strings.flashcards.allCaughtUpTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {strings.flashcards.allCaughtUpDesc}
            </p>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <CollectionToolbar
            prefs={viewPrefs}
            onChangePrefs={handlePrefsChange}
            groupOptions={[
              { value: "none", label: strings.collectionViews.groupNone },
              { value: "deck", label: "Deck" },
              { value: "question", label: "Question" },
              { value: "unlockStatus", label: strings.flashcardRules.releaseModeLabel },
              { value: "cardType", label: "Card Type" },
              { value: "tag", label: "Tag" },
            ]}
            sortOptions={[
              { value: "due", label: strings.collectionViews.sortDue },
              { value: "created", label: strings.collectionViews.sortCreated },
              { value: "title", label: strings.collectionViews.sortTitle },
            ]}
            columnOptions={[
              { value: "front", label: "Front" },
              { value: "back", label: "Back" },
              { value: "deck", label: "Deck" },
              { value: "type", label: "Type" },
              { value: "status", label: "Status" },
              { value: "due", label: "Due" },
              { value: "reps", label: "Reps" },
              { value: "tags", label: "Tags" },
            ]}
            savedViews={savedViews}
            onApplySavedView={handleApplySavedView}
            onSaveCurrentView={handleSaveCurrentView}
            onDeleteSavedView={handleDeleteSavedView}
            onExpandAllGroups={() => setCollapsedGroups({})}
            onCollapseAllGroups={() => {
              const allCollapsed: Record<string, boolean> = {};
              for (const g of groupedCards) allCollapsed[g.key] = true;
              setCollapsedGroups(allCollapsed);
            }}
            selectionMode={selectionMode}
            onToggleSelectionMode={() => {
              setSelectionMode((v) => !v);
              setSelectedIds(new Set());
            }}
            selectedCount={selectedIds.size}
            totalCount={filteredCards.length}
            onSelectAll={() =>
              setSelectedIds(new Set(filteredCards.map((c) => c.id)))
            }
            onClearSelection={() => setSelectedIds(new Set())}
            strings={strings.collectionViews}
          />

          {filteredCards.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No flashcards in this view yet.
            </div>
          ) : viewPrefs.groupBy === "none" ? (
            renderCardsSection(filteredCards)
          ) : (
            <div className="space-y-4">
              {groupedCards.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.key]);
                const groupLockedIds = group.items
                  .filter((x) => x.unlockStatus === "locked")
                  .map((x) => x.id);
                return (
                  <div key={group.key} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group.key]: !prev[group.key],
                          }))
                        }
                        className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer dark:text-slate-100"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 text-slate-500" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-500" />
                        )}
                        <span>{group.label}</span>
                        <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                          ({group.items.length})
                        </span>
                      </button>

                      {groupLockedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await manuallyUnlockFlashcards(groupLockedIds);
                            await onDataChanged?.();
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer dark:border-amber-800 dark:bg-slate-950 dark:text-amber-300"
                        >
                          <Unlock className="h-3 w-3" />
                          {strings.flashcardRules.unlockNowBtn} ({groupLockedIds.length})
                        </button>
                      )}
                    </div>
                    {!isCollapsed && renderCardsSection(group.items)}
                  </div>
                );
              })}
            </div>
          )}

          {/* Floating Bulk Action Bar */}
          {selectionMode && selectedIds.size > 0 && (
            <div className="sticky bottom-20 lg:bottom-4 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300 bg-slate-900 px-4 py-2.5 text-xs text-white shadow-lg dark:border-sky-700">
              <span className="font-mono font-semibold tabular-nums">
                {strings.collectionViews.selectedCountLabel.replace(
                  "{count}",
                  String(selectedIds.size)
                )}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  <select
                    value={bulkDeckId}
                    onChange={(e) => setBulkDeckId(e.target.value)}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white focus:outline-none"
                  >
                    <option value="">{strings.collectionViews.bulkMoveDeck}...</option>
                    {decks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {bulkDeckId && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkMoveDeck()}
                      className="rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      OK
                    </button>
                  )}
                </div>

                {tags.length > 0 && (
                  <div className="flex items-center gap-1">
                    <select
                      value={bulkTagId}
                      onChange={(e) => setBulkTagId(e.target.value)}
                      className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white focus:outline-none"
                    >
                      <option value="">{strings.collectionViews.bulkAssignTag}...</option>
                      {tags.map((t) => (
                        <option key={t.id} value={t.id}>
                          #{t.name}
                        </option>
                      ))}
                    </select>
                    {bulkTagId && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkAssignTag()}
                        className="rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                      >
                        OK
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkUnlock()}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  {strings.collectionViews.bulkUnlock}
                </button>

                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {strings.collectionViews.bulkDelete}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <FlashcardCreatorModal
        open={createOpen || Boolean(editingCard)}
        editingCard={editingCard}
        initialDraft={activeDraft}
        onClose={() => {
          setCreateOpen(false);
          setEditingCard(null);
          setActiveDraft(null);
        }}
        initialExcerpt=""
        sourceType="manual"
        questionId={editingCard?.questionId ?? null}
        questionOptions={editingQuestionObj?.options}
        mediaStrings={strings.media}
        strings={strings}
        autosaveEnabled={autosaveEnabled}
        defaultReleaseMode={defaultReleaseMode}
        onDraftsChanged={onDraftsChanged}
        decks={decks}
        tags={tags}
        defaultDeckId={targetDeckForNewOrImport}
        targetLang={targetLang}
        isGoogleConnected={isGoogleConnected}
        onRequestGoogleSignIn={onRequestGoogleSignIn}
        onCreateTag={onCreateTag}
        onOpenTagManager={onOpenTagManager}
        onSave={onCreateFlashcard}
        onUpdate={onUpdateFlashcard}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteDeck)}
        title="Delete Flashcard Deck?"
        description={`Deleting "${confirmDeleteDeck?.name}" will also permanently delete all ${
          confirmDeleteDeck?.cardCount ?? 0
        } flashcards inside this deck.`}
        danger
        confirmLabel="Delete Deck"
        cancelLabel={strings.register.cancel}
        onConfirm={async () => {
          if (confirmDeleteDeck) {
            await onDeleteDeck(confirmDeleteDeck.id);
            if (selectedDeckId === confirmDeleteDeck.id) {
              setSelectedDeckId("ALL");
            }
            setConfirmDeleteDeck(null);
          }
        }}
        onCancel={() => setConfirmDeleteDeck(null)}
      />

      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />

      <FlashcardPrintModal
        open={printModalOpen}
        cards={filteredCards}
        dueCards={dueCards}
        deckTitle={activeDeckTitle}
        strings={strings}
        onClose={() => setPrintModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteCard)}
        title="Delete Flashcard?"
        description="Remove this flashcard from your FSRS deck?"
        danger
        confirmLabel="Delete Card"
        cancelLabel={strings.register.cancel}
        onConfirm={async () => {
          if (confirmDeleteCard) {
            await onDeleteCard(confirmDeleteCard.id);
            setConfirmDeleteCard(null);
          }
        }}
        onCancel={() => setConfirmDeleteCard(null)}
      />

      <ConfirmModal
        open={confirmBulkDelete}
        title={strings.collectionViews.bulkDelete}
        description={`${selectedIds.size} flashcards will be permanently deleted.`}
        danger
        confirmLabel={strings.collectionViews.bulkDelete}
        cancelLabel={strings.register.cancel}
        onConfirm={handleBulkDelete}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
