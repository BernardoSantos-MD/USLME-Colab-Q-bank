import { useState, useEffect, useCallback, useRef } from "react";
import type { User } from "firebase/auth";
import { TopNav, type AppView } from "./components/TopNav";
import { QuestionBankView } from "./components/QuestionBankView";
import { RegisterQuestionView } from "./components/RegisterQuestionView";
import { BlockBuilderView } from "./components/BlockBuilderView";
import { ExamSimulatorView } from "./components/ExamSimulatorView";
import { FlashcardsView } from "./components/FlashcardsView";
import { StudyNotesView } from "./components/StudyNotesView";
import { AnalyticsView } from "./components/AnalyticsView";
import { SettingsSyncView } from "./components/SettingsSyncView";
import { AuthGateModal } from "./components/AuthGateModal";
import { BlockPdfExportModal } from "./components/BlockPdfExportModal";
import { HelpCenterDrawer } from "./components/HelpCenterDrawer";
import { ContextualTipBanner } from "./components/ContextualTipBanner";
import { TagManagerModal } from "./components/TagManagerModal";
import { StudyCheckinModal } from "./components/StudyCheckinModal";
import { DraftsDrawerModal } from "./components/DraftsDrawerModal";
import { OfflineIndicator } from "./components/PWAInstallButton";
import { getStrings } from "./i18n/translations";
import { useDeviceFormat } from "./utils/deviceFormat";
import {
  ensureDriveAccessToken,
  getKeepGoogleSession,
  googleSignIn,
  hasDriveAccessToken,
  initAuth,
  logout,
  setActiveAiRoutingPrefs,
  setKeepGoogleSession,
  subscribeDriveTokenState,
} from "./services/googleAuth";
import {
  getAutoSyncSettings,
  markLocalSyncDirty,
  resolveAutoSyncConflict,
  runAutoSync,
  saveAutoSyncSettings,
  type AutoSyncSettings,
} from "./services/autoSync";
import type {
  AnalyticsData,
  AutoSyncSnapshot,
  Block,
  BlockFilters,
  BlockItem,
  BlockMode,
  ContentEntityType,
  CustomPrompt,
  DraftRecord,
  ErrorReason,
  Flashcard,
  FlashcardDeck,
  NoteTemplate,
  Question,
  SimilarityFolder,
  StudyActivityView,
  StudyCheckinMethod,
  StudyNote,
  StudySession,
  StudyStation,
  Tag,
  TagWithUsage,
  UserPreferences,
} from "./types/qbank";
import {
  addChatMessage,
  buildColabBundle,
  buildRestorePointSnapshot,
  checkInStudySession,
  checkOutStudySession,
  completeBlock,
  createBlock,
  createDeck,
  createFlashcard,
  createTag,
  deleteBlock,
  deleteCustomPrompt,
  deleteDeck,
  deleteFlashcard,
  deleteNoteTemplate,
  deleteQuestion,
  deleteStudyNote,
  deleteStudySession,
  deleteStudyStation,
  deleteTag,
  exportSqliteFile,
  getActiveStudySession,
  getAllBlocks,
  getAllDecks,
  getAllFlashcards,
  getAllNoteTemplates,
  getAllPrompts,
  getAllQuestions,
  getAllStudyNotes,
  getAllStudySessions,
  getAllStudyStations,
  getAllTags,
  getAnalyticsData,
  getBlockWithItems,
  getChatMessages,
  getDb,
  getPreferences,
  getTagsWithUsageCounts,
  importColabBundle,
  importFlashcardsFromFile,
  importSqliteBytes,
  importSqliteFile,
  markBlockItemHintUsed,
  renameDeck,
  resetDemoDatabase,
  restoreFromSnapshot,
  saveCustomPrompt,
  saveNoteTemplate,
  savePreferences,
  saveQuestion,
  saveStudyNote,
  saveStudyStation,
  submitBlockItemAnswer,
  subscribeDbMutations,
  syncOfficialUsmleTags,
  toggleBlockItemFlag,
  toggleQuestionFlag,
  toggleStudyCheckinByCode,
  toggleStudyNoteArchived,
  updateBlockItemStrike,
  updateBlockItemTimeSpent,
  updateBlockTimeElapsed,
  updateFlashcard,
  updateFlashcardSchedule,
  updateQuestionDifficultyFeedback,
  updateQuestionHint,
  updateQuestionNotesAndError,
  updateQuestionReview,
  updateTag,
  type SaveQuestionInput,
} from "./db/sqlite";
import {
  applyQuestionSolveFlashcardUnlock,
  bulkSetNotesArchived,
  countActiveDrafts,
  deleteSimilarityFolder,
  getAllSimilarityFolders,
  getFolderStatisticsMap,
  purgeArchivedDrafts,
  saveSimilarityFolder,
  seedUsmleSimilarityPresets,
} from "./db/extendedDb";
import {
  listLocalRestorePoints,
  loadSessionState,
  markAutoDailyBackupDone,
  saveLocalRestorePoint,
  saveSessionState,
  shouldCreateAutoDailyBackup,
} from "./utils/sessionContinuity";
import {
  dismissTipForScreenState,
  loadHelpState,
  resetDismissedTipsState,
  setDevicePreviewOverrideState,
  setExperienceLevelState,
  toggleManualQuickStartStepState,
  type HelpGuideId,
  type HelpState,
} from "./utils/helpState";
import {
  formatDateTimeInTimezone,
  getConfiguredTimezone,
  setConfiguredTimezone,
} from "./utils/timezone";

interface NavigationHistoryEntry {
  view: AppView;
  label: string;
  noteId?: number;
  noteEditorOpen?: boolean;
  flashcardId?: number;
  editingQuestionId?: number | null;
  blockId?: number | null;
  blockItemIndex?: number;
  blocksSubTab?: "builder" | "history";
  scrollY?: number;
}

const MAX_NAV_HISTORY = 30;

