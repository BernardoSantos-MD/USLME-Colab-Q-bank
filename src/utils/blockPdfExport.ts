import { jsPDF } from "jspdf";
import type {
  Block,
  BlockItem,
  TargetTranslationLanguage,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { getCachedTranslation } from "./translationCache";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "./timezone";

export interface PdfExportConfig {
  columns: 1 | 2;
  paperSize: "a4" | "letter";
  includeLetterhead: boolean;
  customSubtitle: string;
  showSummaryStats: boolean;
  languageMode: "en" | "target" | "bilingual";
  answerKeyMode: "none" | "end" | "inline";
  includeUserSelections: boolean;
  includeLabs: boolean;
  includeClinicalImages: boolean;
  includeHints: boolean;
  includeOfficialExplanation: boolean;
  includeOptionExplanations: boolean;
  includePersonalNotes: boolean;
  includeReviewComments: boolean;
}

const PRESET_STORAGE_KEY = "usmle_colab_pdf_preset_v1";

export const DEFAULT_PDF_EXPORT_CONFIG: PdfExportConfig = {
  columns: 2,
  paperSize: "a4",
  includeLetterhead: true,
  customSubtitle: "",
  showSummaryStats: true,
  languageMode: "en",
  answerKeyMode: "end",
  includeUserSelections: true,
  includeLabs: true,
  includeClinicalImages: true,
  includeHints: false,
  includeOfficialExplanation: true,
  includeOptionExplanations: false,
  includePersonalNotes: true,
  includeReviewComments: false,
};

export function loadPdfExportConfig(): PdfExportConfig {
  if (typeof window === "undefined") return DEFAULT_PDF_EXPORT_CONFIG;
  try {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return DEFAULT_PDF_EXPORT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PdfExportConfig>;
    return { ...DEFAULT_PDF_EXPORT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_PDF_EXPORT_CONFIG;
  }
}

export function savePdfExportConfig(config: PdfExportConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ResolvedPdfOption {
  letter: string;
  textPrimary: string;
  textSecondary?: string;
  explanation?: string;
}

export interface ResolvedPdfItemContent {
  stemPrimary: string;
  stemSecondary?: string;
  options: ResolvedPdfOption[];
}

export function resolvePdfItemContent(
  item: BlockItem,
  targetLang: TargetTranslationLanguage,
  languageMode: PdfExportConfig["languageMode"]
): ResolvedPdfItemContent {
  const q = item.question;
  const cached = getCachedTranslation(q.id, targetLang);
  const translatedStem = (
    cached?.translation ||
    q.stemTranslated ||
    ""
  ).trim();

  let stemPrimary = q.stemEn.trim();
  let stemSecondary: string | undefined;

  if (languageMode === "target") {
    stemPrimary = translatedStem || q.stemEn.trim();
  } else if (languageMode === "bilingual" && translatedStem) {
    stemSecondary = translatedStem;
  }

  const options: ResolvedPdfOption[] = q.options.map((opt) => {
    const translatedOpt = cached?.options?.[opt.letter]?.trim();
    if (languageMode === "target") {
      return {
        letter: opt.letter,
        textPrimary: translatedOpt || opt.text,
        explanation: opt.explanation,
      };
    }
    if (languageMode === "bilingual" && translatedOpt) {
      return {
        letter: opt.letter,
        textPrimary: opt.text,
        textSecondary: translatedOpt,
        explanation: opt.explanation,
      };
    }
    return {
      letter: opt.letter,
      textPrimary: opt.text,
      explanation: opt.explanation,
    };
  });

  return { stemPrimary, stemSecondary, options };
}

/**
 * jsPDF built-in Helvetica uses WinAnsiEncoding (Latin-1).
 * Normalize Unicode symbols/dashes/arrows/Greek letters so no garbled bytes render.
 */
export function sanitizePdfText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/→|➔|➜|⇒/g, "->")
    .replace(/←|⇐/g, "<-")
    .replace(/↔|⇔/g, "<->")
    .replace(/↑/g, "^")
    .replace(/↓/g, "v")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≠/g, "!=")
    .replace(/≈/g, "~")
    .replace(/±/g, "+/-")
    .replace(/×/g, "x")
    .replace(/÷/g, "/")
    .replace(/[µμ]/g, "u")
    .replace(/α/g, "alpha")
    .replace(/β/g, "beta")
    .replace(/γ/g, "gamma")
    .replace(/δ/g, "delta")
    .replace(/Δ/g, "Delta")
    .replace(/κ/g, "kappa")
    .replace(/λ/g, "lambda")
    .replace(/σ/g, "sigma")
    .replace(/Ω/g, "Ohm")
    .replace(/[•●▪▸►]/g, "-")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/★/g, "*")
    .replace(/☆/g, "-")
    .replace(/⚑/g, "[Flag]")
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "");
}

export async function loadEmblemPng(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = "/icon.svg";
    });
    if (!loaded) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 160, 160);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function prepareClinicalImageJpeg(
  dataUrlOrUrl: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (typeof window === "undefined" || !dataUrlOrUrl) return null;
  try {
    const img = new Image();
    if (!/^data:/i.test(dataUrlOrUrl)) {
      img.crossOrigin = "anonymous";
    }
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = dataUrlOrUrl;
    });
    if (!loaded || !img.naturalWidth || !img.naturalHeight) return null;
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.88),
      width: w,
      height: h,
    };
  } catch {
    return null;
  }
}

function formatDateShort(iso: string | null | undefined): string {
  const tz = getConfiguredTimezone();
  if (!iso) {
    return formatDateTimeInTimezone(new Date(), tz, { dateOnly: true });
  }
  return formatDateTimeInTimezone(iso, tz, { dateOnly: true });
}

