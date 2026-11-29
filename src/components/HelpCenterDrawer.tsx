import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Compass,
  FileText,
  HelpCircle,
  Keyboard,
  Lightbulb,
  Monitor,
  RotateCcw,
  Search,
  Smartphone,
  Tablet,
  Tag,
  X,
} from "lucide-react";
import type { UILanguage } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  getHelpCatalog,
  type HelpDocArticle,
  type QuickStartMilestone,
} from "../data/helpGuides";
import type { DeviceFormat } from "../utils/deviceFormat";
import type {
  HelpDeviceOverride,
  HelpExperienceLevel,
  HelpGuideId,
  HelpScreenId,
  HelpState,
} from "../utils/helpState";
import { HelpVisualStage } from "./HelpVisualStage";

interface HelpCenterDrawerProps {
  open: boolean;
  initialGuideId?: HelpGuideId | null;
  uiLang: UILanguage;
  strings: UIStrings["help"];
  helpState: HelpState;
  detectedDeviceFormat: DeviceFormat;
  quickStartMetrics: {
    questionCount: number;
    blockCount: number;
    flashcardOrNoteCount: number;
    checkinCount?: number;
    hasBackupOrGoogle: boolean;
  };
  onClose: () => void;
  onSetExperienceLevel: (level: HelpExperienceLevel) => void;
  onSetDeviceOverride: (override: HelpDeviceOverride) => void;
  onRestoreTips: () => void;
  onToggleQuickStartStep: (stepId: string) => void;
  onNavigateToScreen: (
    screenId: HelpScreenId,
    subTab?: "builder" | "history"
  ) => void;
  onOpenCheckin?: () => void;
  onOpenTagManager?: () => void;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export const HelpCenterDrawer: React.FC<HelpCenterDrawerProps> = ({
  open,
  initialGuideId = null,
  uiLang,
  strings,
  helpState,
  detectedDeviceFormat,
  quickStartMetrics,
  onClose,
  onSetExperienceLevel,
  onSetDeviceOverride,
  onRestoreTips,
  onToggleQuickStartStep,
  onNavigateToScreen,
  onOpenCheckin,
  onOpenTagManager,
}) => {
  const [tab, setTab] = useState<"quickstart" | "guides" | "docs" | "faq">(
    initialGuideId ? "guides" : "quickstart"
  );
  const [selectedGuideId, setSelectedGuideId] = useState<HelpGuideId>(
    initialGuideId || "capture_ocr_media"
  );
  const [selectedDocCategory, setSelectedDocCategory] = useState<string>("ALL");
  const [expandedDocIds, setExpandedDocIds] = useState<string[]>([
    "doc_notes_folders",
    "doc_ai_router_sync",
  ]);
  const [search, setSearch] = useState("");
  const [restoredToast, setRestoredToast] = useState(false);
  const [failedThumbKeys, setFailedThumbKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open && initialGuideId) {
      setTab("guides");
      setSelectedGuideId(initialGuideId);
    }
  }, [open, initialGuideId]);

  useEffect(() => {
    setSelectedDocCategory("ALL");
  }, [uiLang]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const catalog = useMemo(() => getHelpCatalog(uiLang), [uiLang]);
  const qNorm = normalizeSearchText(search.trim());
  const qTokens = useMemo(
    () => (qNorm ? qNorm.split(/\s+/).filter(Boolean) : []),
    [qNorm]
  );

  const matchesQuery = (haystack: string): boolean => {
    if (qTokens.length === 0) return true;
    const norm = normalizeSearchText(haystack);
    return qTokens.every((tok) => norm.includes(tok));
  };

  const docCategories = useMemo(
    () => Array.from(new Set(catalog.docs.map((d) => d.category))),
    [catalog.docs]
  );

  const filteredQuickStart = useMemo(() => {
    if (qTokens.length === 0) return catalog.quickStart;
    return catalog.quickStart.filter((m) =>
      matchesQuery(
        `${m.title} ${m.description} ${m.deviceHint.desktop} ${m.deviceHint.mobile}`
      )
    );
  }, [catalog.quickStart, qTokens]);

  const filteredGuides = useMemo(() => {
    if (qTokens.length === 0) return catalog.guides;
    return catalog.guides.filter((g) =>
      matchesQuery(
        `${g.title} ${g.summary} ${g.badge} ${g.keywords} ${g.simulationFrames
          .map((f) => `${f.title} ${f.caption}`)
          .join(" ")}`
      )
    );
  }, [catalog.guides, qTokens]);

  const filteredDocs = useMemo(() => {
    return catalog.docs.filter((d) => {
      if (
        qTokens.length === 0 &&
        selectedDocCategory !== "ALL" &&
        d.category !== selectedDocCategory
      ) {
        return false;
      }
      if (qTokens.length === 0) return true;
      return matchesQuery(
        `${d.category} ${d.title} ${d.summary} ${d.keywords} ${d.steps.join(" ")} ${(
          d.tips || []
        ).join(" ")}`
      );
    });
  }, [catalog.docs, selectedDocCategory, qTokens]);

  const filteredFaqs = useMemo(() => {
    if (qTokens.length === 0) return catalog.faqs;
    return catalog.faqs.filter((f) =>
      matchesQuery(`${f.category} ${f.question} ${f.answer} ${f.shortcut || ""}`)
    );
  }, [catalog.faqs, qTokens]);

  if (!open) return null;

  const effectiveDeviceFormat: DeviceFormat =
    helpState.devicePreviewOverride === "auto"
      ? detectedDeviceFormat
      : helpState.devicePreviewOverride;

  const detectedLabel =
    detectedDeviceFormat === "mobile"
      ? strings.deviceMobile
      : detectedDeviceFormat === "tablet"
        ? strings.deviceTablet
        : strings.deviceDesktop;

  const activeDeviceLabel =
    effectiveDeviceFormat === "mobile"
      ? strings.deviceMobile
      : effectiveDeviceFormat === "tablet"
        ? strings.deviceTablet
        : strings.deviceDesktop;

  const isMilestoneAutoDone = (id: QuickStartMilestone["id"]): boolean => {
    if (helpState.manualQuickStartIds.includes(id)) return true;
    switch (id) {
      case "first_question":
        return quickStartMetrics.questionCount > 0;
      case "first_block":
        return quickStartMetrics.blockCount > 0;
      case "first_flashcard_or_note":
        return quickStartMetrics.flashcardOrNoteCount > 0;
      case "checkin_tags":
        return (quickStartMetrics.checkinCount ?? 0) > 0;
      case "backup_or_sync":
        return quickStartMetrics.hasBackupOrGoogle;
      default:
        return false;
    }
  };

  const completedCount = catalog.quickStart.filter((m) =>
    isMilestoneAutoDone(m.id)
  ).length;

  const activeGuide =
    filteredGuides.find((g) => g.id === selectedGuideId) ||
    filteredGuides[0] ||
    catalog.guides[0];

  const totalSearchMatches =
    filteredDocs.length + filteredGuides.length + filteredFaqs.length;

  const toggleDocExpanded = (id: string) => {
    setExpandedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const renderDocCard = (doc: HelpDocArticle, forceOpen = false) => {
    const isExpanded = forceOpen || expandedDocIds.includes(doc.id);
    return (
      <article
        key={doc.id}
        className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => toggleDocExpanded(doc.id)}
          className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-slate-50/70 transition cursor-pointer dark:hover:bg-slate-800/40"
        >
          <div className="min-w-0 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">
              {doc.category}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {doc.title}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {doc.summary}
            </p>
          </div>
          <span className="mt-1 shrink-0 text-slate-400">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        {isExpanded && (
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {strings.stepsHeading}
              </div>
              <ol className="space-y-1.5 pl-4 list-decimal text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {doc.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            {doc.tips && doc.tips.length > 0 && (
              <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 space-y-1 dark:border-amber-900/60 dark:bg-amber-950/20">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>{strings.proTipsHeading}</span>
                </div>
                <ul className="space-y-1 pl-4 list-disc text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  {doc.tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToScreen(doc.targetView, doc.targetSubTab);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
              >
                <span>{strings.goToScreen}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              {doc.guideId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGuideId(doc.guideId!);
                    setTab("guides");
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{strings.tipOpenGuide}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.drawerTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="border-b border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                <HelpCircle className="h-5 w-5 text-sky-700 dark:text-sky-400 shrink-0" />
                <span className="truncate">{strings.drawerTitle}</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {strings.drawerSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Universal Search across Docs, Guides, Quick Start & FAQs */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={strings.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-20 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {search.trim() && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <span className="font-mono text-[10px] tabular-nums text-sky-700 dark:text-sky-400">
                  {totalSearchMatches} {strings.searchMatchesLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Experience Level Selector + Device Format Selector + Restore Tips */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {strings.experienceLabel}:
                </span>
                <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                  {(
                    [
                      ["beginner", strings.expBeginner],
                      ["intermediate", strings.expIntermediate],
                      ["advanced", strings.expAdvanced],
                    ] as const
                  ).map(([lvl, label]) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSetExperienceLevel(lvl)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        helpState.experienceLevel === lvl
                          ? "bg-white text-sky-800 shadow-xs dark:bg-slate-950 dark:text-sky-300"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onRestoreTips();
                  setRestoredToast(true);
                  setTimeout(() => setRestoredToast(false), 2200);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{strings.restoreTipsBtn}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {strings.deviceFormatLabel}:
                </span>
                <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                  {(
                    [
                      ["auto", strings.deviceAuto, null],
                      ["mobile", strings.deviceMobile, Smartphone],
                      ["tablet", strings.deviceTablet, Tablet],
                      ["desktop", strings.deviceDesktop, Monitor],
                    ] as const
                  ).map(([fmt, label, Icon]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => onSetDeviceOverride(fmt)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        helpState.devicePreviewOverride === fmt
                          ? "bg-white text-sky-800 shadow-xs dark:bg-slate-950 dark:text-sky-300"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {Icon ? <Icon className="h-3 w-3" /> : null}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                {strings.detectedDeviceHint}: {detectedLabel}
              </span>
            </div>
          </div>

          {restoredToast && (
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              {strings.tipsRestoredToast}
            </p>
          )}

          {/* 4 Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setTab("quickstart")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                tab === "quickstart"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Compass className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span>
                {strings.tabQuickStart} ({completedCount}/
                {catalog.quickStart.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("guides")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                tab === "guides"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span>
                {strings.tabGuides}
                {qTokens.length > 0 ? ` (${filteredGuides.length})` : ""}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("docs")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                tab === "docs"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span>
                {strings.tabDocs} (
                {qTokens.length > 0 ? filteredDocs.length : catalog.docs.length}
                )
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("faq")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                tab === "faq"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Keyboard className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span>
                {strings.tabShortcuts}
                {qTokens.length > 0 ? ` (${filteredFaqs.length})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-5">
          {tab === "quickstart" && (
            <div className="space-y-4">
              {qTokens.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <span>
                      {completedCount === catalog.quickStart.length
                        ? strings.quickStartComplete
                        : `${strings.quickStartProgress}: ${completedCount}/${catalog.quickStart.length}`}
                    </span>
                    <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400">
                      {Math.round(
                        (completedCount / catalog.quickStart.length) * 100
                      )}
                      %
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-sky-700 transition-all duration-300 dark:bg-sky-500"
                      style={{
                        width: `${
                          (completedCount / catalog.quickStart.length) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* When searching while on Quick Start, also surface matched Full Docs right away */}
              {qTokens.length > 0 && filteredDocs.length > 0 && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900/60 dark:bg-sky-950/20 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-sky-900 dark:text-sky-200">
                    {strings.tabDocs}: {filteredDocs.length}{" "}
                    {strings.searchMatchesLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab("docs")}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                  >
                    <FileText className="h-3 w-3" />
                    <span>{strings.tabDocs}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}

              {filteredQuickStart.length === 0 ? (
                <p className="rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                  {strings.noSearchMatches}
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredQuickStart.map((m) => {
                    const done = isMilestoneAutoDone(m.id);
                    const linkedGuide = catalog.guides.find(
                      (g) => g.id === m.guideId
                    );
                    const thumbSrc =
                      linkedGuide?.screenshots[effectiveDeviceFormat];
                    const thumbKey = `${m.id}_${effectiveDeviceFormat}`;
                    const showThumb =
                      Boolean(thumbSrc) && !failedThumbKeys[thumbKey];

                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          done
                            ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                            : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleQuickStartStep(m.id)}
                            aria-label={strings.markDone}
                            className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 cursor-pointer"
                          >
                            {done ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1 space-y-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {m.title}
                            </h3>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {m.description}
                            </p>

                            {/* Real App Screenshot Preview */}
                            {showThumb && thumbSrc && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedGuideId(m.guideId);
                                  setTab("guides");
                                }}
                                className="group block w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-left transition hover:border-sky-500 cursor-pointer dark:border-slate-700 dark:bg-slate-950"
                              >
                                <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                                  <span>{strings.realCaptureBadge}</span>
                                  <span className="font-mono">
                                    {activeDeviceLabel}
                                  </span>
                                </div>
                                <div
                                  className={`overflow-hidden bg-slate-950/5 dark:bg-slate-950 ${
                                    effectiveDeviceFormat === "mobile"
                                      ? "flex justify-center py-2"
                                      : ""
                                  }`}
                                >
                                  <img
                                    src={thumbSrc}
                                    alt={m.title}
                                    loading="lazy"
                                    onError={() =>
                                      setFailedThumbKeys((prev) => ({
                                        ...prev,
                                        [thumbKey]: true,
                                      }))
                                    }
                                    className={
                                      effectiveDeviceFormat === "mobile"
                                        ? "max-h-52 w-auto rounded border border-slate-200 object-contain dark:border-slate-700"
                                        : "max-h-44 w-full object-cover object-top transition duration-200 group-hover:scale-[1.01]"
                                    }
                                  />
                                </div>
                              </button>
                            )}

                            {m.deviceHint?.[effectiveDeviceFormat] && (
                              <p className="rounded-lg border border-sky-200/70 bg-sky-50/70 px-2.5 py-1.5 text-[11px] font-medium text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
                                {m.deviceHint[effectiveDeviceFormat]}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onNavigateToScreen(m.targetView);
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                              >
                                <span>{strings.goToScreen}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedGuideId(m.guideId);
                                  setTab("guides");
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                <span>{strings.tipOpenGuide}</span>
                              </button>
                              {m.id === "checkin_tags" && onOpenCheckin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenCheckin();
                                  }}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                >
                                  <Clock className="h-3.5 w-3.5" />
                                  <span>Check-In</span>
                                </button>
                              )}
                              {m.id === "checkin_tags" && onOpenTagManager && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenTagManager();
                                  }}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                                >
                                  <Tag className="h-3.5 w-3.5" />
                                  <span>Tags</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "guides" && (
            <div className="space-y-4">
              {filteredGuides.length === 0 ? (
                <p className="rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                  {strings.noSearchMatches}
                </p>
              ) : (
                <>
                  {/* Track Cards */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {filteredGuides.map((g) => {
                      const active = activeGuide.id === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGuideId(g.id)}
                          className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                            active
                              ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-500/40 dark:border-sky-500 dark:bg-sky-950/30"
                              : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                          }`}
                        >
                          <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                            {g.badge}
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2">
                            {g.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Track Detail + Interactive Simulation / Annotated Capture */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                          {activeGuide.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {activeGuide.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateToScreen(
                            activeGuide.targetView,
                            activeGuide.targetSubTab
                          );
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer shrink-0 dark:bg-sky-600"
                      >
                        <span>{strings.goToScreen}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <HelpVisualStage
                      guide={activeGuide}
                      helpStrings={strings}
                      deviceFormat={effectiveDeviceFormat}
                      detectedDeviceFormat={detectedDeviceFormat}
                      deviceOverride={helpState.devicePreviewOverride}
                      onChangeDeviceOverride={onSetDeviceOverride}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "docs" && (
            <div className="space-y-4">
              {qTokens.length === 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDocCategory("ALL")}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      selectedDocCategory === "ALL"
                        ? "border-sky-600 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {strings.allCategoriesLabel} ({catalog.docs.length})
                  </button>
                  {docCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedDocCategory(cat)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        selectedDocCategory === cat
                          ? "border-sky-600 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {filteredDocs.length === 0 ? (
                <p className="rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                  {strings.noSearchMatches}
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredDocs.map((doc) =>
                    renderDocCard(doc, qTokens.length > 0)
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "faq" && (
            <div className="space-y-3">
              {filteredFaqs.length === 0 ? (
                <p className="rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                  {strings.noSearchMatches}
                </p>
              ) : (
                filteredFaqs.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                        {item.category}
                      </span>
                      {item.shortcut && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                          {item.shortcut}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.question}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.answer}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
