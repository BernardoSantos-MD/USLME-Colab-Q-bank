import React, { useEffect, useState } from "react";
import {
  Download,
  Loader2,
  Printer,
  Scissors,
  X,
} from "lucide-react";
import type { Flashcard } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  buildFlashcardsPrintableHtml,
  formatClozeTextForPrint,
  generateFlashcardsPdf,
  loadFlashcardPdfConfig,
  resolveFlashcardGridDimensions,
  saveFlashcardPdfConfig,
  type FlashcardGridPreset,
  type FlashcardPdfConfig,
  type FlashcardPrintLayout,
} from "../utils/flashcardPdfExport";
import { resolveDisplayImage } from "../utils/imageCompression";

interface FlashcardPrintModalProps {
  open: boolean;
  cards: Flashcard[];
  dueCards: Flashcard[];
  deckTitle: string;
  strings: UIStrings;
  onClose: () => void;
}

export const FlashcardPrintModal: React.FC<FlashcardPrintModalProps> = ({
  open,
  cards,
  dueCards,
  deckTitle,
  strings,
  onClose,
}) => {
  const [config, setConfig] = useState<FlashcardPdfConfig>(() =>
    loadFlashcardPdfConfig()
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewFace, setPreviewFace] = useState<"front" | "back">("front");

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateConfig = (patch: Partial<FlashcardPdfConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveFlashcardPdfConfig(next);
      return next;
    });
  };

  const targetCards = config.scope === "due" ? dueCards : cards;
  const { cols, rows } = resolveFlashcardGridDimensions(config);
  const perPage = cols * rows;
  const previewSlice = targetCards.slice(0, perPage);

  // If Duplex + viewing Back preview, mirror columns horizontally per row to visualize double-sided alignment
  const displaySlots: Array<{ card: Flashcard | null; num: number }> = [];
  if (config.layoutMode === "duplex" && previewFace === "back") {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const mirroredCol = cols - 1 - c;
        const idx = r * cols + mirroredCol;
        displaySlots.push({
          card: previewSlice[idx] ?? null,
          num: idx + 1,
        });
      }
    }
  } else {
    for (let i = 0; i < Math.min(perPage, Math.max(previewSlice.length, 1)); i++) {
      displaySlots.push({
        card: previewSlice[i] ?? null,
        num: i + 1,
      });
    }
  }

  const handleDownloadPdf = async () => {
    if (targetCards.length === 0) return;
    setGenerating(true);
    setError(null);
    try {
      const blob = await generateFlashcardsPdf({
        cards: targetCards,
        deckTitle,
        config,
        strings,
      });
      const safeName =
        deckTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, "_")
          .replace(/^_+|_+$/g, "") || "flashcards";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}_cards_${config.layoutMode}_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate flashcard PDF."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintViaIframe = () => {
    if (targetCards.length === 0) return;
    const html = buildFlashcardsPrintableHtml({
      cards: targetCards,
      deckTitle,
      config,
      strings,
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
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 250);
  };

  const fp = strings.flashcardPrint;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={fp.modalTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-slate-900 truncate dark:text-slate-100">
              <Scissors className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
              <span className="truncate">{fp.modalTitle}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate dark:text-slate-400">
              {deckTitle} ·{" "}
              <span className="font-mono tabular-nums">
                {targetCards.length}
              </span>{" "}
              cards
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.pdfExport.close}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Controls */}
          <div className="w-full lg:w-[370px] shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-950/60 max-h-[44vh] lg:max-h-none">
            {/* Scope */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {fp.scopeLabel}
              </h3>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => updateConfig({ scope: "filtered" })}
                  className={`min-h-[36px] rounded-md px-2 text-xs font-medium cursor-pointer whitespace-nowrap truncate ${
                    config.scope === "filtered"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {fp.scopeAllFiltered} ({cards.length})
                </button>
                <button
                  type="button"
                  onClick={() => updateConfig({ scope: "due" })}
                  className={`min-h-[36px] rounded-md px-2 text-xs font-medium cursor-pointer whitespace-nowrap truncate ${
                    config.scope === "due"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {fp.scopeDueOnly} ({dueCards.length})
                </button>
              </div>
            </div>

            {/* Print Mode */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {fp.layoutModeLabel}
              </h3>
              <div className="space-y-1.5">
                {(
                  [
                    ["duplex", fp.modeDuplex, fp.modeDuplexDesc],
                    ["foldable", fp.modeFoldable, fp.modeFoldableDesc],
                    ["sheet", fp.modeSheet, fp.modeSheetDesc],
                  ] as Array<[FlashcardPrintLayout, string, string]>
                ).map(([id, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateConfig({ layoutMode: id })}
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      config.layoutMode === id
                        ? "border-sky-600 bg-sky-50/70 dark:border-sky-500 dark:bg-sky-950/30"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {title}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Grid & Paper */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {fp.gridLabel}
                  </span>
                  <select
                    value={config.grid}
                    onChange={(e) =>
                      updateConfig({
                        grid: e.target.value as FlashcardGridPreset,
                      })
                    }
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="2x4">{fp.grid2x4}</option>
                    <option value="2x3">{fp.grid2x3}</option>
                    <option value="1x3">{fp.grid1x3}</option>
                    <option value="3x4">{fp.grid3x4 || "3 × 4 (12 cards)"}</option>
                    <option value="3x5">{fp.grid3x5 || "3 × 5 (15 cards)"}</option>
                    <option value="4x5">{fp.grid4x5 || "4 × 5 (20 cards)"}</option>
                    <option value="custom">{fp.gridCustom || "Custom density..."}</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {fp.paperSizeLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                    {(["a4", "letter"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateConfig({ paperSize: sz })}
                        className={`min-h-[30px] rounded-md text-xs font-medium uppercase cursor-pointer ${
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

              {config.grid === "custom" && (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {fp.customColsLabel || "Columns (1–5)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={config.customCols}
                      onChange={(e) =>
                        updateConfig({
                          customCols: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                        })
                      }
                      disabled={config.layoutMode === "foldable"}
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {fp.customRowsLabel || "Rows (1–8)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={config.customRows}
                      onChange={(e) =>
                        updateConfig({
                          customRows: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-2 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {cols} × {rows} = {perPage} cards / page
                  </div>
                </div>
              )}
            </div>

            {/* Checkboxes */}
            <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {fp.optionsLabel}
              </h3>
              {(
                [
                  ["includeImages", fp.includeImages],
                  ["includeCitations", fp.includeCitations],
                  ["revealClozeOnFront", fp.revealCloze],
                  ["includeCutMarks", fp.includeCutMarks],
                  ["includeHeader", fp.includeHeader],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={config[key]}
                    onChange={(e) => updateConfig({ [key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex min-h-0 flex-1 flex-col bg-slate-100/80 dark:bg-slate-950">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {fp.previewTitle}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {fp.previewHint}
                </div>
              </div>

              {config.layoutMode === "duplex" && (
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewFace("front")}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      previewFace === "front"
                        ? "bg-white text-sky-800 shadow-xs dark:bg-slate-950 dark:text-sky-300"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {fp.frontLabel} (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFace("back")}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      previewFace === "back"
                        ? "bg-white text-sky-800 shadow-xs dark:bg-slate-950 dark:text-sky-300"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {fp.backLabel} (2)
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {targetCards.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  {strings.flashcards.allCaughtUpTitle}
                </div>
              ) : (
                <div className="mx-auto max-w-[720px] rounded-lg border border-slate-300 bg-white p-4 shadow-md text-slate-900 dark:border-slate-700">
                  {config.includeHeader && (
                    <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5 text-[11px] font-semibold text-sky-900">
                      <span className="truncate">
                        USLME-Colab-Q-bank · {deckTitle}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0">
                        {config.layoutMode === "foldable"
                          ? fp.foldLineHint
                          : config.layoutMode === "duplex" &&
                            previewFace === "back"
                          ? `${fp.backLabel} (Duplex)`
                          : fp.frontLabel}
                      </span>
                    </div>
                  )}

                  {config.layoutMode === "foldable" ? (
                    <div className="space-y-0">
                      {previewSlice.map((card, idx) => {
                        const resolvedImgSrc = config.includeImages
                          ? resolveDisplayImage(card.imageWebp, card.imageUrl)
                          : null;
                        const fText =
                          card.cardType === "cloze"
                            ? formatClozeTextForPrint(
                                card.front,
                                config.revealClozeOnFront
                              )
                            : card.front;
                        const bText =
                          card.back ||
                          formatClozeTextForPrint(card.front, true);
                        return (
                          <div
                            key={card.id}
                            className={`grid grid-cols-2 ${
                              config.includeCutMarks
                                ? "border border-dashed border-slate-400"
                                : "border border-slate-200"
                            }`}
                          >
                            <div className="p-2.5 border-r border-dashed border-slate-500 min-h-[112px] flex flex-col justify-between">
                              <div>
                                <div className="flex justify-between text-[10px] font-bold text-sky-800 border-b border-slate-100 pb-1 mb-1">
                                  <span>
                                    #{String(idx + 1).padStart(2, "0")}{" "}
                                    {fp.frontLabel}
                                  </span>
                                  <span className="font-normal text-slate-400">
                                    {card.deckName}
                                  </span>
                                </div>
                                <p className="text-[11px] leading-snug text-slate-800 line-clamp-4">
                                  {fText}
                                </p>
                              </div>
                              {resolvedImgSrc && (
                                <img
                                  src={resolvedImgSrc}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="mt-1.5 max-h-14 w-auto object-contain rounded"
                                />
                              )}
                            </div>
                            <div className="p-2.5 min-h-[112px] flex flex-col justify-between">
                              <div>
                                <div className="flex justify-between text-[10px] font-bold text-sky-800 border-b border-slate-100 pb-1 mb-1">
                                  <span>
                                    #{String(idx + 1).padStart(2, "0")}{" "}
                                    {fp.backLabel}
                                  </span>
                                  <span className="font-normal text-slate-400">
                                    {card.deckName}
                                  </span>
                                </div>
                                <p className="text-[11px] leading-snug text-slate-800 line-clamp-5">
                                  {bText}
                                </p>
                              </div>
                              {config.includeCitations && card.imageCitation && (
                                <p className="text-[9px] italic text-slate-500 truncate">
                                  {strings.media.sourcePrefix}:{" "}
                                  {card.imageCitation}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      style={{
                        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      }}
                      className="grid"
                    >
                      {displaySlots.map(({ card, num }, slotIdx) => {
                        if (!card) {
                          return (
                            <div
                              key={`empty_${slotIdx}`}
                              className={`min-h-[118px] ${
                                config.includeCutMarks
                                  ? "border border-dashed border-slate-300"
                                  : "border border-slate-100"
                              }`}
                            />
                          );
                        }
                        const isBack =
                          config.layoutMode === "duplex" &&
                          previewFace === "back";
                        const resolvedImgSrc =
                          config.includeImages && !isBack
                            ? resolveDisplayImage(
                                card.imageWebp,
                                card.imageUrl
                              )
                            : null;

                        const body = isBack
                          ? card.back ||
                            formatClozeTextForPrint(card.front, true)
                          : config.layoutMode === "sheet"
                          ? `${formatClozeTextForPrint(card.front, true)} → ${
                              card.back
                            }`
                          : card.cardType === "cloze"
                          ? formatClozeTextForPrint(
                              card.front,
                              config.revealClozeOnFront
                            )
                          : card.front;

                        return (
                          <div
                            key={`${card.id}_${slotIdx}`}
                            className={`min-h-[118px] p-2.5 flex flex-col justify-between ${
                              config.includeCutMarks
                                ? "border border-dashed border-slate-400"
                                : "border border-slate-200"
                            }`}
                          >
                            <div>
                              <div className="flex justify-between text-[10px] font-bold text-sky-800 border-b border-slate-100 pb-1 mb-1">
                                <span className="font-mono tabular-nums">
                                  #{String(num).padStart(2, "0")}{" "}
                                  {isBack
                                    ? fp.backLabel
                                    : config.layoutMode === "sheet"
                                    ? card.cardType.toUpperCase()
                                    : fp.frontLabel}
                                </span>
                                <span className="font-normal text-slate-400 truncate max-w-[110px]">
                                  {card.deckName}
                                </span>
                              </div>
                              <p className="text-[11px] leading-snug text-slate-800 line-clamp-4">
                                {body}
                              </p>
                            </div>
                            {resolvedImgSrc && (
                              <img
                                src={resolvedImgSrc}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="mt-1.5 max-h-14 w-auto object-contain rounded self-center"
                              />
                            )}
                            {(isBack || config.layoutMode === "sheet") &&
                              config.includeCitations &&
                              card.imageCitation && (
                                <p className="mt-1 text-[9px] italic text-slate-500 truncate">
                                  {strings.media.sourcePrefix}:{" "}
                                  {card.imageCitation}
                                </p>
                              )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-red-600 dark:text-red-400">
            {error ? error : ""}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={targetCards.length === 0}
              onClick={handlePrintViaIframe}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{fp.printBtn}</span>
            </button>
            <button
              type="button"
              disabled={generating || targetCards.length === 0}
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:bg-sky-600"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{generating ? fp.generating : fp.downloadPdf}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