function formatDifficultyLabel(
  val: BlockItem["question"]["difficultyFeedback"],
  strings: UIStrings
): string {
  if (val === "too_easy") return strings.simulator.tooEasy;
  if (val === "about_right") return strings.simulator.aboutRight;
  if (val === "too_difficult") return strings.simulator.tooDifficult;
  return "";
}

type RGB = [number, number, number];

const NAVY: RGB = [15, 76, 129]; // #0F4C81
const SKY: RGB = [2, 132, 199]; // #0284C7
const SLATE_900: RGB = [15, 23, 42];
const SLATE_800: RGB = [30, 41, 59];
const SLATE_600: RGB = [71, 85, 105];
const SLATE_500: RGB = [100, 116, 139];
const BORDER_LIGHT: RGB = [203, 213, 225];
const RULE_LIGHT: RGB = [226, 232, 240];
const BG_SOFT: RGB = [248, 250, 252];
const BG_HEADER_CHIP: RGB = [241, 245, 249];
const EMERALD_DARK: RGB = [4, 120, 87];
const EMERALD_BG: RGB = [236, 253, 245];
const EMERALD_BORDER: RGB = [167, 243, 208];
const RED_DARK: RGB = [185, 28, 28];
const RED_BG: RGB = [254, 242, 242];
const AMBER_DARK: RGB = [180, 83, 9];
const AMBER_BG: RGB = [255, 251, 235];
const AMBER_BORDER: RGB = [253, 230, 138];
const BLUE_BG: RGB = [239, 246, 255];
const BLUE_BORDER: RGB = [191, 219, 254];

