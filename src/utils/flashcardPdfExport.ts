import { jsPDF } from "jspdf";
import type { Flashcard } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  loadEmblemPng,
  prepareClinicalImageJpeg,
  sanitizePdfText,
} from "./blockPdfExport";

export type FlashcardGridPreset =
  | "2x4"
  | "2x3"
  | "1x3"
  | "3x4"
  | "3x5"
  | "4x5"
  | "custom";
export type FlashcardPrintLayout = "duplex" | "foldable" | "sheet";

export interface FlashcardPdfConfig {
  scope: "filtered" | "due";
  paperSize: "a4" | "letter";
  grid: FlashcardGridPreset;
  customCols: number;
  customRows: number;
  layoutMode: FlashcardPrintLayout;
  includeImages: boolean;
  includeCitations: boolean;
  revealClozeOnFront: boolean;
  includeCutMarks: boolean;
  includeHeader: boolean;
}

const STORAGE_KEY = "usmle_colab_flashcard_pdf_preset_v1";

export const DEFAULT_FLASHCARD_PDF_CONFIG: FlashcardPdfConfig = {
  scope: "filtered",
  paperSize: "a4",
  grid: "2x4",
  customCols: 3,
  customRows: 4,
  layoutMode: "duplex",
  includeImages: true,
  includeCitations: true,
  revealClozeOnFront: false,
  includeCutMarks: true,
  includeHeader: true,
};

export function loadFlashcardPdfConfig(): FlashcardPdfConfig {
  if (typeof window === "undefined") return DEFAULT_FLASHCARD_PDF_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_FLASHCARD_PDF_CONFIG;
    return {
      ...DEFAULT_FLASHCARD_PDF_CONFIG,
      ...(JSON.parse(raw) as Partial<FlashcardPdfConfig>),
    };
  } catch {
    return DEFAULT_FLASHCARD_PDF_CONFIG;
  }
}

export function saveFlashcardPdfConfig(cfg: FlashcardPdfConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatClozeTextForPrint(
  text: string,
  reveal: boolean
): string {
  return (text || "").replace(/\{\{c\d+::([^}]+)\}\}/g, (_m, inner: string) => {
    const answer = inner.split("::")[0];
    return reveal ? `[${answer}]` : "[...]";
  });
}

export function resolveFlashcardGridDimensions(
  config: Pick<FlashcardPdfConfig, "grid" | "customCols" | "customRows" | "layoutMode">
): { cols: number; rows: number } {
  const clampCols = Math.max(1, Math.min(5, Math.round(config.customCols || 3)));
  const clampRows = Math.max(1, Math.min(8, Math.round(config.customRows || 4)));
  let cols = 2;
  let rows = 4;
  if (config.grid === "2x4") {
    cols = 2;
    rows = 4;
  } else if (config.grid === "2x3") {
    cols = 2;
    rows = 3;
  } else if (config.grid === "1x3") {
    cols = 1;
    rows = 3;
  } else if (config.grid === "3x4") {
    cols = 3;
    rows = 4;
  } else if (config.grid === "3x5") {
    cols = 3;
    rows = 5;
  } else if (config.grid === "4x5") {
    cols = 4;
    rows = 5;
  } else if (config.grid === "custom") {
    cols = clampCols;
    rows = clampRows;
  }

  if (config.layoutMode === "foldable") {
    return { cols: 1, rows };
  }
  return { cols, rows };
}

function drawCropTicks(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const tick = 2.2;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);
  // Top-left
  doc.line(x, y, x + tick, y);
  doc.line(x, y, x, y + tick);
  // Top-right
  doc.line(x + w - tick, y, x + w, y);
  doc.line(x + w, y, x + w, y + tick);
  // Bottom-left
  doc.line(x, y + h, x + tick, y + h);
  doc.line(x, y + h - tick, x, y + h);
  // Bottom-right
  doc.line(x + w - tick, y + h, x + w, y + h);
  doc.line(x + w, y + h - tick, x + w, y + h);
}

function drawDashedRect(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.25);
  doc.setLineDashPattern([1.6, 1.4], 0);
  doc.rect(x, y, w, h);
  doc.setLineDashPattern([], 0);
}

function drawDashedVerticalLine(
  doc: jsPDF,
  x: number,
  y1: number,
  y2: number
) {
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([1.2, 1.8], 0);
  doc.line(x, y1, x, y2);
  doc.setLineDashPattern([], 0);
}

