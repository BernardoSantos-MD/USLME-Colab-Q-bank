import React, { useEffect, useState } from "react";
import {
  Download,
  FileText,
  Lock,
  Printer,
  Star,
  X,
  Loader2,
  Columns2,
  AlignJustify,
} from "lucide-react";
import type {
  Block,
  BlockItem,
  TargetTranslationLanguage,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  buildPrintableHtml,
  generateBlockPdf,
  loadPdfExportConfig,
  resolvePdfItemContent,
  savePdfExportConfig,
  type PdfExportConfig,
} from "../utils/blockPdfExport";

interface BlockPdfExportModalProps {
  open: boolean;
  block: Block | null;
  items: BlockItem[];
  targetLang: TargetTranslationLanguage;
  strings: UIStrings;
  reviewerFallback?: string;
  isTimedLocked?: boolean;
  onClose: () => void;
}

export const BlockPdfExportModal: React.FC<BlockPdfExportModalProps> = ({
  open,
  block,
  items,
  targetLang,
  strings,
  reviewerFallback = "",
  isTimedLocked = false,
  onClose,
}) => {
  const [config, setConfig] = useState<PdfExportConfig>(() =>
    loadPdfExportConfig()
  );
  const [generating, setGenerating] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setExportError(null);
  }, [open, block?.id]);

  const updateConfig = (patch: Partial<PdfExportConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      savePdfExportConfig(next);
      return next;
    });
  };

  if (!open || !block) return null;

  const effectiveConfig: PdfExportConfig = isTimedLocked
    ? {
        ...config,
        answerKeyMode: "none",
        includeHints: false,
        includeOfficialExplanation: false,
        includeOptionExplanations: false,
      }
    : config;

  const answeredItems = items.filter((it) => Boolean(it.selectedOption));
  const correctItems = answeredItems.filter((it) => it.isCorrect === 1);
  const accuracyPct =
    answeredItems.length > 0
      ? Math.round((correctItems.length / answeredItems.length) * 100)
      : null;

  const dateStr = (block.completedAt || block.createdAt).slice(0, 10);
  const modeLabel =
    block.mode === "tutor"
      ? strings.blocks.tutorMode
      : strings.blocks.timedMode;

  const previewItems = items.slice(0, 6);

  const handleDownloadPdf = async () => {
    setGenerating(true);
    setExportError(null);
    try {
      const blob = await generateBlockPdf({
        block,
        items,
        targetLang,
        config: effectiveConfig,
        strings,
        reviewerFallback,
        isTimedLocked,
      });
      const safeName =
        block.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, "_")
          .replace(/^_+|_+$/g, "") || `block_${block.id}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}_${dateStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Failed to generate PDF."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintViaIframe = () => {
    const html = buildPrintableHtml({
      block,
      items,
      targetLang,
      config: effectiveConfig,
      strings,
      reviewerFallback,
      isTimedLocked,
    });
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.className = "fixed right-0 bottom-0 h-0 w-0 border-0 opacity-0";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    };

    setTimeout(triggerPrint, 250);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.pdfExport.modalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate dark:text-slate-100">
              {strings.pdfExport.modalTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate dark:text-slate-400">
              {block.name} · {items.length}{" "}
              {strings.pdfExport.questionsCountLabel} · {modeLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.pdfExport.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Formatting Controls + Live Preview */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Left Formatting Controls */}
          <div className="w-full lg:w-[370px] shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-950/60 max-h-[44vh] lg:max-h-none">
            {isTimedLocked && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{strings.pdfExport.timedModeNotice}</span>
              </div>
            )}

            {/* Layout & Paper */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {strings.pdfExport.layoutSection}
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    {strings.pdfExport.columnsLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => updateConfig({ columns: 1 })}
                      className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 text-xs font-medium cursor-pointer transition-colors ${
                        config.columns === 1
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <AlignJustify className="h-3.5 w-3.5 shrink-0" />
                      <span>1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig({ columns: 2 })}
                      className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 text-xs font-medium cursor-pointer transition-colors ${
                        config.columns === 2
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5 shrink-0" />
                      <span>2</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                    {strings.pdfExport.paperSizeLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                    {(["a4", "letter"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateConfig({ paperSize: sz })}
                        className={`min-h-[34px] rounded-md px-2 text-xs font-medium uppercase cursor-pointer transition-colors ${
                          config.paperSize === sz
                            ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                            : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  {strings.pdfExport.languageLabel}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      ["en", strings.pdfExport.langOriginal],
                      ["target", strings.pdfExport.langTarget],
                      ["bilingual", strings.pdfExport.langBilingual],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateConfig({ languageMode: val })}
                      className={`min-h-[34px] truncate rounded-md px-2 text-xs font-medium cursor-pointer transition-colors ${
                        config.languageMode === val
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Letterhead */}
            <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {strings.pdfExport.letterheadSection}
              </h3>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={config.includeLetterhead}
                  onChange={(e) =>
                    updateConfig({ includeLetterhead: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.pdfExport.includeLetterhead}</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={config.showSummaryStats}
                  onChange={(e) =>
                    updateConfig({ showSummaryStats: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.pdfExport.showSummaryStats}</span>
              </label>

              {config.includeLetterhead && (
                <div>
                  <label
                    htmlFor="pdf-custom-subtitle"
                    className="mb-1 block text-xs text-slate-600 dark:text-slate-400"
                  >
                    {strings.pdfExport.customSubtitleLabel}
                  </label>
                  <input
                    id="pdf-custom-subtitle"
                    type="text"
                    value={config.customSubtitle}
                    onChange={(e) =>
                      updateConfig({ customSubtitle: e.target.value })
                    }
                    placeholder={strings.pdfExport.customSubtitlePlaceholder}
                    className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {/* Answer Key */}
            <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {strings.pdfExport.answerKeySection}
              </h3>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                {(
                  [
                    ["none", strings.pdfExport.answerKeyNone],
                    ["end", strings.pdfExport.answerKeyEnd],
                    ["inline", strings.pdfExport.answerKeyInline],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={isTimedLocked && val !== "none"}
                    onClick={() => updateConfig({ answerKeyMode: val })}
                    className={`min-h-[36px] rounded-md px-1.5 py-1 text-[11px] font-medium leading-tight cursor-pointer transition-colors disabled:opacity-45 ${
                      effectiveConfig.answerKeyMode === val
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={config.includeUserSelections}
                  onChange={(e) =>
                    updateConfig({ includeUserSelections: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.pdfExport.includeUserSelections}</span>
              </label>
            </div>

            {/* Optional Sections */}
            <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {strings.pdfExport.contentSectionsLabel}
              </h3>

              {[
                {
                  key: "includeLabs" as const,
                  label: strings.pdfExport.includeLabs,
                  locked: false,
                },
                {
                  key: "includeClinicalImages" as const,
                  label: strings.pdfExport.includeImages,
                  locked: false,
                },
                {
                  key: "includeHints" as const,
                  label: strings.pdfExport.includeHints,
                  locked: isTimedLocked,
                },
                {
                  key: "includeOfficialExplanation" as const,
                  label: strings.pdfExport.includeOfficialExp,
                  locked: isTimedLocked,
                },
                {
                  key: "includeOptionExplanations" as const,
                  label: strings.pdfExport.includeOptionExp,
                  locked: isTimedLocked,
                },
                {
                  key: "includePersonalNotes" as const,
                  label: strings.pdfExport.includeNotes,
                  locked: false,
                },
                {
                  key: "includeReviewComments" as const,
                  label: strings.pdfExport.includeReviews,
                  locked: false,
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className={`flex items-center gap-2.5 text-xs cursor-pointer ${
                    item.locked
                      ? "opacity-45 text-slate-400"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={item.locked}
                    checked={effectiveConfig[item.key]}
                    onChange={(e) =>
                      updateConfig({ [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-sky-700"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Right Live Preview Sheet */}
          <div className="flex min-h-0 flex-1 flex-col bg-slate-100 p-3 sm:p-6 overflow-y-auto dark:bg-slate-950">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <FileText className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                {strings.pdfExport.livePreviewTitle}
              </span>
              {items.length > previewItems.length && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.pdfExport.previewShowingSubset} {items.length}
                </span>
              )}
            </div>

            {/* Paper Sheet */}
            <div
              className={`mx-auto w-full rounded-sm border border-slate-300 bg-white p-5 sm:p-7 text-slate-900 shadow-md ${
                effectiveConfig.paperSize === "letter"
                  ? "max-w-[780px]"
                  : "max-w-[740px]"
              }`}
            >
              {/* Sheet Letterhead */}
              {effectiveConfig.includeLetterhead ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0F4C81] pb-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src="/icon.svg"
                      alt="USLME-Colab-Q-bank"
                      className="h-10 w-10 rounded-lg shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-[#0F4C81] leading-tight">
                        USLME-Colab-Q-bank
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {strings.pdfExport.letterheadTagline}
                      </div>
                      {effectiveConfig.customSubtitle.trim() && (
                        <div className="mt-0.5 text-[11px] font-semibold text-slate-800">
                          {effectiveConfig.customSubtitle.trim()}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">
                      {block.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {modeLabel} · {items.length}{" "}
                      {strings.pdfExport.questionsCountLabel} · {dateStr}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-baseline justify-between gap-2 border-b border-slate-300 pb-2 mb-3">
                  <div className="text-sm font-bold text-slate-900">
                    {block.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {modeLabel} · {items.length}Q · {dateStr}
                  </div>
                </div>
              )}

              {/* Summary Strip */}
              {effectiveConfig.showSummaryStats && (
                <div className="mb-4 rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 font-mono tabular-nums">
                  {strings.pdfExport.modeLabel}: {modeLabel} |{" "}
                  {strings.pdfExport.questionsCountLabel}: {items.length} |{" "}
                  {strings.pdfExport.dateLabel}: {dateStr}
                  {!isTimedLocked && accuracyPct !== null && (
                    <>
                      {" "}
                      | {strings.pdfExport.scoreLabel}: {correctItems.length}/
                      {answeredItems.length} ({accuracyPct}%)
                    </>
                  )}
                  {reviewerFallback.trim() && (
                    <>
                      {" "}
                      | {strings.pdfExport.reviewerHeaderLabel}:{" "}
                      {reviewerFallback.trim()}
                    </>
                  )}
                </div>
              )}

              {/* Questions 1-col or 2-col preview */}
              <div
                className={
                  effectiveConfig.columns === 2
                    ? "grid grid-cols-1 md:grid-cols-2 gap-5 md:divide-x md:divide-slate-200"
                    : "space-y-4"
                }
              >
                {previewItems.map((it) => {
                  const q = it.question;
                  const resolved = resolvePdfItemContent(
                    it,
                    targetLang,
                    effectiveConfig.languageMode
                  );
                  const showCorrect =
                    effectiveConfig.answerKeyMode === "inline";
                  const showUser =
                    effectiveConfig.includeUserSelections &&
                    Boolean(it.selectedOption);

                  return (
                    <article
                      key={it.id}
                      className={`space-y-2 border-b border-slate-200 pb-3 text-[11.5px] leading-relaxed ${
                        effectiveConfig.columns === 2 ? "md:pl-3 first:md:pl-0" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 rounded bg-slate-100 px-2 py-1 text-[11px] font-semibold">
                        <span className="truncate text-slate-900">
                          <span className="text-[#0F4C81]">{it.position}.</span>{" "}
                          {q.step} · {q.title}
                        </span>
                        {(it.isFlagged || q.isFlagged) && (
                          <span className="shrink-0 text-[10px] text-amber-700">
                            Flagged
                          </span>
                        )}
                      </div>

                      <p className="text-slate-900 whitespace-pre-line">
                        {resolved.stemPrimary}
                      </p>

                      {resolved.stemSecondary && (
                        <p className="italic text-slate-600 text-[11px] whitespace-pre-line">
                          {resolved.stemSecondary}
                        </p>
                      )}

                      {effectiveConfig.includeLabs && q.labsText.trim() && (
                        <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px]">
                          <div className="font-bold text-[#0F4C81]">
                            {strings.pdfExport.labsBoxTitle}
                          </div>
                          <div className="whitespace-pre-line text-slate-700">
                            {q.labsText}
                          </div>
                        </div>
                      )}

                      {effectiveConfig.includeClinicalImages &&
                        (q.clinicalImageWebp || q.imageUrl) && (
                          <div className="py-1 text-center space-y-1">
                            <img
                              src={q.clinicalImageWebp || q.imageUrl}
                              alt={q.title}
                              referrerPolicy="no-referrer"
                              className="mx-auto max-h-32 rounded border border-slate-200 object-contain"
                            />
                            {q.imageCitation?.trim() && (
                              <div className="text-[10px] italic text-slate-500">
                                {strings.media.sourcePrefix}:{" "}
                                {q.imageCitation.trim()}
                              </div>
                            )}
                          </div>
                        )}

                      <div className="space-y-1 pl-1">
                        {resolved.options.map((opt) => {
                          const isCorr = opt.letter === q.correctOption;
                          const isUser = opt.letter === it.selectedOption;
                          let cls = "text-slate-800";
                          if (showCorrect && isCorr) {
                            cls = "font-semibold text-emerald-700";
                          } else if (
                            showUser &&
                            isUser &&
                            showCorrect &&
                            !isCorr
                          ) {
                            cls = "font-semibold text-red-700";
                          } else if (showUser && isUser) {
                            cls = "font-semibold text-sky-700";
                          }
                          return (
                            <div key={opt.letter} className={cls}>
                              <span className="font-mono font-semibold">
                                ({opt.letter})
                              </span>{" "}
                              {opt.textPrimary}
                              {showCorrect && isCorr && (
                                <span className="ml-1 text-[10px] uppercase">
                                  [{strings.pdfExport.correctChoiceLabel}]
                                </span>
                              )}
                              {showUser && isUser && (
                                <span className="ml-1 text-[10px] uppercase">
                                  [{strings.pdfExport.yourChoiceLabel}]
                                </span>
                              )}
                              {opt.textSecondary && (
                                <div className="pl-5 italic text-slate-500 text-[10.5px]">
                                  {opt.textSecondary}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {effectiveConfig.answerKeyMode === "inline" && (
                        <div className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10.5px] font-semibold text-emerald-800">
                          {strings.pdfExport.correctChoiceLabel}:{" "}
                          {q.correctOption}
                          {showUser && (
                            <>
                              {" "}
                              · {strings.pdfExport.yourChoiceLabel}:{" "}
                              {it.selectedOption} (
                              {it.isCorrect === 1 ? "OK" : "X"})
                            </>
                          )}
                        </div>
                      )}

                      {effectiveConfig.includeHints && q.hint.trim() && (
                        <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[10.5px]">
                          <div className="font-bold text-amber-800">
                            {strings.pdfExport.hintBoxTitle}
                          </div>
                          <div className="text-slate-700">{q.hint}</div>
                        </div>
                      )}

                      {effectiveConfig.includeOfficialExplanation &&
                        q.explanation.trim() && (
                          <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px]">
                            <div className="font-bold text-[#0F4C81]">
                              {strings.pdfExport.officialExpTitle}
                            </div>
                            <div className="whitespace-pre-line text-slate-700">
                              {q.explanation}
                            </div>
                          </div>
                        )}

                      {effectiveConfig.includeOptionExplanations &&
                        q.options.some((o) => o.explanation?.trim()) && (
                          <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px] space-y-0.5">
                            <div className="font-bold text-slate-700">
                              {strings.pdfExport.optionExpTitle}
                            </div>
                            {q.options
                              .filter((o) => o.explanation?.trim())
                              .map((o) => (
                                <div key={o.letter} className="text-slate-700">
                                  <strong>{o.letter}:</strong> {o.explanation}
                                </div>
                              ))}
                          </div>
                        )}

                      {effectiveConfig.includePersonalNotes &&
                        q.notes.trim() && (
                          <div className="rounded border border-blue-200 bg-blue-50 p-2 text-[10.5px]">
                            <div className="font-bold text-sky-800">
                              {strings.pdfExport.notesBoxTitle}
                            </div>
                            <div className="whitespace-pre-line text-slate-700">
                              {q.notes}
                            </div>
                          </div>
                        )}

                      {effectiveConfig.includeReviewComments &&
                        (q.rating > 0 ||
                          q.reviewComment.trim() ||
                          q.difficultyFeedback) && (
                          <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px]">
                            <div className="flex items-center justify-between gap-2 font-bold text-slate-700">
                              <span>{strings.pdfExport.reviewBoxTitle}</span>
                              {q.rating > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-amber-600">
                                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                  {q.rating}/5
                                </span>
                              )}
                            </div>
                            {q.reviewComment.trim() && (
                              <div className="text-slate-700">
                                {q.reviewComment}
                              </div>
                            )}
                          </div>
                        )}
                    </article>
                  );
                })}
              </div>

              {/* End Answer Key Grid Preview */}
              {effectiveConfig.answerKeyMode === "end" && (
                <div className="mt-5 border-t-2 border-[#0F4C81] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#0F4C81]">
                      {strings.pdfExport.answerKeyTitle}
                    </h4>
                    {effectiveConfig.includeUserSelections &&
                      accuracyPct !== null && (
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {correctItems.length}/{answeredItems.length} (
                          {accuracyPct}%)
                        </span>
                      )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5">
                    {items.map((it) => {
                      const picked =
                        effectiveConfig.includeUserSelections &&
                        it.selectedOption;
                      const cls = picked
                        ? it.isCorrect === 1
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-red-200 bg-red-50 text-red-800"
                        : "border-slate-200 bg-slate-50 text-slate-800";
                      return (
                        <div
                          key={it.id}
                          className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold ${cls}`}
                        >
                          {it.position}. {it.question.correctOption}
                          {picked && (
                            <span className="ml-1 font-normal">
                              ({it.selectedOption}{" "}
                              {it.isCorrect === 1 ? "OK" : "X"})
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sheet Footer */}
              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-2 text-[10px] text-slate-500">
                <span>
                  USLME-Colab-Q-bank · {strings.pdfExport.generatedLocally}
                </span>
                <span className="font-mono">Page 1</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-red-600 dark:text-red-400">
            {exportError}
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {strings.pdfExport.close}
            </button>
            <button
              type="button"
              onClick={handlePrintViaIframe}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{strings.pdfExport.printSheet}</span>
            </button>
            <button
              type="button"
              disabled={generating || items.length === 0}
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-sky-700 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>
                {generating
                  ? strings.pdfExport.generatingPdf
                  : strings.pdfExport.downloadPdf}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