export async function generateBlockPdf(params: {
  block: Block;
  items: BlockItem[];
  targetLang: TargetTranslationLanguage;
  config: PdfExportConfig;
  strings: UIStrings;
  reviewerFallback?: string;
  isTimedLocked?: boolean;
}): Promise<Blob> {
  const {
    block,
    items,
    targetLang,
    config,
    strings,
    reviewerFallback,
    isTimedLocked = false,
  } = params;

  const effectiveConfig: PdfExportConfig = isTimedLocked
    ? {
        ...config,
        answerKeyMode: "none",
        includeHints: false,
        includeOfficialExplanation: false,
        includeOptionExplanations: false,
      }
    : config;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: effectiveConfig.paperSize,
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 13;
  const topMargin = 13;
  const bottomMargin = 15;
  const contentWidth = pageWidth - marginX * 2;
  const colGap = 7;
  const colWidth =
    effectiveConfig.columns === 2
      ? (contentWidth - colGap) / 2
      : contentWidth;

  const emblemPng = effectiveConfig.includeLetterhead
    ? await loadEmblemPng()
    : null;

  const answeredItems = items.filter((it) => Boolean(it.selectedOption));
  const correctItems = answeredItems.filter((it) => it.isCorrect === 1);
  const accuracyPct =
    answeredItems.length > 0
      ? Math.round((correctItems.length / answeredItems.length) * 100)
      : null;

  const blockDateStr = formatDateShort(block.completedAt || block.createdAt);
  const modeLabel =
    block.mode === "tutor"
      ? strings.blocks.tutorMode
      : strings.blocks.timedMode;

  let cursorY = topMargin;
  let colIndex = 0; // 0 or 1
  let colStartY = topMargin;
  const pageColBounds = new Map<number, { startY: number; endY: number }>();

  const getColX = () =>
    effectiveConfig.columns === 2 && colIndex === 1
      ? marginX + colWidth + colGap
      : marginX;

  const recordPageColBottom = (y: number) => {
    if (effectiveConfig.columns !== 2) return;
    const p = doc.getCurrentPageInfo().pageNumber;
    const existing = pageColBounds.get(p);
    if (!existing) {
      pageColBounds.set(p, { startY: colStartY, endY: y });
    } else {
      existing.endY = Math.max(existing.endY, y);
    }
  };

  const drawRunningHeader = () => {
    const y = 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text("USLME-Colab-Q-bank", marginX, y);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...SLATE_500);
    doc.text(
      sanitizePdfText(`${block.name}  |  ${modeLabel}`),
      pageWidth - marginX,
      y,
      { align: "right" }
    );

    doc.setDrawColor(...RULE_LIGHT);
    doc.setLineWidth(0.25);
    doc.line(marginX, y + 2, pageWidth - marginX, y + 2);
    return y + 6;
  };

  const drawPage1Letterhead = (): number => {
    let y = topMargin;

    if (effectiveConfig.includeLetterhead) {
      const logoSize = 11.5;
      if (emblemPng) {
        doc.addImage(emblemPng, "PNG", marginX, y, logoSize, logoSize);
      } else {
        doc.setFillColor(...NAVY);
        doc.roundedRect(marginX, y, logoSize, logoSize, 2.2, 2.2, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        doc.text("Q", marginX + logoSize / 2, y + 7.2, { align: "center" });
      }

      const brandX = marginX + logoSize + 3.5;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13.5);
      doc.setTextColor(...NAVY);
      doc.text("USLME-Colab-Q-bank", brandX, y + 4.8);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_500);
      doc.text(
        sanitizePdfText(strings.pdfExport.letterheadTagline),
        brandX,
        y + 9
      );

      if (effectiveConfig.customSubtitle.trim()) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...SLATE_800);
        doc.text(
          sanitizePdfText(effectiveConfig.customSubtitle.trim()),
          brandX,
          y + 13
        );
      }

      // Right block title & subtitle
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...SLATE_900);
      const blockTitleLines = doc.splitTextToSize(
        sanitizePdfText(block.name),
        contentWidth * 0.44
      ) as string[];
      doc.text(blockTitleLines.slice(0, 2), pageWidth - marginX, y + 4.5, {
        align: "right",
      });

      const metaLine = sanitizePdfText(
        `${modeLabel}  |  ${items.length} ${strings.pdfExport.questionsCountLabel}  |  ${blockDateStr}`
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_500);
      doc.text(
        metaLine,
        pageWidth - marginX,
        y + (blockTitleLines.length > 1 ? 12.5 : 9),
        { align: "right" }
      );

      y += effectiveConfig.customSubtitle.trim() ? 15.5 : 13.5;

      // Navy + sky dual rule
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.7);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 2.2;
    } else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...SLATE_900);
      doc.text(sanitizePdfText(block.name), marginX, y + 4);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_500);
      doc.text(
        sanitizePdfText(`${modeLabel} · ${items.length}Q · ${blockDateStr}`),
        pageWidth - marginX,
        y + 4,
        { align: "right" }
      );
      y += 7;
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.3);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 2.5;
    }

    if (effectiveConfig.showSummaryStats) {
      const parts: string[] = [
        `${strings.pdfExport.modeLabel}: ${modeLabel}`,
        `${strings.pdfExport.questionsCountLabel}: ${items.length}`,
        `${strings.pdfExport.dateLabel}: ${blockDateStr}`,
      ];
      if (!isTimedLocked && answeredItems.length > 0 && accuracyPct !== null) {
        parts.push(
          `${strings.pdfExport.scoreLabel}: ${correctItems.length}/${answeredItems.length} (${accuracyPct}%)`
        );
      }
      if (reviewerFallback?.trim()) {
        parts.push(
          `${strings.pdfExport.reviewerHeaderLabel}: ${reviewerFallback.trim()}`
        );
      }
      const summaryText = sanitizePdfText(parts.join("   |   "));
      doc.setFillColor(...BG_SOFT);
      doc.setDrawColor(...RULE_LIGHT);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, contentWidth, 6.5, 1.2, 1.2, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_600);
      doc.text(summaryText, marginX + 3, y + 4.3);
      y += 9;
    } else {
      y += 2.5;
    }

    return y;
  };

  colStartY = drawPage1Letterhead();
  cursorY = colStartY;

  const pageBottom = pageHeight - bottomMargin;

  const advanceSlot = () => {
    recordPageColBottom(cursorY);
    if (effectiveConfig.columns === 2 && colIndex === 0) {
      colIndex = 1;
      cursorY = colStartY;
    } else {
      doc.addPage();
      colStartY = drawRunningHeader();
      colIndex = 0;
      cursorY = colStartY;
    }
  };

  const ensureSpace = (neededMm: number) => {
    const maxAvail = pageBottom - colStartY;
    const target = Math.min(neededMm, maxAvail);
    if (cursorY + target > pageBottom) {
      advanceSlot();
    }
  };

  const writeWrappedLines = (
    text: string,
    opts: {
      fontSize: number;
      lineHeight: number;
      fontStyle?: "normal" | "bold" | "italic";
      color?: RGB;
      indent?: number;
    }
  ) => {
    const clean = sanitizePdfText(text);
    if (!clean.trim()) return;
    const indent = opts.indent ?? 0;
    doc.setFont("helvetica", opts.fontStyle ?? "normal");
    doc.setFontSize(opts.fontSize);
    doc.setTextColor(...(opts.color ?? SLATE_800));

    const paragraphs = clean.split("\n");
    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx];
      if (!para.trim()) {
        cursorY += opts.lineHeight * 0.55;
        continue;
      }
      const lines = doc.splitTextToSize(para, colWidth - indent) as string[];
      for (const line of lines) {
        ensureSpace(opts.lineHeight);
        doc.setFont("helvetica", opts.fontStyle ?? "normal");
        doc.setFontSize(opts.fontSize);
        doc.setTextColor(...(opts.color ?? SLATE_800));
        doc.text(line, getColX() + indent, cursorY + opts.lineHeight * 0.72);
        cursorY += opts.lineHeight;
      }
    }
    recordPageColBottom(cursorY);
  };

  const drawCalloutBox = (opts: {
    title: string;
    body: string;
    fill: RGB;
    border: RGB;
    titleColor: RGB;
    bodyColor?: RGB;
    fontSize?: number;
    lineHeight?: number;
  }) => {
    const cleanBody = sanitizePdfText(opts.body).trim();
    if (!cleanBody) return;
    const fontSize = opts.fontSize ?? 7.5;
    const lineHeight = opts.lineHeight ?? 3.2;
    const innerPadX = 2.5;
    const innerPadY = 2.2;
    const innerW = colWidth - innerPadX * 2;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    const wrappedLines: string[] = [];
    for (const para of cleanBody.split("\n")) {
      if (!para.trim()) {
        wrappedLines.push("");
      } else {
        wrappedLines.push(
          ...(doc.splitTextToSize(para, innerW) as string[])
        );
      }
    }

    const titleHeight = 3.8;
    const totalBoxHeight =
      innerPadY * 2 + titleHeight + wrappedLines.length * lineHeight;
    const maxSlotHeight = pageBottom - colStartY;

    if (totalBoxHeight <= maxSlotHeight) {
      ensureSpace(totalBoxHeight + 1.5);
      const x = getColX();
      const startY = cursorY;
      doc.setFillColor(...opts.fill);
      doc.setDrawColor(...opts.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, startY, colWidth, totalBoxHeight, 1.2, 1.2, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(fontSize);
      doc.setTextColor(...opts.titleColor);
      doc.text(
        sanitizePdfText(opts.title),
        x + innerPadX,
        startY + innerPadY + 2.6
      );

      let lineY = startY + innerPadY + titleHeight + lineHeight * 0.72;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...(opts.bodyColor ?? SLATE_800));
      for (const line of wrappedLines) {
        if (line) {
          doc.text(line, x + innerPadX, lineY);
        }
        lineY += lineHeight;
      }
      cursorY = startY + totalBoxHeight + 2;
      recordPageColBottom(cursorY);
      return;
    }

    // Long callout splits cleanly across columns/pages by chunks
    let remaining = [...wrappedLines];
    let firstChunk = true;
    while (remaining.length > 0) {
      if (cursorY + 14 > pageBottom) {
        advanceSlot();
      }
      const avail = pageBottom - cursorY;
      const headerH = firstChunk ? titleHeight : 0;
      const fitCount = Math.max(
        1,
        Math.floor((avail - innerPadY * 2 - headerH) / lineHeight)
      );
      const chunk = remaining.slice(0, fitCount);
      remaining = remaining.slice(fitCount);

      const boxH = innerPadY * 2 + headerH + chunk.length * lineHeight;
      const x = getColX();
      const startY = cursorY;
      doc.setFillColor(...opts.fill);
      doc.setDrawColor(...opts.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, startY, colWidth, boxH, 1.2, 1.2, "FD");

      let lineY = startY + innerPadY;
      if (firstChunk) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(fontSize);
        doc.setTextColor(...opts.titleColor);
        doc.text(sanitizePdfText(opts.title), x + innerPadX, lineY + 2.6);
        lineY += titleHeight;
      }
      lineY += lineHeight * 0.72;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...(opts.bodyColor ?? SLATE_800));
      for (const line of chunk) {
        if (line) doc.text(line, x + innerPadX, lineY);
        lineY += lineHeight;
      }
      cursorY = startY + boxH + 1.5;
      recordPageColBottom(cursorY);
      firstChunk = false;
      if (remaining.length > 0) advanceSlot();
    }
  };

  // Render each question in the block
  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const q = item.question;
    const resolved = resolvePdfItemContent(
      item,
      targetLang,
      effectiveConfig.languageMode
    );

    // Ensure room for question header + first lines of stem
    ensureSpace(22);

    const colX = getColX();
    // Question Header Strip
    doc.setFillColor(...BG_HEADER_CHIP);
    doc.roundedRect(colX, cursorY, colWidth, 5.4, 1, 1, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    const qNumLabel = `${item.position}.`;
    doc.text(qNumLabel, colX + 2, cursorY + 3.8);

    const numWidth = doc.getTextWidth(qNumLabel) + 1.8;
    const tagSummary =
      q.tags.length > 0
        ? ` · ${q.tags
            .slice(0, 2)
            .map((t) => t.name)
            .join(", ")}`
        : "";
    const titleStr = sanitizePdfText(
      `${q.step} · ${q.title}${tagSummary}`
    );

    const flagSuffix = item.isFlagged || q.isFlagged ? " [Flagged]" : "";
    if (flagSuffix) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(...AMBER_DARK);
      doc.text(flagSuffix, colX + colWidth - 2, cursorY + 3.8, {
        align: "right",
      });
    }

    const maxTitleW = colWidth - numWidth - (flagSuffix ? 16 : 4);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_900);
    const clippedTitle = doc.splitTextToSize(titleStr, maxTitleW)[0] || "";
    doc.text(clippedTitle, colX + 2 + numWidth, cursorY + 3.8);

    cursorY += 7.2;
    recordPageColBottom(cursorY);

    // Stem (primary)
    writeWrappedLines(resolved.stemPrimary, {
      fontSize: 8.4,
      lineHeight: 3.55,
      color: SLATE_900,
    });

    // Stem (bilingual secondary)
    if (resolved.stemSecondary) {
      cursorY += 0.8;
      writeWrappedLines(resolved.stemSecondary, {
        fontSize: 7.8,
        lineHeight: 3.3,
        fontStyle: "italic",
        color: SLATE_600,
      });
    }

    cursorY += 1.2;

    // Labs Box
    if (effectiveConfig.includeLabs && q.labsText.trim()) {
      drawCalloutBox({
        title: strings.pdfExport.labsBoxTitle,
        body: q.labsText,
        fill: BG_SOFT,
        border: BORDER_LIGHT,
        titleColor: NAVY,
        bodyColor: SLATE_800,
        fontSize: 7.3,
        lineHeight: 3.1,
      });
    }

    // Clinical Image (local compressed WebP or remote URL) + Citation
    const imgSource = q.clinicalImageWebp || q.imageUrl;
    if (effectiveConfig.includeClinicalImages && imgSource) {
      const prepared = await prepareClinicalImageJpeg(imgSource);
      if (prepared) {
        const maxW = Math.min(colWidth - 2, 76);
        const maxH = 44;
        const ratio = Math.min(maxW / prepared.width, maxH / prepared.height);
        const drawW = prepared.width * ratio;
        const drawH = prepared.height * ratio;
        ensureSpace(drawH + 5);
        const imgX = getColX() + (colWidth - drawW) / 2;
        doc.addImage(
          prepared.dataUrl,
          "JPEG",
          imgX,
          cursorY,
          drawW,
          drawH
        );
        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.2);
        doc.rect(imgX, cursorY, drawW, drawH);
        cursorY += drawH + 2.2;
        recordPageColBottom(cursorY);
      } else if (q.imageUrl) {
        writeWrappedLines(
          `[${strings.media.externalUrlBadge}: ${q.imageUrl}]`,
          {
            fontSize: 7.2,
            lineHeight: 3,
            fontStyle: "italic",
            color: SLATE_500,
          }
        );
      }

      if (q.imageCitation?.trim()) {
        writeWrappedLines(
          `${strings.media.sourcePrefix}: ${q.imageCitation.trim()}`,
          {
            fontSize: 7.1,
            lineHeight: 2.9,
            fontStyle: "italic",
            color: SLATE_500,
          }
        );
      }
    }

    // Choices A–E
    const showCorrectReveal = effectiveConfig.answerKeyMode === "inline";
    const showUserPick =
      effectiveConfig.includeUserSelections && Boolean(item.selectedOption);

    for (const opt of resolved.options) {
      const isCorrectOpt = opt.letter === q.correctOption;
      const isUserOpt = opt.letter === item.selectedOption;

      let prefix = `(${opt.letter})`;
      let optColor: RGB = SLATE_800;
      let optStyle: "normal" | "bold" = "normal";

      if (showCorrectReveal && isCorrectOpt) {
        prefix = `[${opt.letter}]`;
        optColor = EMERALD_DARK;
        optStyle = "bold";
      } else if (showUserPick && isUserOpt && showCorrectReveal && !isCorrectOpt) {
        prefix = `(${opt.letter})`;
        optColor = RED_DARK;
        optStyle = "bold";
      } else if (showUserPick && isUserOpt && !showCorrectReveal) {
        prefix = `[x] (${opt.letter})`;
        optColor = SKY;
        optStyle = "bold";
      }

      const suffix =
        showCorrectReveal && isCorrectOpt && showUserPick && isUserOpt
          ? `  [${strings.pdfExport.correctChoiceLabel} · ${strings.pdfExport.yourChoiceLabel}]`
          : showCorrectReveal && isCorrectOpt
          ? `  [${strings.pdfExport.correctChoiceLabel}]`
          : showUserPick && isUserOpt
          ? `  [${strings.pdfExport.yourChoiceLabel}]`
          : "";

      const optText = `${prefix} ${opt.textPrimary}${suffix}`;
      writeWrappedLines(optText, {
        fontSize: 8.1,
        lineHeight: 3.4,
        fontStyle: optStyle,
        color: optColor,
        indent: 1.5,
      });

      if (opt.textSecondary) {
        writeWrappedLines(opt.textSecondary, {
          fontSize: 7.4,
          lineHeight: 3.1,
          fontStyle: "italic",
          color: SLATE_500,
          indent: 5,
        });
      }
      cursorY += 0.4;
    }

    // Inline Answer Key Strip
    if (effectiveConfig.answerKeyMode === "inline") {
      ensureSpace(7);
      const x = getColX();
      const userStatus =
        effectiveConfig.includeUserSelections && item.selectedOption
          ? `   |   ${strings.pdfExport.yourChoiceLabel}: ${item.selectedOption} (${
              item.isCorrect === 1 ? "OK" : "X"
            })`
          : "";
      const keyLine = sanitizePdfText(
        `${strings.pdfExport.correctChoiceLabel}: ${q.correctOption}${userStatus}`
      );
      doc.setFillColor(...EMERALD_BG);
      doc.setDrawColor(...EMERALD_BORDER);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, cursorY, colWidth, 5.2, 1, 1, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...EMERALD_DARK);
      doc.text(keyLine, x + 2.5, cursorY + 3.6);
      cursorY += 6.8;
      recordPageColBottom(cursorY);
    }

    // Hint
    if (effectiveConfig.includeHints && q.hint.trim()) {
      drawCalloutBox({
        title: strings.pdfExport.hintBoxTitle,
        body: q.hint,
        fill: AMBER_BG,
        border: AMBER_BORDER,
        titleColor: AMBER_DARK,
        bodyColor: SLATE_800,
        fontSize: 7.4,
        lineHeight: 3.15,
      });
    }

    // Official Explanation
    if (effectiveConfig.includeOfficialExplanation && q.explanation.trim()) {
      drawCalloutBox({
        title: strings.pdfExport.officialExpTitle,
        body: q.explanation,
        fill: BG_SOFT,
        border: BORDER_LIGHT,
        titleColor: NAVY,
        bodyColor: SLATE_800,
        fontSize: 7.4,
        lineHeight: 3.2,
      });
    }

    // Per-Option Explanations
    if (effectiveConfig.includeOptionExplanations) {
      const optExpLines = q.options
        .filter((o) => o.explanation && o.explanation.trim())
        .map((o) => `${o.letter}: ${o.explanation!.trim()}`);
      if (optExpLines.length > 0) {
        drawCalloutBox({
          title: strings.pdfExport.optionExpTitle,
          body: optExpLines.join("\n"),
          fill: BG_SOFT,
          border: RULE_LIGHT,
          titleColor: SLATE_600,
          bodyColor: SLATE_800,
          fontSize: 7.2,
          lineHeight: 3.05,
        });
      }
    }

    // Personal Study Notes
    if (effectiveConfig.includePersonalNotes && q.notes.trim()) {
      drawCalloutBox({
        title: strings.pdfExport.notesBoxTitle,
        body: q.notes,
        fill: BLUE_BG,
        border: BLUE_BORDER,
        titleColor: SKY,
        bodyColor: SLATE_800,
        fontSize: 7.4,
        lineHeight: 3.15,
      });
    }

    // Review Rating & Comment
    if (
      effectiveConfig.includeReviewComments &&
      (q.rating > 0 || q.reviewComment.trim() || q.difficultyFeedback)
    ) {
      const parts: string[] = [];
      if (q.rating > 0) parts.push(`Rating: ${q.rating}/5`);
      const diff = formatDifficultyLabel(q.difficultyFeedback, strings);
      if (diff) parts.push(diff);
      if (q.lastReviewedBy.trim()) parts.push(`By: ${q.lastReviewedBy.trim()}`);
      const reviewBody = [parts.join("  |  "), q.reviewComment.trim()]
        .filter(Boolean)
        .join("\n");
      drawCalloutBox({
        title: strings.pdfExport.reviewBoxTitle,
        body: reviewBody,
        fill: BG_SOFT,
        border: RULE_LIGHT,
        titleColor: SLATE_600,
        bodyColor: SLATE_800,
        fontSize: 7.2,
        lineHeight: 3.05,
      });
    }

    // Question Divider
    if (idx < items.length - 1) {
      ensureSpace(4);
      const x = getColX();
      doc.setDrawColor(...RULE_LIGHT);
      doc.setLineWidth(0.2);
      doc.line(x, cursorY + 0.5, x + colWidth, cursorY + 0.5);
      cursorY += 3.5;
      recordPageColBottom(cursorY);
    }
  }

  // Draw vertical center column dividers on all 2-column question pages
  if (effectiveConfig.columns === 2) {
    const centerX = marginX + colWidth + colGap / 2;
    const savedPage = doc.getCurrentPageInfo().pageNumber;
    for (const [pageNum, bounds] of pageColBounds.entries()) {
      if (bounds.endY > bounds.startY + 4) {
        doc.setPage(pageNum);
        doc.setDrawColor(...RULE_LIGHT);
        doc.setLineWidth(0.25);
        doc.line(centerX, bounds.startY, centerX, Math.min(bounds.endY, pageBottom));
      }
    }
    doc.setPage(savedPage);
  }

  // End Answer Key Grid
  if (effectiveConfig.answerKeyMode === "end" && items.length > 0) {
    const maxYOnCurrent =
      effectiveConfig.columns === 2
        ? Math.max(
            cursorY,
            pageColBounds.get(doc.getCurrentPageInfo().pageNumber)?.endY ??
              cursorY
          )
        : cursorY;

    let keyY = maxYOnCurrent + 6;
    if (keyY + 34 > pageBottom) {
      doc.addPage();
      keyY = drawRunningHeader();
    }

    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.5);
    doc.line(marginX, keyY, pageWidth - marginX, keyY);
    keyY += 5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text(sanitizePdfText(strings.pdfExport.answerKeyTitle), marginX, keyY);

    if (
      effectiveConfig.includeUserSelections &&
      answeredItems.length > 0 &&
      accuracyPct !== null
    ) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...SLATE_800);
      doc.text(
        sanitizePdfText(
          `${strings.pdfExport.scoreLabel}: ${correctItems.length}/${answeredItems.length} (${accuracyPct}%)`
        ),
        pageWidth - marginX,
        keyY,
        { align: "right" }
      );
    }

    keyY += 4;

    const gridCols = effectiveConfig.includeUserSelections ? 4 : 5;
    const cellW = contentWidth / gridCols;
    const cellH = 7;

    for (let i = 0; i < items.length; i += gridCols) {
      if (keyY + cellH > pageBottom) {
        doc.addPage();
        keyY = drawRunningHeader();
      }
      for (let c = 0; c < gridCols; c++) {
        const it = items[i + c];
        if (!it) continue;
        const cx = marginX + c * cellW;

        let fill: RGB = BG_SOFT;
        let textColor: RGB = SLATE_900;
        if (effectiveConfig.includeUserSelections && it.selectedOption) {
          if (it.isCorrect === 1) {
            fill = EMERALD_BG;
            textColor = EMERALD_DARK;
          } else {
            fill = RED_BG;
            textColor = RED_DARK;
          }
        }

        doc.setFillColor(...fill);
        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.2);
        doc.rect(cx, keyY, cellW, cellH, "FD");

        const cellText =
          effectiveConfig.includeUserSelections && it.selectedOption
            ? `${it.position}. ${it.question.correctOption}  (${it.selectedOption} ${
                it.isCorrect === 1 ? "OK" : "X"
              })`
            : `${it.position}. ${it.question.correctOption}`;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...textColor);
        doc.text(sanitizePdfText(cellText), cx + 2.5, keyY + 4.6);
      }
      keyY += cellH;
    }
  }

  // Footer Pass across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const footerY = pageHeight - 9.5;
    doc.setDrawColor(...RULE_LIGHT);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 3, pageWidth - marginX, footerY - 3);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE_500);
    doc.text(
      sanitizePdfText(
        `USLME-Colab-Q-bank · ${strings.pdfExport.generatedLocally}`
      ),
      marginX,
      footerY
    );
    doc.text(
      `Page ${p} / ${totalPages}`,
      pageWidth - marginX,
      footerY,
      { align: "right" }
    );
  }

  return doc.output("blob");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates clean HTML for hidden-iframe native browser printing (never uses window.open).
 */
