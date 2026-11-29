import React, { useState, useRef, useEffect } from "react";
import {
  Globe,
  Sparkles,
  Plus,
  Pencil,
  Trash2,
  Share2,
  Download,
  Upload,
  Copy,
  Check,
  Cloud,
  RefreshCw,
  LogOut,
  Loader2,
  CheckCircle2,
  History,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  X,
  Clock,
  LocateFixed,
  Cpu,
  AlertCircle,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  AIAttachmentLangMode,
  AIProviderCapabilityStatus,
  AIProviderId,
  AIProviderPreference,
  AutoSyncSnapshot,
  ColabShareBundle,
  CustomPrompt,
  FlashcardReleaseMode,
  NoteAttachmentLayout,
  PromptMode,
  RestoreDomain,
  RestorePointPayload,
  StudyPhase,
  TargetTranslationLanguage,
  UILanguage,
  UserPreferences,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  DRIVE_BUNDLE_FILENAME,
  DRIVE_CONFIG_FILENAME,
  DRIVE_RP_PREFIX,
  DRIVE_SQLITE_FILENAME,
  deleteDriveFile,
  downloadDriveConfig,
  downloadDriveFileAsBlob,
  downloadDriveRestorePoint,
  listDriveSyncFiles,
  syncBackupToDrive,
  uploadRestorePointToDrive,
  type DriveFileMeta,
} from "../services/driveSync";
import { getDriveTokenInfo } from "../services/googleAuth";
import type { AutoSyncSettings } from "../services/autoSync";
import {
  clearLocalRestorePoints,
  deleteLocalRestorePoint,
  deleteLocalRestorePoints,
  listLocalRestorePoints,
  saveLocalRestorePoint,
} from "../utils/sessionContinuity";
import {
  detectDeviceTimezone,
  formatDateTimeInTimezone,
  getAvailableTimezones,
  getConfiguredTimezone,
  getTimezoneOffsetLabel,
  setConfiguredTimezone,
} from "../utils/timezone";
import { generateNoteReferenceCode } from "../utils/noteReference";
import { ConfirmModal } from "./ConfirmModal";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsSyncViewProps {
  preferences: UserPreferences;
  strings: UIStrings;
  prompts: CustomPrompt[];
  googleUser: User | null;
  isGoogleConnected: boolean;
  hasDriveToken?: boolean;
  keepGoogleSession?: boolean;
  onToggleKeepSession?: (keep: boolean) => Promise<void> | void;
  onAuthorizeDrive?: () => Promise<boolean>;
  autoSyncSettings?: AutoSyncSettings;
  autoSyncBusy?: boolean;
  autoSyncConflict?: {
    localSnapshot: AutoSyncSnapshot;
    remoteSnapshot: AutoSyncSnapshot;
    remoteFileId?: string;
  } | null;
  onToggleAutoSync?: (enabled: boolean) => Promise<void> | void;
  onToggleAutoResolveTimestamp?: (enabled: boolean) => void;
  onRunAutoSyncNow?: () => Promise<void>;
  onResolveAutoSyncConflict?: (
    resolution: "keep_local" | "use_cloud" | "merge"
  ) => Promise<void>;
  onUpdatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  onSavePrompt: (input: {
    id?: number;
    title: string;
    promptText: string;
    mode: PromptMode;
  }) => Promise<void>;
  onDeletePrompt: (id: number) => Promise<void>;
  onExportBundle: (options: {
    includeQuestions: boolean;
    includeFlashcards: boolean;
    includePrompts: boolean;
  }) => Promise<ColabShareBundle>;
  onImportBundle: (
    bundle: ColabShareBundle
  ) => Promise<{
    importedQuestions: number;
    importedFlashcards: number;
    importedPrompts: number;
  }>;
  onExportSqliteBlob: () => Promise<Blob>;
  onRestoreSqliteBytes: (bytes: Uint8Array) => Promise<void>;
  onApplyDriveConfig: (config: {
    preferences?: Partial<UserPreferences>;
    prompts?: Array<{ title: string; promptText: string; mode: PromptMode }>;
  }) => Promise<void>;
  onBuildRestorePoint: (options: {
    label?: string;
    trigger?: RestorePointPayload["trigger"];
    domains: RestoreDomain[];
  }) => Promise<RestorePointPayload>;
  onRestoreFromSnapshot: (
    snapshot: RestorePointPayload,
    domains: RestoreDomain[]
  ) => Promise<{ restored: RestoreDomain[] }>;
  onGoogleSignIn: () => Promise<void>;
  onLogout: () => Promise<void>;
  activeDraftsCount?: number;
  onOpenDrafts?: () => void;
  onPurgeArchivedDrafts?: () => Promise<number>;
}

const UI_LANG_OPTIONS: { value: UILanguage; label: string }[] = [
  { value: "en", label: "English (Default)" },
  { value: "pt-BR", label: "Português (Brasil)" },
  { value: "es", label: "Español" },
];

const TARGET_LANG_OPTIONS: {
  value: TargetTranslationLanguage;
  label: string;
}[] = [
  { value: "pt-BR", label: "Português (Brasil)" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "it", label: "Italiano" },
  { value: "ja", label: "日本語 (Japanese)" },
  { value: "zh-CN", label: "简体中文 (Chinese)" },
  { value: "ar", label: "العربية (Arabic)" },
];

const PROMPT_MODES: { value: PromptMode; label: string }[] = [
  { value: "concepts", label: "Concept Summary" },
  { value: "socratic", label: "Socratic Tutor" },
  { value: "distractors", label: "Analyze Distractors" },
  { value: "differentials", label: "Differential Matrix" },
  { value: "general", label: "General Tutor" },
];