const DEFAULT_PREFS: UserPreferences = {
  uiLang: "en",
  targetLang: "pt-BR",
  darkMode: false,
  accessMode: "anonymous",
  reviewerName: "",
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<AppView>("bank");

  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [hasDriveToken, setHasDriveToken] = useState(() =>
    hasDriveAccessToken()
  );
  const [keepGoogleSession, setKeepGoogleSessionState] = useState(() =>
    getKeepGoogleSession()
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [tagsWithUsage, setTagsWithUsage] = useState<TagWithUsage[]>([]);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [studyNotes, setStudyNotes] = useState<StudyNote[]>([]);
  const [noteTemplates, setNoteTemplates] = useState<NoteTemplate[]>([]);
  const [prompts, setPrompts] = useState<CustomPrompt[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [studyStations, setStudyStations] = useState<StudyStation[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [activeStudySession, setActiveStudySession] =
    useState<StudySession | null>(null);
  const [checkinElapsedSec, setCheckinElapsedSec] = useState(0);
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [checkinToast, setCheckinToast] = useState<string | null>(null);
  const [unlockToast, setUnlockToast] = useState<string | null>(null);

  const [similarityFolders, setSimilarityFolders] = useState<SimilarityFolder[]>([]);
  const [folderStats, setFolderStats] = useState<
    Record<number, { questionCount: number; noteCount: number; accuracyPct: number | null }>
  >({});
  const [activeDraftsCount, setActiveDraftsCount] = useState(0);
  const [draftsDrawerOpen, setDraftsDrawerOpen] = useState(false);
  const [activeResumeDraft, setActiveResumeDraft] = useState<DraftRecord | null>(null);
  const [plannerInitialFolderId, setPlannerInitialFolderId] = useState<number | null>(null);

  const [autoSyncSettings, setAutoSyncSettings] = useState<AutoSyncSettings>(
    () => getAutoSyncSettings()
  );
  const [autoSyncBusy, setAutoSyncBusy] = useState(false);
  const [autoSyncConflict, setAutoSyncConflict] = useState<{
    localSnapshot: AutoSyncSnapshot;
    remoteSnapshot: AutoSyncSnapshot;
    remoteFileId?: string;
  } | null>(null);

  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [activeBlockData, setActiveBlockData] = useState<{
    block: Block;
    items: BlockItem[];
  } | null>(null);
  const [simulatorIndexByBlock, setSimulatorIndexByBlock] = useState<
    Record<number, number>
  >({});
  const [blocksSubTab, setBlocksSubTab] = useState<"builder" | "history">(
    "builder"
  );
  const [pdfExportTarget, setPdfExportTarget] = useState<{
    block: Block;
    items: BlockItem[];
    isTimedLocked: boolean;
  } | null>(null);

  // Header Back navigation history stack & deep-link focus requests
  const [navHistory, setNavHistory] = useState<NavigationHistoryEntry[]>([]);
  const [focusNoteRequest, setFocusNoteRequest] = useState<{
    noteId: number;
    openEditor?: boolean;
    nonce: number;
  } | null>(null);
  const [focusFlashcardRequest, setFocusFlashcardRequest] = useState<{
    flashcardId: number;
    nonce: number;
  } | null>(null);

  const detectedDeviceFormat = useDeviceFormat();
  const [helpState, setHelpState] = useState<HelpState>(() => loadHelpState());
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);
  const [helpInitialGuide, setHelpInitialGuide] =
    useState<HelpGuideId | null>(null);
  const [hasLocalBackup, setHasLocalBackup] = useState(false);

  const effectiveHelpDeviceFormat =
    helpState.devicePreviewOverride === "auto"
      ? detectedDeviceFormat
      : helpState.devicePreviewOverride;

  const autoSyncRunningRef = useRef(false);
  const autoSyncDebounceRef = useRef<number | null>(null);
  const activeBlockIdRef = useRef<number | null>(null);

  useEffect(() => {
    activeBlockIdRef.current = activeBlockData?.block.id ?? null;
  }, [activeBlockData?.block.id]);

  useEffect(() => {
    if (!activeStudySession) {
      setCheckinElapsedSec(0);
      return;
    }
    const compute = () =>
      Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(activeStudySession.startedAt).getTime()) / 1000
        )
      );
    setCheckinElapsedSec(compute());
    const id = window.setInterval(() => {
      setCheckinElapsedSec(compute());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeStudySession]);

  const strings = getStrings(preferences.uiLang);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", preferences.darkMode);
  }, [preferences.darkMode]);

  useEffect(() => {
    setActiveAiRoutingPrefs({
      provider: preferences.aiProvider,
      autoFallback: preferences.aiAutoFallback,
      fallbackOrder: preferences.aiFallbackOrder,
    });
  }, [
    preferences.aiProvider,
    preferences.aiAutoFallback,
    preferences.aiFallbackOrder,
  ]);

  useEffect(() => {
    const unsubAuth = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setIsGoogleConnected(Boolean(user));
        setHasDriveToken(Boolean(token) || hasDriveAccessToken());
      },
      () => {
        setGoogleUser(null);
        setIsGoogleConnected(false);
        setHasDriveToken(false);
      }
    );
    const unsubDrive = subscribeDriveTokenState((has) => {
      setHasDriveToken(has);
    });
    return () => {
      unsubAuth();
      unsubDrive();
    };
  }, []);

  const refreshDraftsCount = useCallback(async () => {
    try {
      const cnt = await countActiveDrafts();
      setActiveDraftsCount(cnt);
    } catch {
      // Ignore
    }
  }, []);

  const refreshAll = useCallback(async () => {
    const [
      qs,
      tgs,
      tgsUsage,
      blks,
      fcs,
      dks,
      nts,
      tpls,
      prms,
      anl,
      prefs,
      stations,
      sessions,
      activeSess,
      folders,
      draftsCnt,
    ] = await Promise.all([
      getAllQuestions(),
      getAllTags(),
      getTagsWithUsageCounts(),
      getAllBlocks(),
      getAllFlashcards(),
      getAllDecks(),
      getAllStudyNotes(),
      getAllNoteTemplates(),
      getAllPrompts(),
      getAnalyticsData(),
      getPreferences(),
      getAllStudyStations(),
      getAllStudySessions(),
      getActiveStudySession(),
      getAllSimilarityFolders(),
      countActiveDrafts(),
    ]);
    setQuestions(qs);
    setTags(tgs);
    setTagsWithUsage(tgsUsage);
    setBlocks(blks);
    setFlashcards(fcs);
    setDecks(dks);
    setStudyNotes(nts);
    setNoteTemplates(tpls);
    setPrompts(prms);
    setAnalytics(anl);
    setPreferences(prefs);
    setConfiguredTimezone(prefs.timezone || getConfiguredTimezone());
    setStudyStations(stations);
    setStudySessions(sessions);
    setActiveStudySession(activeSess);
    setSimilarityFolders(folders);
    const computedFolderStats = await getFolderStatisticsMap(folders);
    setFolderStats(computedFolderStats);
    setActiveDraftsCount(draftsCnt);
    try {
      const snaps = await listLocalRestorePoints();
      setHasLocalBackup(snaps.length > 0);
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDb();
        if (!mounted) return;
        await refreshAll();

        // Restore exact previous session ("continuar de onde parei")
        const saved = loadSessionState();
        if (saved && mounted) {
          setSimulatorIndexByBlock(saved.simulatorIndexByBlock || {});
          setBlocksSubTab(saved.blocksSubTab || "builder");

          let restoredBlock: { block: Block; items: BlockItem[] } | null = null;
          if (saved.activeBlockId) {
            restoredBlock = await getBlockWithItems(saved.activeBlockId);
            if (restoredBlock && mounted) {
              setActiveBlockData(restoredBlock);
            }
          }

          if (saved.view === "register" && saved.editingQuestionId) {
            const qs = await getAllQuestions();
            const foundQ = qs.find((q) => q.id === saved.editingQuestionId) ?? null;
            if (mounted) setEditingQuestion(foundQ);
          }

          if (mounted) {
            if (saved.view === "simulator" && !restoredBlock) {
              setView("blocks");
            } else {
              setView(saved.view);
            }
          }
        }

        if (mounted) {
          setReady(true);
        }

        // Handle ?studyCheckin=CODE&method=... deep link (QR / NFC / URL bookmark)
        if (mounted && typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          const deepCode = urlParams.get("studyCheckin")?.trim();
          if (deepCode) {
            const rawMethod = urlParams.get("method");
            const method: StudyCheckinMethod =
              rawMethod === "qr" || rawMethod === "nfc" || rawMethod === "button"
                ? rawMethod
                : "url";
            const res = await toggleStudyCheckinByCode(
              deepCode,
              method,
              "general"
            );
            await refreshAll();
            window.history.replaceState({}, "", window.location.pathname);
            const label = res.session?.stationLabel || deepCode;
            setCheckinToast(
              res.action === "checked_in"
                ? `Check-In: ${label}`
                : `Check-Out: ${label}`
            );
            window.setTimeout(() => setCheckinToast(null), 3500);
          }
        }

        // Silent automatic daily local restore point
        if (shouldCreateAutoDailyBackup()) {
          const todayStamp = formatDateTimeInTimezone(
            new Date(),
            getConfiguredTimezone(),
            { dateOnly: true }
          );
          const autoSnap = await buildRestorePointSnapshot({
            label: `Auto Backup (${todayStamp})`,
            trigger: "auto_daily",
            domains: ["questions", "flashcards", "notes", "config"],
          });
          await saveLocalRestorePoint(autoSnap);
          markAutoDailyBackupDone();
        }
      } catch (err) {
        if (mounted) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Failed to initialize SQLite WASM."
          );
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshAll]);

  const triggerAutoSync = useCallback(
    async (force = false) => {
      if (autoSyncRunningRef.current) return;
      autoSyncRunningRef.current = true;
      setAutoSyncBusy(true);
      try {
        const res = await runAutoSync({ force });
        setAutoSyncSettings(getAutoSyncSettings());
        if (
          res.status === "conflict" &&
          res.localSnapshot &&
          res.remoteSnapshot
        ) {
          setAutoSyncConflict({
            localSnapshot: res.localSnapshot,
            remoteSnapshot: res.remoteSnapshot,
            remoteFileId: res.remoteFileId,
          });
        } else if (
          res.status === "pulled_remote" ||
          res.status === "resolved_merge"
        ) {
          setAutoSyncConflict(null);
          if (activeBlockIdRef.current !== null) {
            const updatedBlock = await getBlockWithItems(activeBlockIdRef.current);
            setActiveBlockData(updatedBlock);
          }
          await refreshAll();
        } else if (
          res.status === "in_sync" ||
          res.status === "pushed_initial" ||
          res.status === "pushed_local"
        ) {
          setAutoSyncConflict(null);
        }
      } finally {
        autoSyncRunningRef.current = false;
        setAutoSyncBusy(false);
      }
    },
    [refreshAll]
  );

  // Mark local changes dirty on DB mutations and debounce AutoSync when online + authorized
  useEffect(() => {
    const unsub = subscribeDbMutations(() => {
      const current = getAutoSyncSettings();
      if (!current.enabled) return;
      markLocalSyncDirty();
      setAutoSyncSettings(getAutoSyncSettings());

      if (autoSyncDebounceRef.current !== null) {
        window.clearTimeout(autoSyncDebounceRef.current);
      }
      if (navigator.onLine && hasDriveAccessToken()) {
        autoSyncDebounceRef.current = window.setTimeout(() => {
          autoSyncDebounceRef.current = null;
          void triggerAutoSync(false);
        }, 3500);
      }
    });
    return () => {
      unsub();
      if (autoSyncDebounceRef.current !== null) {
        window.clearTimeout(autoSyncDebounceRef.current);
      }
    };
  }, [triggerAutoSync]);

  // Run AutoSync on startup/Drive-reconnect and automatically flush pending offline changes when back online
  useEffect(() => {
    if (!ready) return;
    if (autoSyncSettings.enabled && hasDriveToken && navigator.onLine) {
      void triggerAutoSync(false);
    }
    const handleOnline = () => {
      const cur = getAutoSyncSettings();
      if (cur.enabled && hasDriveAccessToken()) {
        void triggerAutoSync(false);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [ready, hasDriveToken, autoSyncSettings.enabled, triggerAutoSync]);

  useEffect(() => {
    if (!ready) return;
    saveSessionState({
      view,
      activeBlockId: activeBlockData?.block.id ?? null,
      editingQuestionId: editingQuestion?.id ?? null,
      blocksSubTab,
      simulatorIndexByBlock,
    });
  }, [
    ready,
    view,
    activeBlockData?.block.id,
    editingQuestion?.id,
    blocksSubTab,
    simulatorIndexByBlock,
  ]);

  const handleUpdatePreferences = async (partial: Partial<UserPreferences>) => {
    const updated = await savePreferences(partial);
    setPreferences(updated);
    setConfiguredTimezone(updated.timezone || getConfiguredTimezone());
  };

  const handleToggleKeepGoogleSession = async (keep: boolean) => {
    setKeepGoogleSessionState(keep);
    await setKeepGoogleSession(keep);
  };

  const handleGoogleSignIn = async (keepSession?: boolean) => {
    const keep =
      typeof keepSession === "boolean" ? keepSession : keepGoogleSession;
    setKeepGoogleSessionState(keep);
    const result = await googleSignIn(keep);
    if (result) {
      setGoogleUser(result.user);
      setIsGoogleConnected(true);
      setHasDriveToken(hasDriveAccessToken());
      await handleUpdatePreferences({ accessMode: "google" });
      setAuthModalOpen(false);
    }
  };

  const handleAuthorizeDrive = async (): Promise<boolean> => {
    try {
      await ensureDriveAccessToken();
      setHasDriveToken(true);
      return true;
    } catch {
      return false;
    }
  };

  const handleToggleAutoSync = async (enabled: boolean) => {
    const next = saveAutoSyncSettings({ enabled, lastError: "" });
    setAutoSyncSettings(next);
    if (enabled && isGoogleConnected) {
      if (!hasDriveAccessToken()) {
        const ok = await handleAuthorizeDrive();
        if (!ok) return;
      }
      await triggerAutoSync(true);
    }
  };

  const handleToggleAutoResolveTimestamp = (enabled: boolean) => {
    const next = saveAutoSyncSettings({ autoResolveByTimestamp: enabled });
    setAutoSyncSettings(next);
  };

  const handleRunAutoSyncNow = async () => {
    if (!hasDriveAccessToken()) {
      const ok = await handleAuthorizeDrive();
      if (!ok) return;
    }
    await triggerAutoSync(true);
  };

  const handleResolveAutoSyncConflict = async (
    resolution: "keep_local" | "use_cloud" | "merge"
  ) => {
    if (!autoSyncConflict) return;
    setAutoSyncBusy(true);
    try {
      const res = await resolveAutoSyncConflict(
        resolution,
        autoSyncConflict.localSnapshot,
        autoSyncConflict.remoteSnapshot,
        autoSyncConflict.remoteFileId
      );
      setAutoSyncConflict(null);
      setAutoSyncSettings(getAutoSyncSettings());
      if (
        res.status === "pulled_remote" ||
        res.status === "resolved_merge"
      ) {
        if (activeBlockIdRef.current !== null) {
          const updatedBlock = await getBlockWithItems(activeBlockIdRef.current);
          setActiveBlockData(updatedBlock);
        }
        await refreshAll();
      }
    } finally {
      setAutoSyncBusy(false);
    }
  };

  const handleChooseAnonymous = async () => {
    await handleUpdatePreferences({ accessMode: "anonymous" });
    setAuthModalOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    setGoogleUser(null);
    setIsGoogleConnected(false);
    setHasDriveToken(false);
    await handleUpdatePreferences({ accessMode: "anonymous" });
  };

  const refreshActiveBlock = async (blockId: number) => {
    const updated = await getBlockWithItems(blockId);
    setActiveBlockData(updated);
  };

  const getViewDisplayLabel = useCallback(
    (v: AppView): string => {
      switch (v) {
        case "bank":
          return strings.nav.bank;
        case "blocks":
          return strings.nav.blocks;
        case "simulator":
          return strings.nav.activeBlock;
        case "flashcards":
          return strings.nav.flashcards;
        case "notes":
          return strings.nav.notes;
        case "analytics":
          return strings.nav.analytics;
        case "settings":
          return strings.nav.settings;
        case "register":
          return strings.nav.newQuestion;
        default:
          return strings.nav.bank;
      }
    },
    [strings.nav]
  );

  const pushHistorySnapshot = useCallback(
    (origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }) => {
      const currentBlockId = activeBlockData?.block.id ?? null;
      const currentBlockItemIndex =
        currentBlockId !== null ? simulatorIndexByBlock[currentBlockId] ?? 0 : undefined;
      const label =
        origin?.noteTitle?.trim() ||
        (view === "simulator" && activeBlockData?.block.name
          ? activeBlockData.block.name
          : view === "register" && editingQuestion?.title
          ? editingQuestion.title
          : getViewDisplayLabel(view));

      const entry: NavigationHistoryEntry = {
        view,
        label,
        noteId: origin?.noteId,
        noteEditorOpen: origin?.editorOpen,
        editingQuestionId: view === "register" ? editingQuestion?.id ?? null : null,
        blockId: view === "simulator" ? currentBlockId : null,
        blockItemIndex: view === "simulator" ? currentBlockItemIndex : undefined,
        blocksSubTab,
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
      };

      setNavHistory((prev) => {
        const last = prev[prev.length - 1];
        if (
          last &&
          last.view === entry.view &&
          last.noteId === entry.noteId &&
          last.noteEditorOpen === entry.noteEditorOpen &&
          last.blockId === entry.blockId &&
          last.blockItemIndex === entry.blockItemIndex &&
          last.editingQuestionId === entry.editingQuestionId
        ) {
          return prev;
        }
        return [...prev.slice(-(MAX_NAV_HISTORY - 1)), entry];
      });
    },
    [
      activeBlockData,
      blocksSubTab,
      editingQuestion,
      getViewDisplayLabel,
      simulatorIndexByBlock,
      view,
    ]
  );

  const handleGoBack = useCallback(async () => {
    if (navHistory.length === 0) return;
    const entry = navHistory[navHistory.length - 1];
    setNavHistory((prev) => prev.slice(0, -1));

    if (entry.blocksSubTab) {
      setBlocksSubTab(entry.blocksSubTab);
    }

    if (entry.view === "register") {
      const targetQ = entry.editingQuestionId
        ? questions.find((q) => q.id === entry.editingQuestionId) ?? null
        : null;
      setEditingQuestion(targetQ);
    } else {
      setEditingQuestion(null);
    }

    if (entry.view === "simulator" && entry.blockId) {
      const loaded =
        activeBlockData?.block.id === entry.blockId
          ? activeBlockData
          : await getBlockWithItems(entry.blockId);
      if (loaded) {
        setActiveBlockData(loaded);
        if (typeof entry.blockItemIndex === "number") {
          setSimulatorIndexByBlock((prev) => ({
            ...prev,
            [entry.blockId!]: entry.blockItemIndex!,
          }));
        }
        setView("simulator");
      } else {
        setView("blocks");
      }
      return;
    }

    if (entry.view === "notes" && entry.noteId) {
      setFocusNoteRequest({
        noteId: entry.noteId,
        openEditor: Boolean(entry.noteEditorOpen),
        nonce: Date.now(),
      });
    } else if (entry.view === "flashcards" && entry.flashcardId) {
      setFocusFlashcardRequest({
        flashcardId: entry.flashcardId,
        nonce: Date.now(),
      });
    }

    setView(entry.view);

    if (!entry.noteId && !entry.flashcardId && typeof entry.scrollY === "number") {
      window.setTimeout(() => {
        window.scrollTo({ top: entry.scrollY ?? 0, behavior: "instant" as ScrollBehavior });
      }, 40);
    }
  }, [activeBlockData, navHistory, questions]);

  // Keyboard shortcut: Alt + ArrowLeft returns to previous view/item
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.key !== "ArrowLeft" || navHistory.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      void handleGoBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleGoBack, navHistory.length]);

  const navigateWithHistory = useCallback(
    (nextView: AppView, origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }) => {
      if (nextView !== view) {
        pushHistorySnapshot(origin);
      }
      if (nextView !== "register") {
        setEditingQuestion(null);
      }
      setView(nextView);
    },
    [pushHistorySnapshot, view]
  );

  const handleOpenBlock = async (blockId: number, skipHistory = false) => {
    const data = await getBlockWithItems(blockId);
    if (data) {
      if (!skipHistory) {
        pushHistorySnapshot();
      }
      setActiveBlockData(data);
      setView("simulator");
    }
  };

  const handleStudySingleQuestion = async (
    q: Question,
    options?: {
      skipHistory?: boolean;
      origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean };
    }
  ) => {
    if (!options?.skipHistory) {
      pushHistorySnapshot(options?.origin);
    }
    const filters: BlockFilters = {
      step: q.step,
      tagIds: [],
      status: "all",
      errorReason: "ALL",
      search: q.title,
    };
    const blockId = await createBlock(
      `Single Study — ${q.title}`,
      "tutor",
      1,
      filters,
      false
    );
    await refreshAll();
    await handleOpenBlock(blockId, true);
  };

  const handleOpenQuestionFromCard = async (
    questionId: number,
    origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }
  ) => {
    const q = questions.find((item) => item.id === questionId);
    if (q) {
      await handleStudySingleQuestion(q, { origin });
    }
  };

  const handleSaveQuestion = async (input: SaveQuestionInput) => {
    const saved = await saveQuestion(input);
    await refreshAll();
    setEditingQuestion(null);
    setActiveResumeDraft(null);
    setView("bank");
    return saved;
  };

  const handleResumeDraft = (draft: DraftRecord) => {
    pushHistorySnapshot();
    setActiveResumeDraft(draft);
    setDraftsDrawerOpen(false);
    if (draft.entityType === "question") {
      const targetQ = draft.targetId
        ? questions.find((q) => q.id === draft.targetId) ?? null
        : null;
      setEditingQuestion(targetQ);
      setView("register");
    } else if (draft.entityType === "note") {
      setView("notes");
    } else if (draft.entityType === "flashcard") {
      setView("flashcards");
    } else if (draft.entityType === "comment") {
      if (activeBlockData) {
        setView("simulator");
      } else {
        setView("blocks");
      }
    }
  };

  const handleOpenCrossReference = (
    type: ContentEntityType,
    refOrId: string,
    origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }
  ) => {
    pushHistorySnapshot(origin);
    const trimmed = refOrId.trim();
    if (type === "question") {
      const numId = Number(trimmed);
      const q =
        (Number.isFinite(numId) && questions.find((item) => item.id === numId)) ||
        questions.find(
          (item) => item.title.toLowerCase() === trimmed.toLowerCase()
        );
      if (q) {
        void handleStudySingleQuestion(q, { skipHistory: true });
      } else {
        setView("bank");
      }
    } else if (type === "note") {
      const normalized = trimmed.replace(/^#/, "").toLowerCase();
      const numId = Number(trimmed);
      const matched =
        studyNotes.find(
          (n) =>
            (n.referenceCode || "").replace(/^#/, "").toLowerCase() === normalized
        ) ||
        (Number.isFinite(numId)
          ? studyNotes.find((n) => n.id === numId)
          : undefined) ||
        studyNotes.find((n) => n.title.trim().toLowerCase() === normalized);
      if (matched) {
        setFocusNoteRequest({
          noteId: matched.id,
          openEditor: false,
          nonce: Date.now(),
        });
      }
      setView("notes");
    } else if (type === "flashcard") {
      const numId = Number(trimmed);
      const matched = Number.isFinite(numId)
        ? flashcards.find((c) => c.id === numId)
        : undefined;
      if (matched) {
        setFocusFlashcardRequest({
          flashcardId: matched.id,
          nonce: Date.now(),
        });
      }
      setView("flashcards");
    }
  };

  const handleLaunchFolderBlock = (folderId: number) => {
    pushHistorySnapshot();
    setPlannerInitialFolderId(folderId);
    setBlocksSubTab("builder");
    setView("blocks");
  };

  const handleBuildBlockFromIds = async (questionIds: number[], title: string) => {
    if (questionIds.length === 0) return;
    pushHistorySnapshot();
    const blockId = await createBlock(
      title,
      "tutor",
      questionIds.length,
      { step: "ALL", tagIds: [], status: "all", errorReason: "ALL", search: "" },
      false,
      { explicitQuestionIds: questionIds }
    );
    await refreshAll();
    await handleOpenBlock(blockId, true);
  };

  const defaultReviewerName =
    googleUser?.displayName ||
    googleUser?.email ||
    preferences.reviewerName ||
    "";

  const handleSaveQuestionReview = async (
    questionId: number,
    rating: number,
    reviewComment: string,
    lastReviewedBy: string
  ) => {
    await updateQuestionReview(questionId, rating, reviewComment, lastReviewedBy);
    if (
      lastReviewedBy.trim() &&
      lastReviewedBy !== "Anonymous" &&
      lastReviewedBy !== preferences.reviewerName
    ) {
      await handleUpdatePreferences({ reviewerName: lastReviewedBy.trim() });
    }
    if (activeBlockData) {
      await refreshActiveBlock(activeBlockData.block.id);
    }
    await refreshAll();
  };

  const handleExportSqlite = async () => {
    const blob = await exportSqliteFile();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const dateStamp = formatDateTimeInTimezone(
      new Date(),
      preferences.timezone || getConfiguredTimezone(),
      { dateOnly: true }
    );
    a.download = `uslme_colab_qbank_${dateStamp}.sqlite`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSqlite = async (file: File) => {
    try {
      await importSqliteFile(file);
      setActiveBlockData(null);
      await refreshAll();
    } catch (err) {
      console.error(err);
    }
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center dark:border-red-900 dark:bg-slate-900 space-y-3">
          <h1 className="font-display text-lg font-bold text-red-700 dark:text-red-400">
            SQLite WASM Initialization Error
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {loadError}
          </p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="space-y-2 text-center">
          <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            USLME-Colab-Q-bank
          </div>
          <p className="text-xs text-slate-500">
            Initializing local SQLite WASM database...
          </p>
        </div>
      </div>
    );
  }

  const currentActivityView: StudyActivityView =
    view === "bank" ||
    view === "blocks" ||
    view === "simulator" ||
    view === "flashcards" ||
    view === "notes"
      ? view
      : "general";

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopNav
        activeView={view}
        hasActiveBlock={Boolean(activeBlockData)}
        strings={strings}
        isGoogleConnected={isGoogleConnected}
        userLabel={googleUser?.displayName || googleUser?.email}
        activeStudySession={activeStudySession}
        checkinElapsedSec={checkinElapsedSec}
        activeDraftsCount={activeDraftsCount}
        canGoBack={navHistory.length > 0}
        backLabel={navHistory[navHistory.length - 1]?.label}
        onGoBack={() => void handleGoBack()}
        onOpenDrafts={() => setDraftsDrawerOpen(true)}
        onOpenCheckin={() => setCheckinModalOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenHelp={() => {
          setHelpInitialGuide(null);
          setHelpDrawerOpen(true);
        }}
        onNavigate={(v) => navigateWithHistory(v)}
        onNewQuestion={() => {
          pushHistorySnapshot();
          setEditingQuestion(null);
          setActiveResumeDraft(null);
          setView("register");
        }}
      />

      {(checkinToast || unlockToast) && (
        <div className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-8 space-y-2">
          {checkinToast && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
              {checkinToast}
            </div>
          )}
          {unlockToast && (
            <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200">
              {unlockToast}
            </div>
          )}
        </div>
      )}

      <main className={view !== "simulator" ? "pb-20 lg:pb-0" : ""}>
        {(view !== "simulator" || Boolean(activeBlockData)) && (
          <ContextualTipBanner
            screenId={view}
            uiLang={preferences.uiLang}
            deviceFormat={effectiveHelpDeviceFormat}
            experienceLevel={helpState.experienceLevel}
            dismissedTipIds={helpState.dismissedTipIds}
            strings={strings.help}
            onOpenGuide={(guideId) => {
              setHelpInitialGuide(guideId);
              setHelpDrawerOpen(true);
            }}
            onDismissScreen={(screenId) =>
              setHelpState((prev) => dismissTipForScreenState(prev, screenId))
            }
            onSwitchAdvanced={() =>
              setHelpState((prev) => setExperienceLevelState(prev, "advanced"))
            }
          />
        )}
        {view === "bank" && (
          <QuestionBankView
            questions={questions}
            notes={studyNotes}
            tags={tags}
            similarityFolders={similarityFolders}
            darkMode={preferences.darkMode}
            strings={strings}
            defaultReviewerName={defaultReviewerName}
            onToggleDarkMode={() =>
              void handleUpdatePreferences({ darkMode: !preferences.darkMode })
            }
            onNewQuestion={() => {
              pushHistorySnapshot();
              setEditingQuestion(null);
              setActiveResumeDraft(null);
              setView("register");
            }}
            onEditQuestion={(q) => {
              pushHistorySnapshot();
              setEditingQuestion(q);
              setActiveResumeDraft(null);
              setView("register");
            }}
            onDeleteQuestion={async (id) => {
              await deleteQuestion(id);
              await refreshAll();
            }}
            onToggleFlag={async (id) => {
              await toggleQuestionFlag(id);
              await refreshAll();
            }}
            onStudySingleQuestion={(q) => handleStudySingleQuestion(q)}
            onSaveQuestionReview={handleSaveQuestionReview}
            onExportSqlite={handleExportSqlite}
            onImportSqlite={handleImportSqlite}
            onOpenTagManager={() => setTagManagerOpen(true)}
            onLaunchFolderBlock={handleLaunchFolderBlock}
            onBuildBlockFromIds={handleBuildBlockFromIds}
            onDataChanged={refreshAll}
            onResetDemo={async () => {
              await resetDemoDatabase();
              setActiveBlockData(null);
              await refreshAll();
            }}
          />
        )}

        {view === "register" && (
          <RegisterQuestionView
            tags={tags}
            editingQuestion={editingQuestion}
            initialDraft={
              activeResumeDraft?.entityType === "question"
                ? activeResumeDraft
                : null
            }
            autosaveEnabled={preferences.autosaveDrafts ?? true}
            defaultFlashcardReleaseMode={
              preferences.defaultFlashcardReleaseMode ?? "immediate"
            }
            allQuestions={questions}
            allNotes={studyNotes}
            allFlashcards={flashcards}
            strings={strings}
            targetLang={preferences.targetLang}
            timezone={preferences.timezone}
            isGoogleConnected={isGoogleConnected}
            onRequestGoogleSignIn={() => setAuthModalOpen(true)}
            onCreateTag={async (name) => {
              const t = await createTag(name, "custom");
              await refreshAll();
              return t;
            }}
            onOpenTagManager={() => setTagManagerOpen(true)}
            onDraftsChanged={() => void refreshDraftsCount()}
            onOpenReference={handleOpenCrossReference}
            onSave={handleSaveQuestion}
            onCancel={() => {
              setEditingQuestion(null);
              setActiveResumeDraft(null);
              if (navHistory.length > 0) {
                void handleGoBack();
              } else {
                setView("bank");
              }
            }}
          />
        )}

        {view === "blocks" && (
          <BlockBuilderView
            tags={tags}
            blocks={blocks}
            similarityFolders={similarityFolders}
            folderStats={folderStats}
            activeStudySession={activeStudySession}
            checkinElapsedSec={checkinElapsedSec}
            studyStations={studyStations}
            strings={strings}
            initialSubTab={blocksSubTab}
            initialFolderId={plannerInitialFolderId}
            onSubTabChange={setBlocksSubTab}
            onCreateBlock={async (
              name: string,
              mode: BlockMode,
              count: number,
              filters: BlockFilters,
              shuffle: boolean
            ) => {
              const blockId = await createBlock(
                name,
                mode,
                count,
                filters,
                shuffle
              );
              setPlannerInitialFolderId(null);
              await refreshAll();
              await handleOpenBlock(blockId);
            }}
            onOpenBlock={handleOpenBlock}
            onDeleteBlock={async (blockId) => {
              await deleteBlock(blockId);
              if (activeBlockData?.block.id === blockId) {
                setActiveBlockData(null);
              }
              await refreshAll();
            }}
            onExportBlockPdf={async (blockId) => {
              const data = await getBlockWithItems(blockId);
              if (data) {
                setPdfExportTarget({
                  block: data.block,
                  items: data.items,
                  isTimedLocked:
                    data.block.mode === "timed" &&
                    data.block.status === "in_progress",
                });
              }
            }}
            onCheckIn={async (input) => {
              await checkInStudySession(input);
              await refreshAll();
            }}
            onCheckOut={async (sessionId, note) => {
              await checkOutStudySession(sessionId, note);
              await refreshAll();
            }}
            onOpenCheckinModal={() => setCheckinModalOpen(true)}
            onSaveSimilarityFolder={async (input) => {
              await saveSimilarityFolder(input);
              await refreshAll();
            }}
            onDeleteSimilarityFolder={async (id) => {
              await deleteSimilarityFolder(id);
              await refreshAll();
            }}
            onSeedSimilarityPresets={async () => {
              await seedUsmleSimilarityPresets();
              await refreshAll();
            }}
          />
        )}

        {view === "simulator" && activeBlockData && (
          <ExamSimulatorView
            block={activeBlockData.block}
            items={activeBlockData.items}
            prompts={prompts}
            decks={decks}
            strings={strings}
            targetLang={preferences.targetLang}
            isGoogleConnected={isGoogleConnected}
            defaultReviewerName={defaultReviewerName}
            initialIndex={
              simulatorIndexByBlock[activeBlockData.block.id] ?? 0
            }
            initialCommentDraft={
              activeResumeDraft?.entityType === "comment"
                ? activeResumeDraft
                : null
            }
            autosaveEnabled={preferences.autosaveDrafts ?? true}
            defaultFlashcardReleaseMode={
              preferences.defaultFlashcardReleaseMode ?? "immediate"
            }
            onDraftsChanged={() => void refreshDraftsCount()}
            onOpenReference={handleOpenCrossReference}
            onIndexChange={(idx) => {
              const bId = activeBlockData.block.id;
              setSimulatorIndexByBlock((prev) =>
                prev[bId] === idx ? prev : { ...prev, [bId]: idx }
              );
            }}
            onRequestGoogleSignIn={() => setAuthModalOpen(true)}
            onSubmitAnswer={async (itemId, selected, correct, timeSpentSec) => {
              await submitBlockItemAnswer(
                itemId,
                selected,
                correct,
                timeSpentSec
              );
              const item = activeBlockData.items.find((it) => it.id === itemId);
              let unlocked: Flashcard[] = [];
              if (item) {
                unlocked = await applyQuestionSolveFlashcardUnlock(
                  item.questionId,
                  selected,
                  selected === correct
                );
                if (unlocked.length > 0) {
                  setUnlockToast(
                    `${strings.flashcardRules.unlockedToastPrefix} (${unlocked.length})`
                  );
                  window.setTimeout(() => setUnlockToast(null), 4000);
                }
              }
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
              return unlocked;
            }}
            onUpdateItemTime={async (itemId, timeSpentSec) => {
              await updateBlockItemTimeSpent(itemId, timeSpentSec);
            }}
            onUseHint={async (itemId) => {
              await markBlockItemHintUsed(itemId);
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
            }}
            onSaveQuestionHint={async (questionId, hint) => {
              await updateQuestionHint(questionId, hint);
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
            }}
            onSaveQuestionReview={handleSaveQuestionReview}
            onSaveDifficultyFeedback={async (questionId, difficultyFeedback) => {
              await updateQuestionDifficultyFeedback(
                questionId,
                difficultyFeedback
              );
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
            }}
            onPinStudyNote={async (input) => {
              await saveStudyNote(input);
              await refreshAll();
            }}
            onToggleFlag={async (itemId, questionId) => {
              await toggleBlockItemFlag(itemId, questionId);
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
            }}
            onUpdateStrike={async (itemId, struck) => {
              await updateBlockItemStrike(itemId, struck);
              await refreshActiveBlock(activeBlockData.block.id);
            }}
            onUpdateElapsed={async (blockId, elapsedSec) => {
              await updateBlockTimeElapsed(blockId, elapsedSec);
            }}
            onCompleteBlock={async (blockId) => {
              await completeBlock(blockId);
              await refreshActiveBlock(blockId);
              await refreshAll();
            }}
            onUpdateNotesAndError={async (
              questionId,
              notes,
              errorReason: ErrorReason,
              stemTranslated,
              translatedLang
            ) => {
              await updateQuestionNotesAndError(
                questionId,
                notes,
                errorReason,
                stemTranslated,
                translatedLang
              );
              await refreshActiveBlock(activeBlockData.block.id);
              await refreshAll();
            }}
            onLoadChat={getChatMessages}
            onSendChatDb={addChatMessage}
            onCreateFlashcard={async (card) => {
              await createFlashcard(card);
              await refreshAll();
            }}
            onOpenPdfExport={() => {
              setPdfExportTarget({
                block: activeBlockData.block,
                items: activeBlockData.items,
                isTimedLocked:
                  activeBlockData.block.mode === "timed" &&
                  activeBlockData.block.status === "in_progress",
              });
            }}
            onExitBlock={() => {
              if (navHistory.length > 0) {
                void handleGoBack();
              } else {
                setView("blocks");
              }
            }}
          />
        )}

        {view === "flashcards" && (
          <FlashcardsView
            flashcards={flashcards}
            decks={decks}
            questions={questions}
            tags={tags}
            strings={strings}
            targetLang={preferences.targetLang}
            isGoogleConnected={isGoogleConnected}
            autosaveEnabled={preferences.autosaveDrafts ?? true}
            defaultReleaseMode={
              preferences.defaultFlashcardReleaseMode ?? "immediate"
            }
            initialDraft={
              activeResumeDraft?.entityType === "flashcard"
                ? activeResumeDraft
                : null
            }
            focusFlashcardRequest={focusFlashcardRequest}
            onDraftsChanged={() => void refreshDraftsCount()}
            onDataChanged={refreshAll}
            onRequestGoogleSignIn={() => setAuthModalOpen(true)}
            onCreateTag={async (name) => {
              const t = await createTag(name, "custom");
              await refreshAll();
              return t;
            }}
            onOpenTagManager={() => setTagManagerOpen(true)}
            onCreateFlashcard={async (card) => {
              await createFlashcard(card);
              setActiveResumeDraft(null);
              await refreshAll();
            }}
            onUpdateFlashcard={async (card) => {
              await updateFlashcard(card);
              setActiveResumeDraft(null);
              await refreshAll();
            }}
            onReviewCard={async (
              cardId,
              nextStateJson,
              dueDateIso,
              reps,
              lapses
            ) => {
              await updateFlashcardSchedule(
                cardId,
                nextStateJson,
                dueDateIso,
                reps,
                lapses
              );
              await refreshAll();
            }}
            onDeleteCard={async (cardId) => {
              await deleteFlashcard(cardId);
              await refreshAll();
            }}
            onOpenQuestion={(qId) => handleOpenQuestionFromCard(qId)}
            onCreateDeck={async (name, desc) => {
              await createDeck(name, desc);
              await refreshAll();
            }}
            onRenameDeck={async (id, name, desc) => {
              await renameDeck(id, name, desc);
              await refreshAll();
            }}
            onDeleteDeck={async (id) => {
              await deleteDeck(id);
              await refreshAll();
            }}
            onImportCardsFile={async (file, deckId) => {
              const count = await importFlashcardsFromFile(file, deckId);
              await refreshAll();
              return count;
            }}
          />
        )}

        {view === "notes" && (
          <StudyNotesView
            studyNotes={studyNotes}
            questions={questions}
            flashcards={flashcards}
            noteTemplates={noteTemplates}
            sqliteTags={tags}
            similarityFolders={similarityFolders}
            strings={strings}
            uiLang={preferences.uiLang}
            targetLang={preferences.targetLang}
            aiAttachmentLangMode={preferences.aiAttachmentLangMode ?? "en"}
            timezone={preferences.timezone}
            defaultAttachmentLayout={preferences.defaultNoteAttachmentLayout}
            defaultAuthor={defaultReviewerName}
            isGoogleConnected={isGoogleConnected}
            autosaveEnabled={preferences.autosaveDrafts ?? true}
            initialDraft={
              activeResumeDraft?.entityType === "note"
                ? activeResumeDraft
                : null
            }
            focusNoteRequest={focusNoteRequest}
            onDraftsChanged={() => void refreshDraftsCount()}
            onDataChanged={refreshAll}
            onSaveSimilarityFolder={async (input) => {
              await saveSimilarityFolder(input);
              await refreshAll();
            }}
            onDeleteSimilarityFolder={async (id) => {
              await deleteSimilarityFolder(id);
              await refreshAll();
            }}
            onRequestGoogleSignIn={() => setAuthModalOpen(true)}
            onCreateTag={async (name) => {
              const t = await createTag(name, "custom");
              await refreshAll();
              return t;
            }}
            onOpenTagManager={() => setTagManagerOpen(true)}
            onOpenReference={handleOpenCrossReference}
            onToggleArchiveNote={async (id, archived) => {
              await toggleStudyNoteArchived(id, archived);
              await refreshAll();
            }}
            onBulkArchiveNotes={async (ids, archived) => {
              await bulkSetNotesArchived(ids, archived);
              await refreshAll();
            }}
            onSaveStudyNote={async (input) => {
              const res = await saveStudyNote(input);
              setActiveResumeDraft(null);
              await refreshAll();
              return res;
            }}
            onDeleteStudyNote={async (id) => {
              await deleteStudyNote(id);
              await refreshAll();
            }}
            onSaveNoteTemplate={async (input) => {
              await saveNoteTemplate(input);
              await refreshAll();
            }}
            onDeleteNoteTemplate={async (id) => {
              await deleteNoteTemplate(id);
              await refreshAll();
            }}
            onUpdateQuestionNote={async (q, nextNotes) => {
              await updateQuestionNotesAndError(q.id, nextNotes, q.errorReason);
              await refreshAll();
            }}
            onOpenQuestion={handleOpenQuestionFromCard}
          />
        )}

        {view === "analytics" && analytics && (
          <AnalyticsView
            data={analytics}
            strings={strings}
            onOpenCheckin={() => setCheckinModalOpen(true)}
          />
        )}

        {view === "settings" && (
          <SettingsSyncView
            preferences={preferences}
            strings={strings}
            prompts={prompts}
            googleUser={googleUser}
            isGoogleConnected={isGoogleConnected}
            hasDriveToken={hasDriveToken}
            keepGoogleSession={keepGoogleSession}
            onToggleKeepSession={handleToggleKeepGoogleSession}
            onAuthorizeDrive={handleAuthorizeDrive}
            autoSyncSettings={autoSyncSettings}
            autoSyncBusy={autoSyncBusy}
            autoSyncConflict={autoSyncConflict}
            onToggleAutoSync={handleToggleAutoSync}
            onToggleAutoResolveTimestamp={handleToggleAutoResolveTimestamp}
            onRunAutoSyncNow={handleRunAutoSyncNow}
            onResolveAutoSyncConflict={handleResolveAutoSyncConflict}
            onUpdatePreferences={handleUpdatePreferences}
            activeDraftsCount={activeDraftsCount}
            onOpenDrafts={() => setDraftsDrawerOpen(true)}
            onPurgeArchivedDrafts={async () => {
              const count = await purgeArchivedDrafts();
              await refreshDraftsCount();
              return count;
            }}
            onSavePrompt={async (input) => {
              await saveCustomPrompt(input);
              await refreshAll();
            }}
            onDeletePrompt={async (id) => {
              await deleteCustomPrompt(id);
              await refreshAll();
            }}
            onExportBundle={buildColabBundle}
            onImportBundle={async (bundle) => {
              const res = await importColabBundle(bundle);
              await refreshAll();
              return res;
            }}
            onExportSqliteBlob={exportSqliteFile}
            onRestoreSqliteBytes={async (bytes) => {
              await importSqliteBytes(bytes);
              setActiveBlockData(null);
              await refreshAll();
            }}
            onApplyDriveConfig={async (cfg) => {
              if (cfg.preferences) {
                await savePreferences(cfg.preferences);
              }
              if (cfg.prompts?.length) {
                await importColabBundle({
                  schemaVersion: 1,
                  app: "USLME-Colab-Q-bank",
                  exportedAt: new Date().toISOString(),
                  prompts: cfg.prompts,
                });
              }
              await refreshAll();
            }}
            onBuildRestorePoint={buildRestorePointSnapshot}
            onRestoreFromSnapshot={async (snapshot, domains) => {
              const res = await restoreFromSnapshot(snapshot, domains);
              if (activeBlockData) {
                await refreshActiveBlock(activeBlockData.block.id);
              }
              await refreshAll();
              return res;
            }}
            onGoogleSignIn={() => handleGoogleSignIn(keepGoogleSession)}
            onLogout={handleLogout}
          />
        )}
      </main>

      <AuthGateModal
        open={authModalOpen}
        canDismiss
        strings={strings}
        keepGoogleSession={keepGoogleSession}
        onToggleKeepSession={handleToggleKeepGoogleSession}
        onGoogleSignIn={handleGoogleSignIn}
        onChooseAnonymous={handleChooseAnonymous}
        onClose={() => setAuthModalOpen(false)}
      />

      <BlockPdfExportModal
        open={Boolean(pdfExportTarget)}
        block={pdfExportTarget?.block ?? null}
        items={pdfExportTarget?.items ?? []}
        targetLang={preferences.targetLang}
        strings={strings}
        reviewerFallback={defaultReviewerName}
        isTimedLocked={pdfExportTarget?.isTimedLocked ?? false}
        onClose={() => setPdfExportTarget(null)}
      />

      <HelpCenterDrawer
        open={helpDrawerOpen}
        initialGuideId={helpInitialGuide}
        uiLang={preferences.uiLang}
        strings={strings.help}
        helpState={helpState}
        detectedDeviceFormat={detectedDeviceFormat}
        quickStartMetrics={{
          questionCount: questions.length,
          blockCount: blocks.length,
          flashcardOrNoteCount: flashcards.length + studyNotes.length,
          checkinCount: studySessions.length,
          hasBackupOrGoogle: isGoogleConnected || hasDriveToken || hasLocalBackup,
        }}
        onClose={() => setHelpDrawerOpen(false)}
        onSetExperienceLevel={(lvl) =>
          setHelpState((prev) => setExperienceLevelState(prev, lvl))
        }
        onSetDeviceOverride={(override) =>
          setHelpState((prev) => setDevicePreviewOverrideState(prev, override))
        }
        onRestoreTips={() =>
          setHelpState((prev) => resetDismissedTipsState(prev))
        }
        onToggleQuickStartStep={(stepId) =>
          setHelpState((prev) => toggleManualQuickStartStepState(prev, stepId))
        }
        onOpenCheckin={() => setCheckinModalOpen(true)}
        onOpenTagManager={() => setTagManagerOpen(true)}
        onNavigateToScreen={(screenId, subTab) => {
          if (screenId === "blocks" && subTab) {
            setBlocksSubTab(subTab);
          }
          if (screenId === "simulator" && !activeBlockData) {
            navigateWithHistory("blocks");
            return;
          }
          navigateWithHistory(screenId);
        }}
      />

      <TagManagerModal
        open={tagManagerOpen}
        strings={strings}
        loadTagsWithUsage={getTagsWithUsageCounts}
        onClose={() => setTagManagerOpen(false)}
        onCreateTag={async (name, category) => {
          await createTag(name, category);
          await refreshAll();
        }}
        onUpdateTag={async (id, name, category) => {
          await updateTag(id, name, category);
          await refreshAll();
        }}
        onDeleteTag={async (id) => {
          await deleteTag(id);
          await refreshAll();
        }}
        onSyncOfficialTags={async () => {
          const res = await syncOfficialUsmleTags();
          await refreshAll();
          return res;
        }}
      />

      <StudyCheckinModal
        open={checkinModalOpen}
        strings={strings}
        activeSession={activeStudySession}
        elapsedSec={checkinElapsedSec}
        stations={studyStations}
        sessions={studySessions}
        similarityFolders={similarityFolders}
        currentViewActivity={currentActivityView}
        onClose={() => setCheckinModalOpen(false)}
        onCheckIn={async (input) => {
          await checkInStudySession(input);
          await refreshAll();
        }}
        onCheckOut={async (sessionId, note) => {
          await checkOutStudySession(sessionId, note);
          await refreshAll();
        }}
        onToggleByCode={async (code, method, fallbackActivity) => {
          const res = await toggleStudyCheckinByCode(
            code,
            method,
            fallbackActivity ?? currentActivityView
          );
          await refreshAll();
          return res;
        }}
        onSaveStation={async (input) => {
          await saveStudyStation(input);
          await refreshAll();
        }}
        onDeleteStation={async (id) => {
          await deleteStudyStation(id);
          await refreshAll();
        }}
        onDeleteSession={async (id) => {
          await deleteStudySession(id);
          await refreshAll();
        }}
      />

      <DraftsDrawerModal
        open={draftsDrawerOpen}
        onClose={() => setDraftsDrawerOpen(false)}
        onResumeDraft={handleResumeDraft}
        onDraftsUpdated={() => void refreshDraftsCount()}
        timezone={preferences.timezone}
        strings={strings.drafts}
      />

      <OfflineIndicator />
    </div>
  );
}