export function buildPrintableHtml(params: {
  block: Block;
  items: BlockItem[];
  targetLang: TargetTranslationLanguage;
  config: PdfExportConfig;
  strings: UIStrings;
  reviewerFallback?: string;
  isTimedLocked?: boolean;
}): string {
  const {
    block,
    items,
    targetLang,
    config,
    strings,
    reviewerFallback,
    isTimedLocked = false,
  } = params;

  const effectiveConfig: PdfExportConfig = isTimedLocked
    ? {
        ...config,
        answerKeyMode: "none",
        includeHints: false,
        includeOfficialExplanation: false,
        includeOptionExplanations: false,
      }
    : config;

  const answered = items.filter((i) => Boolean(i.selectedOption));
  const correct = answered.filter((i) => i.isCorrect === 1);
  const pct =
    answered.length > 0 ? Math.round((correct.length / answered.length) * 100) : null;
  const dateStr = formatDateShort(block.completedAt || block.createdAt);
  const modeLabel =
    block.mode === "tutor"
      ? strings.blocks.tutorMode
      : strings.blocks.timedMode;

  const pageSizeCss = effectiveConfig.paperSize === "letter" ? "letter" : "A4";
  const colsCss = effectiveConfig.columns === 2 ? "column-count:2;column-gap:7mm;" : "";

  const itemsHtml = items
    .map((it) => {
      const q = it.question;
      const resolved = resolvePdfItemContent(
        it,
        targetLang,
        effectiveConfig.languageMode
      );
      const showCorrect = effectiveConfig.answerKeyMode === "inline";
      const showUser =
        effectiveConfig.includeUserSelections && Boolean(it.selectedOption);

      const optsHtml = resolved.options
        .map((opt) => {
          const isCorr = opt.letter === q.correctOption;
          const isUser = opt.letter === it.selectedOption;
          let cls = "opt";
          if (showCorrect && isCorr) cls += " opt-correct";
          else if (showUser && isUser && showCorrect && !isCorr) cls += " opt-wrong";
          else if (showUser && isUser) cls += " opt-picked";
          return `<div class="${cls}"><strong>(${escapeHtml(opt.letter)})</strong> ${escapeHtml(
            opt.textPrimary
          )}${
            showCorrect && isCorr
              ? ` <span class="tag-ok">[${escapeHtml(strings.pdfExport.correctChoiceLabel)}]</span>`
              : ""
          }${
            showUser && isUser
              ? ` <span class="tag-you">[${escapeHtml(strings.pdfExport.yourChoiceLabel)}]</span>`
              : ""
          }${
            opt.textSecondary
              ? `<div class="opt-sub">${escapeHtml(opt.textSecondary)}</div>`
              : ""
          }</div>`;
        })
        .join("");

      const optExps = effectiveConfig.includeOptionExplanations
        ? q.options
            .filter((o) => o.explanation && o.explanation.trim())
            .map(
              (o) =>
                `<div><strong>${escapeHtml(o.letter)}:</strong> ${escapeHtml(
                  o.explanation!
                )}</div>`
            )
            .join("")
        : "";

      return `<article class="q-item">
        <div class="q-head">
          <span><strong>${it.position}.</strong> ${escapeHtml(q.step)} · ${escapeHtml(
        q.title
      )}</span>
          ${it.isFlagged || q.isFlagged ? `<span class="flag">Flagged</span>` : ""}
        </div>
        <div class="stem">${escapeHtml(resolved.stemPrimary).replace(/\n/g, "<br/>")}</div>
        ${
          resolved.stemSecondary
            ? `<div class="stem-sub">${escapeHtml(resolved.stemSecondary).replace(
                /\n/g,
                "<br/>"
              )}</div>`
            : ""
        }
        ${
          effectiveConfig.includeLabs && q.labsText.trim()
            ? `<div class="box box-soft"><div class="box-title">${escapeHtml(
                strings.pdfExport.labsBoxTitle
              )}</div><div>${escapeHtml(q.labsText).replace(/\n/g, "<br/>")}</div></div>`
            : ""
        }
        ${
          effectiveConfig.includeClinicalImages &&
          (q.clinicalImageWebp || q.imageUrl)
            ? `<div class="img-wrap"><img src="${escapeHtml(
                q.clinicalImageWebp || q.imageUrl
              )}" referrerpolicy="no-referrer" alt="Clinical figure" />${
                q.imageCitation?.trim()
                  ? `<div style="font-size:7.5pt;color:#64748b;margin-top:3px;font-style:italic;">${escapeHtml(
                      strings.media.sourcePrefix
                    )}: ${escapeHtml(q.imageCitation.trim())}</div>`
                  : ""
              }</div>`
            : ""
        }
        <div class="opts">${optsHtml}</div>
        ${
          effectiveConfig.answerKeyMode === "inline"
            ? `<div class="inline-key">${escapeHtml(
                strings.pdfExport.correctChoiceLabel
              )}: <strong>${escapeHtml(q.correctOption)}</strong>${
                showUser
                  ? ` · ${escapeHtml(strings.pdfExport.yourChoiceLabel)}: ${escapeHtml(
                      it.selectedOption || ""
                    )} (${it.isCorrect === 1 ? "OK" : "X"})`
                  : ""
              }</div>`
            : ""
        }
        ${
          effectiveConfig.includeHints && q.hint.trim()
            ? `<div class="box box-amber"><div class="box-title">${escapeHtml(
                strings.pdfExport.hintBoxTitle
              )}</div><div>${escapeHtml(q.hint).replace(/\n/g, "<br/>")}</div></div>`
            : ""
        }
        ${
          effectiveConfig.includeOfficialExplanation && q.explanation.trim()
            ? `<div class="box box-soft"><div class="box-title">${escapeHtml(
                strings.pdfExport.officialExpTitle
              )}</div><div>${escapeHtml(q.explanation).replace(/\n/g, "<br/>")}</div></div>`
            : ""
        }
        ${
          optExps
            ? `<div class="box box-soft"><div class="box-title">${escapeHtml(
                strings.pdfExport.optionExpTitle
              )}</div>${optExps}</div>`
            : ""
        }
        ${
          effectiveConfig.includePersonalNotes && q.notes.trim()
            ? `<div class="box box-blue"><div class="box-title">${escapeHtml(
                strings.pdfExport.notesBoxTitle
              )}</div><div>${escapeHtml(q.notes).replace(/\n/g, "<br/>")}</div></div>`
            : ""
        }
        ${
          effectiveConfig.includeReviewComments &&
          (q.rating > 0 || q.reviewComment.trim() || q.difficultyFeedback)
            ? `<div class="box box-soft"><div class="box-title">${escapeHtml(
                strings.pdfExport.reviewBoxTitle
              )}</div><div>${
                q.rating > 0 ? `Rating: ${q.rating}/5 ` : ""
              }${escapeHtml(q.lastReviewedBy || "")}</div><div>${escapeHtml(
                q.reviewComment || ""
              )}</div></div>`
            : ""
        }
      </article>`;
    })
    .join("");

  const endKeyHtml =
    effectiveConfig.answerKeyMode === "end"
      ? `<section class="key-section">
          <div class="key-header">
            <h2>${escapeHtml(strings.pdfExport.answerKeyTitle)}</h2>
            ${
              effectiveConfig.includeUserSelections && pct !== null
                ? `<span>${correct.length}/${answered.length} (${pct}%)</span>`
                : ""
            }
          </div>
          <div class="key-grid">
            ${items
              .map((it) => {
                const picked =
                  effectiveConfig.includeUserSelections && it.selectedOption;
                const cls = picked
                  ? it.isCorrect === 1
                    ? "key-cell key-ok"
                    : "key-cell key-bad"
                  : "key-cell";
                return `<div class="${cls}"><strong>${it.position}. ${escapeHtml(
                  it.question.correctOption
                )}</strong>${
                  picked
                    ? ` <span>(${escapeHtml(it.selectedOption || "")} ${
                        it.isCorrect === 1 ? "OK" : "X"
                      })</span>`
                    : ""
                }</div>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(block.name)}</title>