function fitWrappedText(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  maxHeight: number,
  initialPt: number,
  minPt = 6.5
): { lines: string[]; fontSize: number; lineHeight: number } {
  const safe = sanitizePdfText(text);
  for (let pt = initialPt; pt >= minPt; pt -= 0.75) {
    doc.setFontSize(pt);
    const lh = pt * 0.43;
    const lines = doc.splitTextToSize(safe, maxWidth) as string[];
    if (lines.length * lh <= maxHeight) {
      return { lines, fontSize: pt, lineHeight: lh };
    }
  }
  doc.setFontSize(minPt);
  const lh = minPt * 0.43;
  const maxLines = Math.max(1, Math.floor(maxHeight / lh));
  const rawLines = doc.splitTextToSize(safe, maxWidth) as string[];
  const clipped = rawLines.slice(0, maxLines);
  if (rawLines.length > maxLines && clipped.length > 0) {
    const last = clipped[clipped.length - 1];
    clipped[clipped.length - 1] =
      last.length > 3 ? `${last.slice(0, last.length - 3)}...` : "...";
  }
  return { lines: clipped, fontSize: minPt, lineHeight: lh };
}

function drawCardFace(params: {
  doc: jsPDF;
  x: number;
  y: number;
  w: number;
  h: number;
  cardNumber: number;
  faceLabel: string;
  deckLabel: string;
  bodyText: string;
  citation?: string;
  image?: { dataUrl: string; width: number; height: number } | null;
}) {
  const {
    doc,
    x,
    y,
    w,
    h,
    cardNumber,
    faceLabel,
    deckLabel,
    bodyText,
    citation,
    image,
  } = params;

  const isDense = w < 68 || h < 52;
  const padX = isDense ? 2.4 : 3.5;
  const padY = isDense ? 2.2 : 3.2;
  const innerW = Math.max(10, w - padX * 2);
  let curY = y + padY;

  // Quiet top header line inside card
  doc.setFont("helvetica", "bold");
  doc.setFontSize(isDense ? 6 : 7);
  doc.setTextColor(15, 76, 129);
  const numTag = `#${String(cardNumber).padStart(2, "0")} ${sanitizePdfText(
    faceLabel
  )}`;
  doc.text(numTag, x + padX, curY + 2.0);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(isDense ? 5.5 : 6.5);
  doc.setTextColor(100, 116, 139);
  const deckShort = sanitizePdfText(deckLabel).slice(0, isDense ? 14 : 26);
  doc.text(deckShort, x + w - padX, curY + 2.0, { align: "right" });

  curY += isDense ? 3.0 : 3.8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(x + padX, curY, x + w - padX, curY);
  curY += isDense ? 1.8 : 2.6;

  // Reserve bottom space for citation if any
  const citationReserve = citation ? 3.8 : 0;
  const bodyMaxBottom = y + h - padY - citationReserve;
  const availH = Math.max(6, bodyMaxBottom - curY);
  const baseBodyPt = isDense ? 7.6 : 9.4;
  const minBodyPt = isDense ? 5.4 : 6.5;

  if (image && innerW >= 95) {
    // Wide card layout (e.g. 1x3): image on right, text on left
    const imgColW = Math.min(34, innerW * 0.34);
    const textColW = innerW - imgColW - 3;
    const scale = Math.min(imgColW / image.width, availH / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;

    doc.addImage(
      image.dataUrl,
      "JPEG",
      x + w - padX - drawW,
      curY,
      drawW,
      drawH
    );

    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const fitted = fitWrappedText(doc, bodyText, textColW, availH, 9.2, minBodyPt);
    doc.setFontSize(fitted.fontSize);
    doc.text(fitted.lines, x + padX, curY + fitted.fontSize * 0.35, {
      lineHeightFactor: 1.22,
    });
  } else if (image) {
    // Compact grid cell: text on top, image centered below
    const maxImgH = Math.min(availH * 0.42, isDense ? 15 : 24);
    const textBudgetH = Math.max(6, availH - maxImgH - 1.5);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const fitted = fitWrappedText(
      doc,
      bodyText,
      innerW,
      textBudgetH,
      isDense ? 7.4 : 8.8,
      minBodyPt
    );
    doc.setFontSize(fitted.fontSize);
    doc.text(fitted.lines, x + padX, curY + fitted.fontSize * 0.35, {
      lineHeightFactor: 1.18,
    });

    const usedTextH = fitted.lines.length * fitted.lineHeight;
    const remainingH = Math.max(4, bodyMaxBottom - (curY + usedTextH + 1.2));
    const scale = Math.min(innerW / image.width, remainingH / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    const imgX = x + padX + (innerW - drawW) / 2;
    const imgY = curY + usedTextH + 1.2;
    if (drawW > 2 && drawH > 2) {
      doc.addImage(image.dataUrl, "JPEG", imgX, imgY, drawW, drawH);
    }
  } else {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const fitted = fitWrappedText(
      doc,
      bodyText,
      innerW,
      availH,
      baseBodyPt,
      minBodyPt
    );
    doc.setFontSize(fitted.fontSize);
    doc.text(fitted.lines, x + padX, curY + fitted.fontSize * 0.35, {
      lineHeightFactor: 1.2,
    });
  }

  if (citation) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(isDense ? 5.2 : 6);
    doc.setTextColor(100, 116, 139);
    const citLines = doc.splitTextToSize(
      sanitizePdfText(`Source: ${citation}`),
      innerW
    ) as string[];
    doc.text(citLines[0] || "", x + padX, y + h - 2.0);
  }
}

function drawPageHeader(params: {
  doc: jsPDF;
  pageWidth: number;
  marginX: number;
  deckTitle: string;
  pageLabel: string;
  emblemPng: string | null;
}) {
  const { doc, pageWidth, marginX, deckTitle, pageLabel, emblemPng } = params;
  if (emblemPng) {
    doc.addImage(emblemPng, "PNG", marginX, 4.5, 5.5, 5.5);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 76, 129);
  doc.text(
    sanitizePdfText(`USLME-Colab-Q-bank · ${deckTitle}`),
    marginX + (emblemPng ? 7 : 0),
    8.2
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(pageLabel), pageWidth - marginX, 8.2, {
    align: "right",
  });
}

export async function generateFlashcardsPdf(params: {
  cards: Flashcard[];
  deckTitle: string;
  config: FlashcardPdfConfig;
  strings: UIStrings;
}): Promise<Blob> {
  const { cards, deckTitle, config, strings } = params;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: config.paperSize,
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  // Equal left & right margins are critical for exact duplex alignment!
  const marginX = 10;
  const topMargin = 13;
  const bottomMargin = 10;
  const usableW = pageWidth - marginX * 2;
  const usableH = pageHeight - topMargin - bottomMargin;

  const { cols, rows } = resolveFlashcardGridDimensions(config);
  const perPage = cols * rows;
  const cellW = usableW / cols;
  const cellH = usableH / rows;

  const emblemPng = config.includeHeader ? await loadEmblemPng() : null;

  // Preload card images
  const imageMap = new Map<
    number,
    { dataUrl: string; width: number; height: number } | null
  >();
  if (config.includeImages) {
    for (const c of cards) {
      const src = c.imageWebp || c.imageUrl;
      if (src) {
        imageMap.set(c.id, await prepareClinicalImageJpeg(src));
      }
    }
  }

  const frontWord = strings.flashcardPrint.frontLabel;
  const backWord = strings.flashcardPrint.backLabel;
  const foldHint = strings.flashcardPrint.foldLineHint;

  if (config.layoutMode === "duplex") {
    const totalSheets = Math.max(1, Math.ceil(cards.length / perPage));
    for (let s = 0; s < totalSheets; s++) {
      const slice = cards.slice(s * perPage, (s + 1) * perPage);
      // 1) Front page (Odd page)
      if (s > 0) doc.addPage();
      if (config.includeHeader) {
        drawPageHeader({
          doc,
          pageWidth,
          marginX,
          deckTitle,
          pageLabel: `${frontWord} · ${s + 1}/${totalSheets}`,
          emblemPng,
        });
      }

      for (let i = 0; i < slice.length; i++) {
        const card = slice[i];
        const r = Math.floor(i / cols);
        const c = i % cols;
        const x = marginX + c * cellW;
        const y = topMargin + r * cellH;
        const frontText =
          card.cardType === "cloze"
            ? formatClozeTextForPrint(card.front, config.revealClozeOnFront)
            : card.front;

        drawCardFace({
          doc,
          x,
          y,
          w: cellW,
          h: cellH,
          cardNumber: s * perPage + i + 1,
          faceLabel: frontWord,
          deckLabel: card.deckName || deckTitle,
          bodyText: frontText,
          image: imageMap.get(card.id) ?? null,
        });

        if (config.includeCutMarks) {
          drawDashedRect(doc, x, y, cellW, cellH);
          drawCropTicks(doc, x, y, cellW, cellH);
        }
      }

      // 2) Back page (Even page — horizontally mirrored per row for duplex flip on long edge)
      doc.addPage();
      if (config.includeHeader) {
        drawPageHeader({
          doc,
          pageWidth,
          marginX,
          deckTitle,
          pageLabel: `${backWord} (Duplex) · ${s + 1}/${totalSheets}`,
          emblemPng,
        });
      }

      for (let i = 0; i < slice.length; i++) {
        const card = slice[i];
        const r = Math.floor(i / cols);
        const c = i % cols;
        const mirroredCol = cols - 1 - c;
        const x = marginX + mirroredCol * cellW;
        const y = topMargin + r * cellH;
        const backText =
          card.cardType === "cloze" && !card.back.trim()
            ? formatClozeTextForPrint(card.front, true)
            : card.back || formatClozeTextForPrint(card.front, true);

        drawCardFace({
          doc,
          x,
          y,
          w: cellW,
          h: cellH,
          cardNumber: s * perPage + i + 1,
          faceLabel: backWord,
          deckLabel: card.deckName || deckTitle,
          bodyText: backText,
          citation: config.includeCitations ? card.imageCitation : undefined,
        });

        if (config.includeCutMarks) {
          drawDashedRect(doc, x, y, cellW, cellH);
          drawCropTicks(doc, x, y, cellW, cellH);
        }
      }
    }
  } else if (config.layoutMode === "foldable") {
    const totalPages = Math.max(1, Math.ceil(cards.length / rows));
    const halfW = cellW / 2;

    for (let p = 0; p < totalPages; p++) {
      if (p > 0) doc.addPage();
      if (config.includeHeader) {
        drawPageHeader({
          doc,
          pageWidth,
          marginX,
          deckTitle,
          pageLabel: `${foldHint} · ${p + 1}/${totalPages}`,
          emblemPng,
        });
      }

      const slice = cards.slice(p * rows, (p + 1) * rows);
      for (let r = 0; r < slice.length; r++) {
        const card = slice[r];
        const x = marginX;
        const y = topMargin + r * cellH;
        const cardNum = p * rows + r + 1;

        const frontText =
          card.cardType === "cloze"
            ? formatClozeTextForPrint(card.front, config.revealClozeOnFront)
            : card.front;
        const backText =
          card.cardType === "cloze" && !card.back.trim()
            ? formatClozeTextForPrint(card.front, true)
            : card.back || formatClozeTextForPrint(card.front, true);

        drawCardFace({
          doc,
          x,
          y,
          w: halfW,
          h: cellH,
          cardNumber: cardNum,
          faceLabel: frontWord,
          deckLabel: card.deckName || deckTitle,
          bodyText: frontText,
          image: imageMap.get(card.id) ?? null,
        });

        drawCardFace({
          doc,
          x: x + halfW,
          y,
          w: halfW,
          h: cellH,
          cardNumber: cardNum,
          faceLabel: backWord,
          deckLabel: card.deckName || deckTitle,
          bodyText: backText,
          citation: config.includeCitations ? card.imageCitation : undefined,
        });

        if (config.includeCutMarks) {
          drawDashedRect(doc, x, y, cellW, cellH);
          drawDashedVerticalLine(doc, x + halfW, y, y + cellH);
          drawCropTicks(doc, x, y, cellW, cellH);
        }
      }
    }
  } else {
    // Reference study sheet mode: Front + Answer together in each cell
    const totalPages = Math.max(1, Math.ceil(cards.length / perPage));
    for (let p = 0; p < totalPages; p++) {
      if (p > 0) doc.addPage();
      if (config.includeHeader) {
        drawPageHeader({
          doc,
          pageWidth,
          marginX,
          deckTitle,
          pageLabel: `${p + 1}/${totalPages}`,
          emblemPng,
        });
      }
      const slice = cards.slice(p * perPage, (p + 1) * perPage);
      for (let i = 0; i < slice.length; i++) {
        const card = slice[i];
        const r = Math.floor(i / cols);
        const c = i % cols;
        const x = marginX + c * cellW;
        const y = topMargin + r * cellH;
        const combined = `${
          card.cardType === "cloze"
            ? formatClozeTextForPrint(card.front, true)
            : card.front
        }\n\n-> ${card.back || ""}`;

        drawCardFace({
          doc,
          x,
          y,
          w: cellW,
          h: cellH,
          cardNumber: p * perPage + i + 1,
          faceLabel: card.cardType.toUpperCase(),
          deckLabel: card.deckName || deckTitle,
          bodyText: combined,
          citation: config.includeCitations ? card.imageCitation : undefined,
          image: imageMap.get(card.id) ?? null,
        });

        if (config.includeCutMarks) {
          drawDashedRect(doc, x, y, cellW, cellH);
        }
      }
    }
  }

  return doc.output("blob");
}

function escapeHtml(raw: string): string {
  return (raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildFlashcardsPrintableHtml(params: {
  cards: Flashcard[];
  deckTitle: string;
  config: FlashcardPdfConfig;
  strings: UIStrings;
}): string {
  const { cards, deckTitle, config, strings } = params;
  const { cols, rows } = resolveFlashcardGridDimensions(config);
  const perPage = cols * rows;
  const pageSpec = config.paperSize === "a4" ? "A4 portrait" : "letter portrait";
  const isDense = cols >= 3 || rows >= 5;

  const renderCardHtml = (
    card: Flashcard,
    num: number,
    face: "front" | "back" | "sheet"
  ) => {
    const imgSrc =
      config.includeImages && face !== "back"
        ? card.imageWebp || card.imageUrl
        : "";
    const text =
      face === "front"
        ? card.cardType === "cloze"
          ? formatClozeTextForPrint(card.front, config.revealClozeOnFront)
          : card.front
        : face === "back"
        ? card.back || formatClozeTextForPrint(card.front, true)
        : `${formatClozeTextForPrint(card.front, true)}\n\n→ ${card.back}`;
    const faceLabel =
      face === "front"
        ? strings.flashcardPrint.frontLabel
        : face === "back"
        ? strings.flashcardPrint.backLabel
        : card.cardType.toUpperCase();

    return `<div class="cell ${config.includeCutMarks ? "cut" : ""}">
      <div class="cell-head"><span>#${String(num).padStart(2, "0")} ${escapeHtml(
      faceLabel
    )}</span><span>${escapeHtml(card.deckName || deckTitle)}</span></div>
      <div class="cell-body">${escapeHtml(text).replace(/\r?\n/g, "<br/>")}</div>
      ${
        imgSrc
          ? `<div class="cell-img"><img src="${escapeHtml(imgSrc)}" alt="Figure"/></div>`
          : ""
      }
      ${
        face !== "front" && config.includeCitations && card.imageCitation
          ? `<div class="cell-cit">Source: ${escapeHtml(card.imageCitation)}</div>`
          : ""
      }
    </div>`;
  };

  let pagesHtml = "";
  if (config.layoutMode === "duplex") {
    const totalSheets = Math.max(1, Math.ceil(cards.length / perPage));
    for (let s = 0; s < totalSheets; s++) {
      const slice = cards.slice(s * perPage, (s + 1) * perPage);
      const fronts = slice
        .map((c, idx) => renderCardHtml(c, s * perPage + idx + 1, "front"))
        .join("");
      // Mirror rows horizontally for backs
      const mirrored: string[] = [];
      for (let r = 0; r < rows; r++) {
        const rowCards: string[] = [];
        for (let col = 0; col < cols; col++) {
          const mirroredCol = cols - 1 - col;
          const idx = r * cols + mirroredCol;
          if (idx < slice.length) {
            rowCards.push(
              renderCardHtml(slice[idx], s * perPage + idx + 1, "back")
            );
          } else {
            rowCards.push(`<div class="cell empty"></div>`);
          }
        }
        mirrored.push(...rowCards);
      }

      pagesHtml += `<div class="sheet" style="--cols:${cols};--rows:${rows};">
        ${
          config.includeHeader
            ? `<div class="hdr"><strong>USLME-Colab-Q-bank · ${escapeHtml(
                deckTitle
              )}</strong><span>${escapeHtml(
                strings.flashcardPrint.frontLabel
              )} · ${s + 1}/${totalSheets}</span></div>`
            : ""
        }
        <div class="grid">${fronts}</div>
      </div>`;

      pagesHtml += `<div class="sheet" style="--cols:${cols};--rows:${rows};">
        ${
          config.includeHeader
            ? `<div class="hdr"><strong>USLME-Colab-Q-bank · ${escapeHtml(
                deckTitle
              )}</strong><span>${escapeHtml(
                strings.flashcardPrint.backLabel
              )} (Duplex) · ${s + 1}/${totalSheets}</span></div>`
            : ""
        }
        <div class="grid">${mirrored.join("")}</div>
      </div>`;
    }
  } else if (config.layoutMode === "foldable") {
    const totalPages = Math.max(1, Math.ceil(cards.length / rows));
    for (let p = 0; p < totalPages; p++) {
      const slice = cards.slice(p * rows, (p + 1) * rows);
      const rowsHtml = slice
        .map((c, r) => {
          const num = p * rows + r + 1;
          return `<div class="fold-row ${config.includeCutMarks ? "cut" : ""}">
            ${renderCardHtml(c, num, "front")}
            <div class="fold-divider"></div>
            ${renderCardHtml(c, num, "back")}
          </div>`;
        })
        .join("");
      pagesHtml += `<div class="sheet" style="--cols:1;--rows:${rows};">
        ${
          config.includeHeader
            ? `<div class="hdr"><strong>USLME-Colab-Q-bank · ${escapeHtml(
                deckTitle
              )}</strong><span>${escapeHtml(
                strings.flashcardPrint.foldLineHint
              )} · ${p + 1}/${totalPages}</span></div>`
            : ""
        }
        <div class="fold-grid">${rowsHtml}</div>
      </div>`;
    }
  } else {
    const totalPages = Math.max(1, Math.ceil(cards.length / perPage));
    for (let p = 0; p < totalPages; p++) {
      const slice = cards.slice(p * perPage, (p + 1) * perPage);
      pagesHtml += `<div class="sheet" style="--cols:${cols};--rows:${rows};">
        ${
          config.includeHeader
            ? `<div class="hdr"><strong>USLME-Colab-Q-bank · ${escapeHtml(
                deckTitle
              )}</strong><span>${p + 1}/${totalPages}</span></div>`
            : ""
        }
        <div class="grid">${slice
          .map((c, idx) => renderCardHtml(c, p * perPage + idx + 1, "sheet"))
          .join("")}</div>
      </div>`;
    }
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(
    deckTitle
  )}</title>
<style>
  @page { size: ${pageSpec}; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, sans-serif; color: #0f172a; }
  .sheet { page-break-after: always; display: flex; flex-direction: column; height: 270mm; }
  .sheet:last-child { page-break-after: auto; }
  .hdr { display: flex; justify-content: space-between; font-size: 8.5pt; color: #0f4c81; margin-bottom: 3mm; }
  .grid { flex: 1; display: grid; grid-template-columns: repeat(var(--cols), 1fr); grid-template-rows: repeat(var(--rows), 1fr); }
  .fold-grid { flex: 1; display: grid; grid-template-rows: repeat(var(--rows), 1fr); }
  .fold-row { display: grid; grid-template-columns: 1fr 1px 1fr; }
  .fold-divider { border-left: 1px dashed #475569; }
  .cell { padding: ${isDense ? "2mm" : "3mm"}; display: flex; flex-direction: column; overflow: hidden; }
  .cut { border: 0.75pt dashed #94a3b8; }
  .cell-head { display: flex; justify-content: space-between; font-size: ${isDense ? "6pt" : "7pt"}; font-weight: 700; color: #0f4c81; border-bottom: 0.5pt solid #cbd5e1; padding-bottom: 1.2mm; margin-bottom: 1.2mm; }
  .cell-body { font-size: ${isDense ? "7.2pt" : "8.5pt"}; line-height: 1.28; flex: 1; overflow: hidden; }
  .cell-img { margin-top: 1.5mm; text-align: center; }
  .cell-img img { max-width: 100%; max-height: ${isDense ? "14mm" : "22mm"}; object-fit: contain; }
  .cell-cit { margin-top: 1mm; font-size: ${isDense ? "5.5pt" : "6.5pt"}; color: #64748b; font-style: italic; }
</style></head><body>${pagesHtml}</body></html>`;
}