export const SettingsSyncView: React.FC<SettingsSyncViewProps> = ({
  preferences,
  strings,
  prompts,
  googleUser,
  isGoogleConnected,
  hasDriveToken = true,
  keepGoogleSession = true,
  onToggleKeepSession,
  onAuthorizeDrive,
  autoSyncSettings,
  autoSyncBusy = false,
  autoSyncConflict = null,
  onToggleAutoSync,
  onToggleAutoResolveTimestamp,
  onRunAutoSyncNow,
  onResolveAutoSyncConflict,
  onUpdatePreferences,
  onSavePrompt,
  onDeletePrompt,
  onExportBundle,
  onImportBundle,
  onExportSqliteBlob,
  onRestoreSqliteBytes,
  onApplyDriveConfig,
  onBuildRestorePoint,
  onRestoreFromSnapshot,
  onGoogleSignIn,
  onLogout,
  activeDraftsCount = 0,
  onOpenDrafts,
  onPurgeArchivedDrafts,
}) => {
  const [purgedMsg, setPurgedMsg] = useState<string | null>(null);
  const deviceTimezone = detectDeviceTimezone();
  const activeTimezone = preferences.timezone || getConfiguredTimezone();
  const availableTimezones = React.useMemo(() => {
    const base = getAvailableTimezones();
    if (activeTimezone && !base.includes(activeTimezone)) {
      return [activeTimezone, ...base];
    }
    return base;
  }, [activeTimezone]);
  const [tzFilter, setTzFilter] = useState("");
  const filteredTimezones = React.useMemo(() => {
    const q = tzFilter.trim().toLowerCase();
    if (!q) return availableTimezones;
    return availableTimezones.filter(
      (tz) =>
        tz.toLowerCase().includes(q) ||
        getTimezoneOffsetLabel(tz).toLowerCase().includes(q)
    );
  }, [availableTimezones, tzFilter]);
  const liveNoteCodePreview = React.useMemo(
    () =>
      generateNoteReferenceCode({
        timezone: activeTimezone,
      }),
    [activeTimezone]
  );
  // AI Provider Router Server Status (read-only availability; keys stay strictly in Settings > Secrets)
  const [aiProvidersStatus, setAiProvidersStatus] = useState<
    AIProviderCapabilityStatus[]
  >([]);
  const [aiProvidersLoading, setAiProvidersLoading] = useState(false);

  const loadAiProvidersStatus = async () => {
    setAiProvidersLoading(true);
    try {
      const res = await fetch("/api/ai/providers");
      if (res.ok) {
        const data = (await res.json()) as {
          providers?: AIProviderCapabilityStatus[];
        };
        if (Array.isArray(data.providers)) {
          setAiProvidersStatus(data.providers);
        }
      }
    } catch {
      // Ignore network hiccup when offline
    } finally {
      setAiProvidersLoading(false);
    }
  };

  useEffect(() => {
    void loadAiProvidersStatus();
  }, []);

  const currentFallbackOrder: AIProviderId[] =
    preferences.aiFallbackOrder && preferences.aiFallbackOrder.length === 3
      ? preferences.aiFallbackOrder
      : ["gemini", "openai", "claude"];

  const moveFallbackProvider = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= currentFallbackOrder.length) return;
    const next = [...currentFallbackOrder];
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    void onUpdatePreferences({ aiFallbackOrder: next });
  };

  const targetLangDisplayLabel =
    TARGET_LANG_OPTIONS.find((o) => o.value === preferences.targetLang)?.label ||
    preferences.targetLang;

  // Custom Prompts editor state
  const [editingPromptId, setEditingPromptId] = useState<number | undefined>();
  const [promptTitle, setPromptTitle] = useState("");
  const [promptText, setPromptText] = useState("");
  const [promptMode, setPromptMode] = useState<PromptMode>("general");
  const [savingPrompt, setSavingPrompt] = useState(false);

  // Collaborative Bundle state
  const [incQuestions, setIncQuestions] = useState(true);
  const [incFlashcards, setIncFlashcards] = useState(true);
  const [incPrompts, setIncPrompts] = useState(true);
  const [copiedPrompts, setCopiedPrompts] = useState(false);
  const [colabStatus, setColabStatus] = useState<string | null>(null);
  const [colabError, setColabError] = useState<string | null>(null);
  const bundleInputRef = useRef<HTMLInputElement | null>(null);

  // Drive Sync state
  const [driveFiles, setDriveFiles] = useState<DriveFileMeta[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Independent Restore Points state (Local IndexedDB + Google Drive)
  const [localPoints, setLocalPoints] = useState<RestorePointPayload[]>([]);
  const [rpTab, setRpTab] = useState<"local" | "drive">("local");
  const [rpLabel, setRpLabel] = useState("");
  const [rpCreateDomains, setRpCreateDomains] = useState<RestoreDomain[]>([
    "questions",
    "flashcards",
    "notes",
    "config",
  ]);
  const [rpBusy, setRpBusy] = useState(false);
  const [rpStatus, setRpStatus] = useState<string | null>(null);
  const [rpError, setRpError] = useState<string | null>(null);
  const [selectedLocalRpIds, setSelectedLocalRpIds] = useState<string[]>([]);
  const [selectedDriveRpIds, setSelectedDriveRpIds] = useState<string[]>([]);
  const [selectiveModal, setSelectiveModal] = useState<{
    open: boolean;
    source: "local" | "drive";
    snapshot: RestorePointPayload | null;
    selectedDomains: RestoreDomain[];
  }>({
    open: false,
    source: "local",
    snapshot: null,
    selectedDomains: [],
  });

  // Explicit confirmation modals for destructive/overwriting actions
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    details?: string[];
    danger?: boolean;
    confirmLabel: string;
    action: (() => Promise<void>) | null;
  }>({
    open: false,
    title: "",
    description: "",
    confirmLabel: "Confirm",
    action: null,
  });
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadLocalPoints = async () => {
    const list = await listLocalRestorePoints();
    setLocalPoints(list);
    setSelectedLocalRpIds((prev) =>
      prev.filter((id) => list.some((pt) => pt.id === id))
    );
  };

  const loadDriveFiles = async () => {
    if (!isGoogleConnected || !hasDriveToken) return;
    setDriveLoading(true);
    setDriveError(null);
    try {
      const files = await listDriveSyncFiles();
      setDriveFiles(files);
      setSelectedDriveRpIds((prev) =>
        prev.filter((id) => files.some((f) => f.id === id))
      );
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : "Failed to list Google Drive files."
      );
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    void loadLocalPoints();
  }, []);

  useEffect(() => {
    if (isGoogleConnected && hasDriveToken) {
      void loadDriveFiles();
    } else if (!isGoogleConnected) {
      setDriveFiles([]);
      setSelectedDriveRpIds([]);
    }
  }, [isGoogleConnected, hasDriveToken]);

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptTitle.trim() || !promptText.trim()) return;
    setSavingPrompt(true);
    try {
      await onSavePrompt({
        id: editingPromptId,
        title: promptTitle,
        promptText,
        mode: promptMode,
      });
      setEditingPromptId(undefined);
      setPromptTitle("");
      setPromptText("");
      setPromptMode("general");
    } finally {
      setSavingPrompt(false);
    }
  };

  const startEditPrompt = (p: CustomPrompt) => {
    setEditingPromptId(p.id);
    setPromptTitle(p.title);
    setPromptText(p.promptText);
    setPromptMode(p.mode);
  };

  const handleDownloadColabBundle = async () => {
    setColabError(null);
    const bundle = await onExportBundle({
      includeQuestions: incQuestions,
      includeFlashcards: incFlashcards,
      includePrompts: incPrompts,
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uslme_colab_pack_${formatDateTimeInTimezone(new Date(), activeTimezone, { dateOnly: true })}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setColabStatus(
      `Exported ${bundle.questions?.length ?? 0} questions, ${
        bundle.flashcards?.length ?? 0
      } flashcards, and ${bundle.prompts?.length ?? 0} prompts.`
    );
  };

  const handleCopyPromptsJson = async () => {
    const bundle = await onExportBundle({
      includeQuestions: false,
      includeFlashcards: false,
      includePrompts: true,
    });
    await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
    setCopiedPrompts(true);
    setTimeout(() => setCopiedPrompts(false), 2000);
  };

  const handleImportBundleFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setColabError(null);
    setColabStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ColabShareBundle;
      const res = await onImportBundle(parsed);
      setColabStatus(
        `Imported +${res.importedQuestions} questions, +${res.importedFlashcards} flashcards, +${res.importedPrompts} prompts (duplicates skipped).`
      );
    } catch (err) {
      setColabError(
        err instanceof Error
          ? err.message
          : "Invalid collaborative JSON file."
      );
    } finally {
      e.target.value = "";
    }
  };

  const openConfirm = (cfg: {
    title: string;
    description: string;
    details?: string[];
    danger?: boolean;
    confirmLabel: string;
    action: () => Promise<void>;
  }) => {
    setConfirmState({ open: true, ...cfg });
  };

  const runConfirmedAction = async () => {
    if (!confirmState.action) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState((prev) => ({ ...prev, open: false, action: null }));
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : "Operation failed.");
      setConfirmState((prev) => ({ ...prev, open: false, action: null }));
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestSyncAllToDrive = () => {
    const existingNames = new Set(driveFiles.map((f) => f.name));
    const willOverwrite = [
      DRIVE_SQLITE_FILENAME,
      DRIVE_CONFIG_FILENAME,
      DRIVE_BUNDLE_FILENAME,
    ].filter((n) => existingNames.has(n));

    openConfirm({
      title: "Sync QBank, Config & Prompts to Google Drive?",
      description:
        willOverwrite.length > 0
          ? "This will upload and overwrite existing backup files in your 'USLME-Colab-Q-bank' Google Drive folder:"
          : "This will create and upload your QBank backup files inside a new 'USLME-Colab-Q-bank' folder in Google Drive:",
      details: [
        DRIVE_SQLITE_FILENAME,
        DRIVE_CONFIG_FILENAME,
        DRIVE_BUNDLE_FILENAME,
      ],
      confirmLabel: "Sync to Drive",
      action: async () => {
        setDriveError(null);
        setDriveStatus(null);
        const [sqliteBlob, bundle] = await Promise.all([
          onExportSqliteBlob(),
          onExportBundle({
            includeQuestions: true,
            includeFlashcards: true,
            includePrompts: true,
          }),
        ]);
        const updated = await syncBackupToDrive({
          sqliteBlob,
          config: {
            schemaVersion: 1,
            updatedAt: new Date().toISOString(),
            preferences: {
              uiLang: preferences.uiLang,
              targetLang: preferences.targetLang,
              darkMode: preferences.darkMode,
              timezone: activeTimezone,
              defaultNoteAttachmentLayout:
                preferences.defaultNoteAttachmentLayout ?? "below",
              aiProvider: preferences.aiProvider ?? "auto",
              aiAutoFallback: preferences.aiAutoFallback ?? true,
              aiFallbackOrder: currentFallbackOrder,
              aiAttachmentLangMode: preferences.aiAttachmentLangMode ?? "en",
            },
            prompts: prompts.map((p) => ({
              title: p.title,
              promptText: p.promptText,
              mode: p.mode,
            })),
          },
          bundle,
        });
        setDriveFiles(updated);
        setDriveStatus(
          "Synced SQLite database, preferences, prompts, and collaborative bundle to Google Drive."
        );
      },
    });
  };

  const requestRestoreConfigFromDrive = () => {
    const cfgFile = driveFiles.find((f) => f.name === DRIVE_CONFIG_FILENAME);
    if (!cfgFile) return;

    openConfirm({
      title: "Restore Preferences & Prompts from Google Drive?",
      description:
        "This will overwrite your local language settings and import/update your custom AI prompts using the file saved in Google Drive.",
      details: [
        `${cfgFile.name} (Modified: ${formatDateTimeInTimezone(cfgFile.modifiedTime, activeTimezone)})`,
      ],
      confirmLabel: "Restore Config",
      action: async () => {
        setDriveError(null);
        const cfg = await downloadDriveConfig(cfgFile.id);
        await onApplyDriveConfig({
          preferences: cfg.preferences,
          prompts: cfg.prompts,
        });
        setDriveStatus(
          "Preferences and custom prompts restored from Google Drive."
        );
      },
    });
  };

  const requestRestoreDbFromDrive = () => {
    const dbFile = driveFiles.find((f) => f.name === DRIVE_SQLITE_FILENAME);
    if (!dbFile) return;

    openConfirm({
      title: "Replace Local SQLite Database with Drive Backup?",
      description:
        "WARNING: This will replace your current local SQLite database (questions, blocks, flashcards, and notes on this device) with the backup stored in Google Drive.",
      details: [
        `${dbFile.name} (Modified: ${formatDateTimeInTimezone(dbFile.modifiedTime, activeTimezone)})`,
      ],
      danger: true,
      confirmLabel: "Replace Local Database",
      action: async () => {
        setDriveError(null);
        const blob = await downloadDriveFileAsBlob(dbFile.id);
        const buf = await blob.arrayBuffer();
        await onRestoreSqliteBytes(new Uint8Array(buf));
        setDriveStatus("Full SQLite database restored from Google Drive.");
      },
    });
  };

  const hasDriveConfig = driveFiles.some(
    (f) => f.name === DRIVE_CONFIG_FILENAME
  );
  const hasDriveSqlite = driveFiles.some(
    (f) => f.name === DRIVE_SQLITE_FILENAME
  );
  const driveRestorePoints = driveFiles.filter((f) =>
    f.name.startsWith(DRIVE_RP_PREFIX)
  );

  const toggleCreateDomain = (d: RestoreDomain) => {
    setRpCreateDomains((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const handleCreateRestorePoint = async (target: "local" | "drive") => {
    if (rpCreateDomains.length === 0) return;
    setRpBusy(true);
    setRpError(null);
    setRpStatus(null);
    try {
      if (target === "drive" && !hasDriveToken && onAuthorizeDrive) {
        const ok = await onAuthorizeDrive();
        if (!ok) {
          setRpError("Google Drive authorization was cancelled.");
          setRpBusy(false);
          return;
        }
      }
      const snapshot = await onBuildRestorePoint({
        label: rpLabel.trim() || undefined,
        trigger: "manual",
        domains: rpCreateDomains,
      });

      if (target === "local") {
        await saveLocalRestorePoint(snapshot);
        await loadLocalPoints();
        setRpStatus(`Local restore point "${snapshot.label}" saved.`);
      } else {
        const sqliteBlob =
          rpCreateDomains.length === 4 ? await onExportSqliteBlob() : undefined;
        const updated = await uploadRestorePointToDrive(snapshot, sqliteBlob);
        setDriveFiles(updated);
        setRpTab("drive");
        setRpStatus(`Drive restore point "${snapshot.label}" uploaded.`);
      }
      setRpLabel("");
    } catch (err) {
      setRpError(
        err instanceof Error ? err.message : "Failed to create restore point."
      );
    } finally {
      setRpBusy(false);
    }
  };

  const openSelectiveRestoreForLocal = (snapshot: RestorePointPayload) => {
    setSelectiveModal({
      open: true,
      source: "local",
      snapshot,
      selectedDomains: [...snapshot.domains],
    });
  };

  const openSelectiveRestoreForDriveFile = async (file: DriveFileMeta) => {
    if (file.name.endsWith(".sqlite")) {
      openConfirm({
        title: "Restore Full SQLite Restore Point from Drive?",
        description: `Replace your current local SQLite database with ${file.name}? A local safety restore point will be saved automatically first.`,
        danger: true,
        confirmLabel: "Restore Full DB",
        action: async () => {
          const safety = await onBuildRestorePoint({
            label: "Auto pre-restore safety",
            trigger: "pre_restore",
            domains: ["questions", "flashcards", "notes", "config"],
          });
          await saveLocalRestorePoint(safety);
          await loadLocalPoints();
          const blob = await downloadDriveFileAsBlob(file.id);
          await onRestoreSqliteBytes(new Uint8Array(await blob.arrayBuffer()));
          setRpStatus(`Restored full SQLite database from ${file.name}.`);
        },
      });
      return;
    }

    setRpBusy(true);
    setRpError(null);
    try {
      const snapshot = await downloadDriveRestorePoint(file.id);
      setSelectiveModal({
        open: true,
        source: "drive",
        snapshot,
        selectedDomains: [...snapshot.domains],
      });
    } catch (err) {
      setRpError(
        err instanceof Error ? err.message : "Failed to load Drive restore point."
      );
    } finally {
      setRpBusy(false);
    }
  };

  const executeSelectiveRestore = async () => {
    if (!selectiveModal.snapshot || selectiveModal.selectedDomains.length === 0)
      return;
    setRpBusy(true);
    setRpError(null);
    setRpStatus(null);
    try {
      const safety = await onBuildRestorePoint({
        label: `Pre-restore (${selectiveModal.selectedDomains.join(", ")})`,
        trigger: "pre_restore",
        domains: selectiveModal.selectedDomains,
      });
      await saveLocalRestorePoint(safety);
      await loadLocalPoints();

      const res = await onRestoreFromSnapshot(
        selectiveModal.snapshot,
        selectiveModal.selectedDomains
      );
      setSelectiveModal({
        open: false,
        source: "local",
        snapshot: null,
        selectedDomains: [],
      });
      setRpStatus(
        `Restored modules: ${res.restored.join(", ")}. Your other modules were kept untouched.`
      );
    } catch (err) {
      setRpError(
        err instanceof Error ? err.message : "Failed to restore snapshot."
      );
    } finally {
      setRpBusy(false);
    }
  };

  const domainLabel = (d: RestoreDomain) => {
    if (d === "questions") return strings.settings.domainQuestions;
    if (d === "flashcards") return strings.settings.domainFlashcards;
    if (d === "notes") return strings.settings.domainNotes;
    return strings.settings.domainConfig;
  };

  const driveTokenInfo = getDriveTokenInfo();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6 overflow-x-clip">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {strings.settings.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {strings.settings.subtitle}
          </p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Language Preferences & Google Drive Cloud Sync */}
        <div className="lg:col-span-5 space-y-6 min-w-0">
          {/* 1. Language & Bilingual Config */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-sky-700 dark:text-sky-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {strings.settings.langSection}
              </h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.uiLangLabel}
                </label>
                <select
                  value={preferences.uiLang}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      uiLang: e.target.value as UILanguage,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {UI_LANG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.targetLangLabel}
                </label>
                <select
                  value={preferences.targetLang}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      targetLang: e.target.value as TargetTranslationLanguage,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {TARGET_LANG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Translations generated during exam blocks are stored in SQLite under this language code.
                </p>
              </div>

              <div className="border-t border-slate-200/80 pt-3 dark:border-slate-800">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.aiAttachmentLangLabel}
                </label>
                <div className="inline-flex w-full rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdatePreferences({
                        aiAttachmentLangMode: "en" as AIAttachmentLangMode,
                      })
                    }
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      (preferences.aiAttachmentLangMode ?? "en") === "en"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    {strings.settings.aiAttachmentLangEn}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdatePreferences({
                        aiAttachmentLangMode: "target" as AIAttachmentLangMode,
                      })
                    }
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer truncate ${
                      preferences.aiAttachmentLangMode === "target"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    {targetLangDisplayLabel}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {strings.settings.aiAttachmentLangHint}
                </p>
              </div>
            </div>
          </section>

          {/* 1A-0. Multi-Provider AI Router & Automatic Fallback (Server Secrets Only) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Cpu className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.settings.aiRouterSectionTitle}
                </h2>
              </div>
              <button
                type="button"
                disabled={aiProvidersLoading}
                onClick={() => void loadAiProvidersStatus()}
                className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${aiProvidersLoading ? "animate-spin" : ""}`}
                />
                <span>{strings.settings.aiRefreshStatusBtn}</span>
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              {strings.settings.aiRouterSectionDesc}
            </p>

            {/* Server readiness hairline rows */}
            <div className="divide-y divide-slate-200/80 border-y border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
              {(aiProvidersStatus.length > 0
                ? aiProvidersStatus
                : ([
                    {
                      id: "gemini",
                      label: "Google Gemini",
                      configured: false,
                      defaultModel: "gemini-4-hydrogen",
                      capabilities: { text: true, vision: true, json: true, audio: true },
                    },
                    {
                      id: "openai",
                      label: "OpenAI",
                      configured: false,
                      defaultModel: "gpt-4o-mini",
                      capabilities: { text: true, vision: true, json: true, audio: true },
                    },
                    {
                      id: "claude",
                      label: "Anthropic Claude",
                      configured: false,
                      defaultModel: "claude-sonnet-4-20250514",
                      capabilities: { text: true, vision: true, json: true, audio: false },
                    },
                  ] as AIProviderCapabilityStatus[])
              ).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {p.label}
                    </span>
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {p.defaultModel}
                    </span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
                      p.configured
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {p.configured ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {p.configured
                        ? strings.settings.aiServerStatusReady
                        : strings.settings.aiServerStatusMissing}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.aiProviderLabel}
                </label>
                <select
                  value={preferences.aiProvider ?? "auto"}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      aiProvider: e.target.value as AIProviderPreference,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="auto">{strings.settings.aiProviderAuto}</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI (GPT-4o)</option>
                  <option value="claude">Anthropic Claude</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.aiAutoFallback ?? true}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      aiAutoFallback: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {strings.settings.aiAutoFallbackLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {strings.settings.aiAutoFallbackHint}
                  </div>
                </div>
              </label>

              {(preferences.aiAutoFallback ?? true) && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {strings.settings.aiFallbackOrderLabel}
                  </div>
                  <div className="divide-y divide-slate-200/70 rounded-lg border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                    {currentFallbackOrder.map((pid, idx) => {
                      const label =
                        pid === "gemini"
                          ? "Google Gemini"
                          : pid === "openai"
                            ? "OpenAI"
                            : "Anthropic Claude";
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-400">
                              {idx + 1}.
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveFallbackProvider(idx, -1)}
                              aria-label={`Move ${label} up`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === currentFallbackOrder.length - 1}
                              onClick={() => moveFallbackProvider(idx, 1)}
                              aria-label={`Move ${label} down`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {strings.settings.aiSecretsHint}
              </p>
            </div>
          </section>

          {/* 1A. Timezone & Note Creation Locale */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.settings.timezoneSectionTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  const detected = detectDeviceTimezone();
                  setConfiguredTimezone(detected);
                  void onUpdatePreferences({ timezone: detected });
                }}
                className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                <span>{strings.settings.syncFromDeviceBtn}</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                <span className="text-slate-600 dark:text-slate-400">
                  {strings.settings.deviceTimezoneLabel}:
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {deviceTimezone} ({getTimezoneOffsetLabel(deviceTimezone)})
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.activeTimezoneLabel}
                </label>
                <input
                  type="text"
                  value={tzFilter}
                  onChange={(e) => setTzFilter(e.target.value)}
                  placeholder="America/Sao_Paulo, UTC-03, Europe..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <select
                  value={activeTimezone}
                  onChange={(e) => {
                    const nextTz = e.target.value;
                    setConfiguredTimezone(nextTz);
                    void onUpdatePreferences({ timezone: nextTz });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {filteredTimezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz} ({getTimezoneOffsetLabel(tz)})
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{strings.settings.refCodePreviewLabel}:</span>
                  <span className="font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                    {liveNoteCodePreview} ·{" "}
                    {formatDateTimeInTimezone(new Date(), activeTimezone)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.defaultAttachmentLayoutLabel}
                </label>
                <select
                  value={preferences.defaultNoteAttachmentLayout ?? "below"}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      defaultNoteAttachmentLayout: e.target
                        .value as NoteAttachmentLayout,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="below">{strings.notesView.layoutBelow}</option>
                  <option value="grid">{strings.notesView.layoutGrid}</option>
                  <option value="list_right">{strings.notesView.layoutListRight}</option>
                  <option value="list_left">{strings.notesView.layoutListLeft}</option>
                </select>
              </div>
            </div>
          </section>

          {/* 1B. Workspace & Study Preferences (Autosave Drafts, USMLE Phase, Default FSRS Unlock) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.drafts.settingsSectionTitle}
                </h2>
              </div>
              {onOpenDrafts && (
                <button
                  type="button"
                  onClick={onOpenDrafts}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <span>{strings.drafts.drawerTitle}</span>
                  <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400">
                    ({activeDraftsCount})
                  </span>
                </button>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 dark:border-slate-800 dark:bg-slate-950">
              <label className="flex items-start justify-between gap-3 text-xs text-slate-800 cursor-pointer dark:text-slate-200">
                <span className="font-semibold leading-snug">
                  {strings.drafts.settingsToggle}
                </span>
                <input
                  type="checkbox"
                  checked={preferences.autosaveDrafts ?? true}
                  onChange={(e) =>
                    void onUpdatePreferences({ autosaveDrafts: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {strings.drafts.settingsToggleHint}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.planner.folderPhaseLabel}
                </label>
                <select
                  value={preferences.activeStudyPhase ?? "consolidation"}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      activeStudyPhase: e.target.value as StudyPhase,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="consolidation">{strings.planner.phase1Label}</option>
                  <option value="dedicated">{strings.planner.phase2Label}</option>
                  <option value="custom">{strings.planner.phase3Label}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.flashcardRules.defaultSettingLabel}
                </label>
                <select
                  value={preferences.defaultFlashcardReleaseMode ?? "immediate"}
                  onChange={(e) =>
                    void onUpdatePreferences({
                      defaultFlashcardReleaseMode: e.target
                        .value as FlashcardReleaseMode,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="immediate">{strings.flashcardRules.immediate}</option>
                  <option value="on_solve_all">{strings.flashcardRules.on_solve_all}</option>
                  <option value="on_solve_limit">{strings.flashcardRules.on_solve_limit}</option>
                  <option value="on_incorrect">{strings.flashcardRules.on_incorrect}</option>
                  <option value="by_option">{strings.flashcardRules.by_option}</option>
                </select>
              </div>
            </div>

            {onPurgeArchivedDrafts && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      const removed = await onPurgeArchivedDrafts();
                      setPurgedMsg(`${removed} archived draft(s) removed.`);
                    })();
                  }}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{strings.drafts.purgeArchivedBtn}</span>
                </button>
                {purgedMsg && (
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    {purgedMsg}
                  </span>
                )}
              </div>
            )}
          </section>

          {/* 2. Google Account & Google Drive Cloud Sync */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 truncate dark:text-slate-100">
                  {strings.settings.driveSection}
                </h2>
              </div>
              {isGoogleConnected && (
                <button
                  type="button"
                  onClick={() => void loadDriveFiles()}
                  disabled={driveLoading}
                  title="Refresh Drive status"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0 dark:hover:bg-slate-800"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${driveLoading ? "animate-spin" : ""}`}
                  />
                </button>
              )}
            </div>

            {!isGoogleConnected ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-3">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {strings.auth.aiLockedDesc}
                </p>
                {onToggleKeepSession && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={keepGoogleSession}
                      onChange={(e) => void onToggleKeepSession(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-sky-700"
                    />
                    <span>{strings.auth.keepSignedIn}</span>
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => void onGoogleSignIn()}
                  className="inline-flex w-fit items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  {strings.auth.signInGoogle}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="min-w-0">
                    <div className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                      {googleUser?.displayName || googleUser?.email || "Google User"}
                    </div>
                    {googleUser?.email && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                        {googleUser.email}
                      </div>
                    )}
                    <div className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {hasDriveToken && driveTokenInfo.connected
                        ? `${strings.settings.driveTokenActive}${
                            driveTokenInfo.expiresInMinutes
                              ? ` (~${driveTokenInfo.expiresInMinutes}m)`
                              : ""
                          }`
                        : strings.settings.driveTokenExpired}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    className="inline-flex w-fit items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <LogOut className="h-3 w-3" />
                    {strings.auth.signOut}
                  </button>
                </div>

                {onToggleKeepSession && (
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 cursor-pointer dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    <span className="font-medium">{strings.auth.keepSignedIn}</span>
                    <input
                      type="checkbox"
                      checked={keepGoogleSession}
                      onChange={(e) => void onToggleKeepSession(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                    />
                  </label>
                )}

                <p className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                  {strings.settings.driveAuthExplanation}
                </p>

                {!hasDriveToken && onAuthorizeDrive ? (
                  <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200 space-y-2.5">
                    <p className="leading-relaxed">
                      {strings.auth.sessionPersistedDriveHint}
                    </p>
                    <button
                      type="button"
                      onClick={() => void onAuthorizeDrive()}
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      {strings.auth.authorizeDrive}
                    </button>
                  </div>
                ) : (
                  <>
                    {driveStatus && (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 break-words">{driveStatus}</span>
                      </div>
                    )}

                    {driveError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 break-words dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                        {driveError}
                      </div>
                    )}

                    {/* Drive Files Summary */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Drive Folder: USLME-Colab-Q-bank
                      </div>
                      {driveFiles.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No backup files found in Google Drive yet.
                        </p>
                      ) : (
                        driveFiles.map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                          >
                            <span className="min-w-0 flex-1 font-mono truncate">
                              {f.name}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                              {formatDateTimeInTimezone(f.modifiedTime, activeTimezone, {
                                dateOnly: true,
                              })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={requestSyncAllToDrive}
                        className="inline-flex w-fit items-center gap-2 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                      >
                        <Cloud className="h-3.5 w-3.5" />
                        {strings.settings.driveSyncNow}
                      </button>

                      <button
                        type="button"
                        disabled={!hasDriveConfig}
                        onClick={requestRestoreConfigFromDrive}
                        className="w-fit rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      >
                        {strings.settings.driveRestoreConfig}
                      </button>
                      <button
                        type="button"
                        disabled={!hasDriveSqlite}
                        onClick={requestRestoreDbFromDrive}
                        className="w-fit rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      >
                        {strings.settings.driveRestoreDb}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* 2A. AutoSync Continuous Cloud Mirror */}
          {autoSyncSettings && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <RefreshCw
                    className={`h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400 ${
                      autoSyncBusy ? "animate-spin" : ""
                    }`}
                  />
                  <h2 className="font-display text-base font-bold text-slate-900 truncate dark:text-slate-100">
                    {strings.settings.autoSyncTitle}
                  </h2>
                </div>
                {onRunAutoSyncNow && (
                  <button
                    type="button"
                    disabled={autoSyncBusy || !isGoogleConnected}
                    onClick={() => void onRunAutoSyncNow()}
                    className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                  >
                    {autoSyncBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>{strings.settings.autoSyncNowBtn}</span>
                  </button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {strings.settings.autoSyncSubtitle}
              </p>

              <div className="space-y-2.5">
                {onToggleAutoSync && (
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 cursor-pointer dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    <span className="font-semibold">
                      {strings.settings.autoSyncEnable}
                    </span>
                    <input
                      type="checkbox"
                      checked={autoSyncSettings.enabled}
                      onChange={(e) => void onToggleAutoSync(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                    />
                  </label>
                )}

                {onToggleAutoResolveTimestamp && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 space-y-1 dark:border-slate-800 dark:bg-slate-950">
                    <label className="flex items-center justify-between gap-3 text-xs text-slate-800 cursor-pointer dark:text-slate-200">
                      <span className="font-medium">
                        {strings.settings.autoSyncTimestampToggle}
                      </span>
                      <input
                        type="checkbox"
                        checked={autoSyncSettings.autoResolveByTimestamp}
                        onChange={(e) =>
                          onToggleAutoResolveTimestamp(e.target.checked)
                        }
                        className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                      />
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {strings.settings.autoSyncTimestampHint}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                  <span>{strings.settings.autoSyncLastSynced}:</span>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {autoSyncSettings.lastSyncedAt
                      ? formatDateTimeInTimezone(
                          autoSyncSettings.lastSyncedAt,
                          activeTimezone,
                          { includeSeconds: true }
                        )
                      : strings.settings.autoSyncNever}
                  </span>
                </div>

                {autoSyncSettings.pendingOfflineChanges && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                    {strings.settings.autoSyncPending}
                  </p>
                )}

                {autoSyncSettings.lastError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 break-words dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    {autoSyncSettings.lastError}
                  </p>
                )}

                {autoSyncConflict && onResolveAutoSyncConflict && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3.5 space-y-3 dark:border-amber-700 dark:bg-amber-950/30">
                    <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {strings.settings.autoSyncConflictTitle}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 text-[11px]">
                      <div className="rounded-md border border-amber-200 bg-white p-2 dark:border-amber-800/60 dark:bg-slate-900">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          Local ({formatDateTimeInTimezone(autoSyncConflict.localSnapshot.updatedAt, activeTimezone)})
                        </div>
                        <div className="mt-0.5 font-mono text-slate-500">
                          {autoSyncConflict.localSnapshot.payload.questions.length} Q ·{" "}
                          {autoSyncConflict.localSnapshot.payload.flashcards.length} FC ·{" "}
                          {autoSyncConflict.localSnapshot.payload.studyNotes.length} Notes
                        </div>
                      </div>
                      <div className="rounded-md border border-amber-200 bg-white p-2 dark:border-amber-800/60 dark:bg-slate-900">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          Cloud ({formatDateTimeInTimezone(autoSyncConflict.remoteSnapshot.updatedAt, activeTimezone)})
                        </div>
                        <div className="mt-0.5 font-mono text-slate-500">
                          {autoSyncConflict.remoteSnapshot.payload.questions.length} Q ·{" "}
                          {autoSyncConflict.remoteSnapshot.payload.flashcards.length} FC ·{" "}
                          {autoSyncConflict.remoteSnapshot.payload.studyNotes.length} Notes
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={autoSyncBusy}
                        onClick={() => void onResolveAutoSyncConflict("keep_local")}
                        className="w-fit rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {strings.settings.autoSyncKeepLocal}
                      </button>
                      <button
                        type="button"
                        disabled={autoSyncBusy}
                        onClick={() => void onResolveAutoSyncConflict("use_cloud")}
                        className="w-fit rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {strings.settings.autoSyncUseCloud}
                      </button>
                      <button
                        type="button"
                        disabled={autoSyncBusy}
                        onClick={() => void onResolveAutoSyncConflict("merge")}
                        className="w-fit rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                      >
                        {strings.settings.autoSyncMergeBoth}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 2B. Granular Independent Restore Points (Device & Google Drive) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {strings.settings.restorePointsTitle}
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {strings.settings.restorePointsSubtitle}
                </p>
              </div>
            </div>

            {/* Create snapshot controls */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/70 space-y-3">
              <input
                type="text"
                value={rpLabel}
                onChange={(e) => setRpLabel(e.target.value)}
                placeholder={strings.settings.snapshotLabelPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                {(
                  ["questions", "flashcards", "notes", "config"] as RestoreDomain[]
                ).map((d) => (
                  <label
                    key={d}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 cursor-pointer dark:border-slate-800 dark:bg-slate-900"
                  >
                    <input
                      type="checkbox"
                      checked={rpCreateDomains.includes(d)}
                      onChange={() => toggleCreateDomain(d)}
                      className="rounded border-slate-300 text-sky-700"
                    />
                    <span className="truncate">{domainLabel(d)}</span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={rpBusy || rpCreateDomains.length === 0}
                  onClick={() => void handleCreateRestorePoint("local")}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  {strings.settings.createLocalSnapshot}
                </button>
                {isGoogleConnected && (
                  <button
                    type="button"
                    disabled={rpBusy || rpCreateDomains.length === 0}
                    onClick={() => void handleCreateRestorePoint("drive")}
                    className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                  >
                    {rpBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Cloud className="h-3.5 w-3.5" />
                    )}
                    {strings.settings.createDriveSnapshot}
                  </button>
                )}
              </div>
            </div>

            {rpStatus && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{rpStatus}</span>
              </div>
            )}
            {rpError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {rpError}
              </div>
            )}

            {/* Saved Restore Points List (Device vs Drive) */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setRpTab("local")}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  rpTab === "local"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {strings.settings.localSnapshotsTab} ({localPoints.length})
              </button>
              <button
                type="button"
                onClick={() => setRpTab("drive")}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  rpTab === "drive"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {strings.settings.driveSnapshotsTab} ({driveRestorePoints.length})
              </button>
            </div>

            {rpTab === "local" ? (
              localPoints.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No local restore points yet.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={
                          localPoints.length > 0 &&
                          selectedLocalRpIds.length === localPoints.length
                        }
                        onChange={(e) =>
                          setSelectedLocalRpIds(
                            e.target.checked
                              ? localPoints.map((pt) => pt.id)
                              : []
                          )
                        }
                        className="rounded border-slate-300 text-sky-700"
                      />
                      <span>{strings.settings.selectAll}</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedLocalRpIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const ids = [...selectedLocalRpIds];
                            openConfirm({
                              title: `${strings.settings.deleteSelected} (${ids.length})?`,
                              description:
                                "Selected local restore points will be permanently removed from this device.",
                              danger: true,
                              confirmLabel: strings.settings.deleteSelected,
                              action: async () => {
                                const removed =
                                  await deleteLocalRestorePoints(ids);
                                setSelectedLocalRpIds([]);
                                await loadLocalPoints();
                                setRpStatus(
                                  `${removed} local restore point(s) deleted.`
                                );
                              },
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                          {strings.settings.deleteSelected} (
                          {selectedLocalRpIds.length})
                        </button>
                      )}

                      {localPoints.some((pt) => pt.trigger !== "manual") && (
                        <button
                          type="button"
                          onClick={() => {
                            const countAuto = localPoints.filter(
                              (pt) => pt.trigger !== "manual"
                            ).length;
                            openConfirm({
                              title: `${strings.settings.clearAutoSnapshots} (${countAuto})?`,
                              description:
                                "Removes automatic daily and pre-restore snapshots while keeping all your manual restore points.",
                              danger: true,
                              confirmLabel: strings.settings.clearAutoSnapshots,
                              action: async () => {
                                const removed =
                                  await clearLocalRestorePoints("auto_only");
                                await loadLocalPoints();
                                setRpStatus(
                                  `${removed} automatic restore point(s) cleared.`
                                );
                              },
                            });
                          }}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {strings.settings.clearAutoSnapshots}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          openConfirm({
                            title: `${strings.settings.clearAllSnapshots} (${localPoints.length})?`,
                            description:
                              "All local restore points on this device will be permanently deleted. Your active SQLite database is not affected.",
                            danger: true,
                            confirmLabel: strings.settings.clearAllSnapshots,
                            action: async () => {
                              const removed =
                                await clearLocalRestorePoints("all");
                              setSelectedLocalRpIds([]);
                              await loadLocalPoints();
                              setRpStatus(
                                `${removed} local restore point(s) deleted.`
                              );
                            },
                          });
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        {strings.settings.clearAllSnapshots}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {localPoints.map((pt) => {
                      const triggerText =
                        pt.trigger === "auto_daily"
                          ? strings.settings.triggerAuto
                          : pt.trigger === "pre_restore"
                          ? strings.settings.triggerPreRestore
                          : strings.settings.triggerManual;
                      const checked = selectedLocalRpIds.includes(pt.id);

                      return (
                        <div
                          key={pt.id}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 py-2.5"
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={checked}
                              aria-label={`Select ${pt.label}`}
                              onChange={(e) =>
                                setSelectedLocalRpIds((prev) =>
                                  e.target.checked
                                    ? [...prev, pt.id]
                                    : prev.filter((id) => id !== pt.id)
                                )
                              }
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700 cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {pt.label}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="font-mono tabular-nums">
                                  {formatDateTimeInTimezone(pt.createdAt, activeTimezone)}
                                </span>
                                <span>·</span>
                                <span>{triggerText}</span>
                                <span>·</span>
                                <span>{pt.domains.join(", ")}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => openSelectiveRestoreForLocal(pt)}
                              className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {strings.settings.restoreSelected}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                openConfirm({
                                  title: `Delete "${pt.label}"?`,
                                  description:
                                    "This local restore point will be permanently removed.",
                                  danger: true,
                                  confirmLabel: "Delete",
                                  action: async () => {
                                    await deleteLocalRestorePoint(pt.id);
                                    await loadLocalPoints();
                                    setRpStatus(
                                      `Deleted restore point "${pt.label}".`
                                    );
                                  },
                                });
                              }}
                              aria-label="Delete restore point"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            ) : !isGoogleConnected ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Sign in with Google above to view Drive restore points.
              </p>
            ) : !hasDriveToken && onAuthorizeDrive ? (
              <div className="py-4 text-center space-y-2.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.auth.sessionPersistedDriveHint}
                </p>
                <button
                  type="button"
                  onClick={() => void onAuthorizeDrive()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {strings.auth.authorizeDrive}
                </button>
              </div>
            ) : driveRestorePoints.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No versioned restore points in Google Drive yet.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={
                        driveRestorePoints.length > 0 &&
                        selectedDriveRpIds.length === driveRestorePoints.length
                      }
                      onChange={(e) =>
                        setSelectedDriveRpIds(
                          e.target.checked
                            ? driveRestorePoints.map((f) => f.id)
                            : []
                        )
                      }
                      className="rounded border-slate-300 text-sky-700"
                    />
                    <span>{strings.settings.selectAll}</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedDriveRpIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const ids = [...selectedDriveRpIds];
                          openConfirm({
                            title: `${strings.settings.deleteSelected} (${ids.length})?`,
                            description:
                              "Selected restore point files will be permanently deleted from your Google Drive folder.",
                            danger: true,
                            confirmLabel: strings.settings.deleteSelected,
                            action: async () => {
                              for (const id of ids) {
                                await deleteDriveFile(id);
                              }
                              setSelectedDriveRpIds([]);
                              await loadDriveFiles();
                              setRpStatus(
                                `${ids.length} Drive restore point(s) deleted.`
                              );
                            },
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                        {strings.settings.deleteSelected} (
                        {selectedDriveRpIds.length})
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const allIds = driveRestorePoints.map((f) => f.id);
                        openConfirm({
                          title: `${strings.settings.clearAllSnapshots} (${allIds.length})?`,
                          description:
                            "All versioned restore point files in Google Drive will be deleted.",
                          danger: true,
                          confirmLabel: strings.settings.clearAllSnapshots,
                          action: async () => {
                            for (const id of allIds) {
                              await deleteDriveFile(id);
                            }
                            setSelectedDriveRpIds([]);
                            await loadDriveFiles();
                            setRpStatus(
                              `${allIds.length} Drive restore point(s) deleted.`
                            );
                          },
                        });
                      }}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      {strings.settings.clearAllSnapshots}
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {driveRestorePoints.map((file) => {
                    const checked = selectedDriveRpIds.includes(file.id);
                    return (
                      <div
                        key={file.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            aria-label={`Select ${file.name}`}
                            onChange={(e) =>
                              setSelectedDriveRpIds((prev) =>
                                e.target.checked
                                  ? [...prev, file.id]
                                  : prev.filter((id) => id !== file.id)
                              )
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {file.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {formatDateTimeInTimezone(file.modifiedTime, activeTimezone)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            disabled={rpBusy}
                            onClick={() =>
                              void openSelectiveRestoreForDriveFile(file)
                            }
                            className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {strings.settings.restoreSelected}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              openConfirm({
                                title: `Delete "${file.name}" from Drive?`,
                                description:
                                  "This Drive restore point file will be permanently removed.",
                                danger: true,
                                confirmLabel: "Delete",
                                action: async () => {
                                  await deleteDriveFile(file.id);
                                  await loadDriveFiles();
                                  setRpStatus(
                                    `Deleted Drive restore point "${file.name}".`
                                  );
                                },
                              });
                            }}
                            aria-label="Delete Drive restore point"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 3. Collaborative File Sharing (GitHub / WhatsApp) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4 min-w-0">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-sky-700 dark:text-sky-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {strings.settings.colabSection}
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {strings.settings.colabDesc}
            </p>

            <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incQuestions}
                  onChange={(e) => setIncQuestions(e.target.checked)}
                  className="rounded border-slate-300 text-sky-700"
                />
                Questions
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incFlashcards}
                  onChange={(e) => setIncFlashcards(e.target.checked)}
                  className="rounded border-slate-300 text-sky-700"
                />
                Decks & Flashcards
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incPrompts}
                  onChange={(e) => setIncPrompts(e.target.checked)}
                  className="rounded border-slate-300 text-sky-700"
                />
                Prompts
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadColabBundle()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Download className="h-3.5 w-3.5" />
                {strings.settings.exportBundle}
              </button>

              <button
                type="button"
                onClick={() => bundleInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5" />
                {strings.settings.importBundle}
              </button>
              <input
                ref={bundleInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBundleFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => void handleCopyPromptsJson()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {copiedPrompts ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {strings.settings.copyPromptPack}
              </button>
            </div>

            {colabStatus && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                {colabStatus}
              </p>
            )}
            {colabError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {colabError}
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Custom AI Tutor Prompts CRUD */}
        <div className="lg:col-span-7 min-w-0">
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.settings.promptsSection}
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {prompts.length} prompts
              </span>
            </div>

            {/* Create / Edit Prompt Form */}
            <form
              onSubmit={handlePromptSubmit}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {strings.settings.promptTitleLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={promptTitle}
                    onChange={(e) => setPromptTitle(e.target.value)}
                    placeholder="Ex: Mechanism + First-line Drug"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {strings.settings.promptModeLabel}
                  </label>
                  <select
                    value={promptMode}
                    onChange={(e) => setPromptMode(e.target.value as PromptMode)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {PROMPT_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.settings.promptTextLabel}
                </label>
                <textarea
                  rows={2}
                  required
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Instruction sent to Gemini when clicking this quick prompt button during exam blocks..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                {editingPromptId !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromptId(undefined);
                      setPromptTitle("");
                      setPromptText("");
                      setPromptMode("general");
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {strings.register.cancel}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingPrompt || !promptTitle.trim() || !promptText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
                >
                  {savingPrompt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  {editingPromptId !== undefined
                    ? strings.settings.savePrompt
                    : strings.settings.addPrompt}
                </button>
              </div>
            </form>

            {/* Prompt List */}
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {prompts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between gap-4 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {p.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {p.mode}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {p.promptText}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditPrompt(p)}
                      title="Edit prompt"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openConfirm({
                          title: "Delete Custom Prompt?",
                          description: `Remove "${p.title}" from your quick AI Tutor prompts?`,
                          danger: true,
                          confirmLabel: "Delete Prompt",
                          action: async () => {
                            await onDeletePrompt(p.id);
                            if (editingPromptId === p.id) {
                              setEditingPromptId(undefined);
                              setPromptTitle("");
                              setPromptText("");
                            }
                          },
                        })
                      }
                      title="Delete prompt"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        details={confirmState.details}
        danger={confirmState.danger}
        confirmLabel={confirmState.confirmLabel}
        cancelLabel={strings.register.cancel}
        busy={confirmBusy}
        onConfirm={runConfirmedAction}
        onCancel={() =>
          setConfirmState((prev) => ({ ...prev, open: false, action: null }))
        }
      />

      {/* Selective Module Restore Modal */}
      {selectiveModal.open && selectiveModal.snapshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() =>
            !rpBusy &&
            setSelectiveModal((prev) => ({ ...prev, open: false }))
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {selectiveModal.snapshot.label}
                </h3>
                <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                  {formatDateTimeInTimezone(
                    selectiveModal.snapshot.createdAt,
                    activeTimezone,
                    { includeSeconds: true }
                  )}{" "}
                  · {selectiveModal.source === "drive" ? "Google Drive" : "Local"}
                </p>
              </div>
              <button
                type="button"
                disabled={rpBusy}
                onClick={() =>
                  setSelectiveModal((prev) => ({ ...prev, open: false }))
                }
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-900 flex items-start gap-2 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-sky-700 dark:text-sky-400" />
              <span>
                Select only the modules you want to roll back. Unchecked modules
                remain intact. A pre-restore safety point is created automatically.
              </span>
            </div>

            <div className="space-y-2">
              {selectiveModal.snapshot.domains.map((d) => {
                const checked = selectiveModal.selectedDomains.includes(d);
                const count =
                  d === "questions"
                    ? selectiveModal.snapshot?.counts.questions
                    : d === "flashcards"
                    ? selectiveModal.snapshot?.counts.flashcards
                    : d === "notes"
                    ? selectiveModal.snapshot?.counts.notes
                    : selectiveModal.snapshot?.counts.prompts;

                return (
                  <label
                    key={d}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                      checked
                        ? "border-sky-600 bg-sky-50/50 text-slate-900 dark:border-sky-500 dark:bg-sky-950/30 dark:text-slate-100"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectiveModal((prev) => ({
                            ...prev,
                            selectedDomains: checked
                              ? prev.selectedDomains.filter((x) => x !== d)
                              : [...prev.selectedDomains, d],
                          }))
                        }
                        className="rounded border-slate-300 text-sky-700"
                      />
                      {domainLabel(d)}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {count ?? 0}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={rpBusy}
                onClick={() =>
                  setSelectiveModal((prev) => ({ ...prev, open: false }))
                }
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {strings.register.cancel}
              </button>
              <button
                type="button"
                disabled={
                  rpBusy || selectiveModal.selectedDomains.length === 0
                }
                onClick={() => void executeSelectiveRestore()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
              >
                {rpBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {strings.settings.restoreSelected}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