<style>
  @page { size: ${pageSizeCss}; margin: 12mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 9.5pt; line-height: 1.42; }
  .letterhead { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f4c81; padding-bottom: 8px; margin-bottom: 8px; gap: 12px; }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand img { width: 34px; height: 34px; border-radius: 6px; }
  .brand-title { font-size: 13pt; font-weight: 700; color: #0f4c81; }
  .brand-sub { font-size: 8pt; color: #64748b; }
  .doc-meta { text-align: right; }
  .doc-title { font-size: 11pt; font-weight: 700; }
  .doc-sub { font-size: 8pt; color: #475569; }
  .summary-bar { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 5px 8px; font-size: 8pt; color: #475569; margin-bottom: 10px; }
  .questions { ${colsCss} column-rule: 1px solid #e2e8f0; }
  .q-item { break-inside: avoid-column; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 10px; }
  .q-head { background: #f1f5f9; border-radius: 3px; padding: 3px 6px; font-size: 8.5pt; display: flex; justify-content: space-between; margin-bottom: 5px; }
  .flag { color: #b45309; font-weight: 700; }
  .stem { margin-bottom: 6px; }
  .stem-sub { font-style: italic; color: #475569; font-size: 8.8pt; margin-bottom: 6px; }
  .opts { margin: 5px 0; }
  .opt { margin-bottom: 3px; padding-left: 4px; }
  .opt-correct { color: #047857; font-weight: 600; }
  .opt-wrong { color: #b91c1c; font-weight: 600; }
  .opt-picked { color: #0284c7; font-weight: 600; }
  .opt-sub { font-style: italic; color: #64748b; font-size: 8.2pt; padding-left: 14px; }
  .img-wrap { text-align: center; margin: 6px 0; }
  .img-wrap img { max-width: 100%; max-height: 150px; border: 1px solid #cbd5e1; border-radius: 4px; }
  .box { border-radius: 4px; padding: 5px 7px; font-size: 8.3pt; margin-top: 5px; }
  .box-title { font-weight: 700; margin-bottom: 2px; font-size: 8pt; }
  .box-soft { background: #f8fafc; border: 1px solid #cbd5e1; }
  .box-soft .box-title { color: #0f4c81; }
  .box-amber { background: #fffbeb; border: 1px solid #fde68a; }
  .box-amber .box-title { color: #b45309; }
  .box-blue { background: #eff6ff; border: 1px solid #bfdbfe; }
  .box-blue .box-title { color: #0284c7; }
  .inline-key { background: #ecfdf5; border: 1px solid #a7f3d0; color: #047857; border-radius: 3px; padding: 3px 6px; font-size: 8.3pt; margin-top: 4px; }
  .key-section { margin-top: 14px; border-top: 2px solid #0f4c81; padding-top: 8px; break-inside: avoid; }
  .key-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }
  .key-header h2 { margin: 0; font-size: 11pt; color: #0f4c81; }
  .key-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
  .key-cell { border: 1px solid #cbd5e1; background: #f8fafc; padding: 4px 6px; font-size: 8.5pt; border-radius: 3px; }
  .key-ok { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
  .key-bad { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
</style>
</head>
<body>
  ${
    effectiveConfig.includeLetterhead
      ? `<header class="letterhead">
          <div class="brand">
            <img src="/icon.svg" alt="USLME-Colab-Q-bank" />
            <div>
              <div class="brand-title">USLME-Colab-Q-bank</div>
              <div class="brand-sub">${escapeHtml(strings.pdfExport.letterheadTagline)}</div>
              ${
                effectiveConfig.customSubtitle.trim()
                  ? `<div style="font-size:8.5pt;font-weight:600;">${escapeHtml(
                      effectiveConfig.customSubtitle.trim()
                    )}</div>`
                  : ""
              }
            </div>
          </div>
          <div class="doc-meta">
            <div class="doc-title">${escapeHtml(block.name)}</div>
            <div class="doc-sub">${escapeHtml(modeLabel)} · ${items.length} ${escapeHtml(
          strings.pdfExport.questionsCountLabel
        )} · ${escapeHtml(dateStr)}</div>
          </div>
        </header>`
      : `<header style="border-bottom:1px solid #cbd5e1;padding-bottom:6px;margin-bottom:8px;display:flex;justify-content:space-between;">
          <strong>${escapeHtml(block.name)}</strong>
          <span>${escapeHtml(modeLabel)} · ${items.length}Q · ${escapeHtml(dateStr)}</span>
        </header>`
  }
  ${
    effectiveConfig.showSummaryStats
      ? `<div class="summary-bar">${escapeHtml(strings.pdfExport.modeLabel)}: ${escapeHtml(
          modeLabel
        )} | ${escapeHtml(strings.pdfExport.questionsCountLabel)}: ${items.length} | ${escapeHtml(
          strings.pdfExport.dateLabel
        )}: ${escapeHtml(dateStr)}${
          !isTimedLocked && pct !== null
            ? ` | ${escapeHtml(strings.pdfExport.scoreLabel)}: ${correct.length}/${answered.length} (${pct}%)`
            : ""
        }${
          reviewerFallback?.trim()
            ? ` | ${escapeHtml(strings.pdfExport.reviewerHeaderLabel)}: ${escapeHtml(
                reviewerFallback.trim()
              )}`
            : ""
        }</div>`
      : ""
  }
  <section class="questions">${itemsHtml}</section>
  ${endKeyHtml}
</body>
</html>`;
}
