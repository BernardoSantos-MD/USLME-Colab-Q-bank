import JSZip from "jszip";
import { jsPDF } from "jspdf";
import type {
  ContentLink,
  NoteAttachment,
  NoteAttachmentKind,
  NoteAttachmentLayout,
  NoteAudioClip,
  NoteImageAttachment,
  Question,
  StudyNote,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  loadEmblemPng,
  prepareClinicalImageJpeg,
  sanitizePdfText,
} from "./blockPdfExport";
import {
  generateNoteReferenceCode,
  isNoteReferenceCodeToken,
  parseTagsList,
} from "./noteReference";
import { parseVideoEmbedInfo, sanitizeExternalHttpUrl } from "./sessionContinuity";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "./timezone";

export type NotesExportScope = "all" | "standalone" | "question";
export type NotesStepFilter = "ALL" | USMLEStep | "General";
export type NotesSortOrder = "title" | "step" | "recent";

export interface StudyBookletConfig {
  bookTitle: string;
  author: string;
  scope: NotesExportScope;
  stepFilter: NotesStepFilter;
  selectedTags: string[];
  sortBy: NotesSortOrder;
  paperSize: "a4" | "letter";
  includeCover: boolean;
  includeToc: boolean;
  includeImages: boolean;
  includeCitations: boolean;
  includeLinkedContext: boolean;
  attachmentLayout: NoteAttachmentLayout;
  includeAttachmentMeta: boolean;
  includeAudioTranscripts: boolean;
  includeTimestampsAndLocation: boolean;
  timezone?: string;
}

export interface CompiledStudyChapter {
  id: string;
  kind: "standalone" | "question";
  title: string;
  referenceCode?: string;
  step: string;
  tags: string;
  tagList: string[];
  content: string;
  linkedQuestionTitle?: string;
  errorReason?: string;
  images: NoteImageAttachment[];
  attachments?: NoteAttachment[];
  coverImageIndex?: number;
  imageSource?: string | null;
  imageCitation?: string;
  createdAt?: string;
  createdLocation?: string;
  attachmentLayout?: NoteAttachmentLayout;
  audioClips?: NoteAudioClip[];
  updatedAt: string;
}

const STORAGE_KEY = "usmle_colab_notes_booklet_preset_v2";

export const DEFAULT_STUDY_BOOKLET_CONFIG: StudyBookletConfig = {
  bookTitle: "USMLE High-Yield Study Compendium",
  author: "USLME-Colab-Q-bank",
  scope: "all",
  stepFilter: "ALL",
  selectedTags: [],
  sortBy: "step",
  paperSize: "a4",
  includeCover: true,
  includeToc: true,
  includeImages: true,
  includeCitations: true,
  includeLinkedContext: true,
  attachmentLayout: "below",
  includeAttachmentMeta: true,
  includeAudioTranscripts: true,
  includeTimestampsAndLocation: true,
};

export function loadStudyBookletConfig(
  fallbackAuthor?: string
): StudyBookletConfig {
  if (typeof window === "undefined") {
    return {
      ...DEFAULT_STUDY_BOOKLET_CONFIG,
      author: fallbackAuthor?.trim() || DEFAULT_STUDY_BOOKLET_CONFIG.author,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STUDY_BOOKLET_CONFIG,
        author: fallbackAuthor?.trim() || DEFAULT_STUDY_BOOKLET_CONFIG.author,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StudyBookletConfig>;
    return {
      ...DEFAULT_STUDY_BOOKLET_CONFIG,
      author: fallbackAuthor?.trim() || DEFAULT_STUDY_BOOKLET_CONFIG.author,
      ...parsed,
      selectedTags: Array.isArray(parsed.selectedTags) ? parsed.selectedTags : [],
    };
  } catch {
    return DEFAULT_STUDY_BOOKLET_CONFIG;
  }
}

export function saveStudyBookletConfig(cfg: StudyBookletConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function compileStudyChapters(params: {
  studyNotes: StudyNote[];
  questions: Question[];
  config: StudyBookletConfig;
}): CompiledStudyChapter[] {
  const { studyNotes, questions, config } = params;
  const chapters: CompiledStudyChapter[] = [];

  if (config.scope !== "question") {
    for (const n of studyNotes) {
      const imgs: NoteImageAttachment[] =
        n.images && n.images.length > 0
          ? n.images.filter((im) => im && (im.imageWebp || im.imageUrl))
          : n.imageWebp || n.imageUrl
          ? [
              {
                imageWebp: n.imageWebp ?? null,
                imageUrl: n.imageUrl || "",
                imageCitation: n.imageCitation || "",
              },
            ]
          : [];
      const tagList = parseTagsList(n.tagsText);
      chapters.push({
        id: `sn_${n.id}`,
        kind: "standalone",
        title: n.title.trim() || `Study Note #${n.id}`,
        referenceCode: n.referenceCode || "",
        step: n.step,
        tags: n.tagsText,
        tagList,
        content: n.content,
        linkedQuestionTitle: n.questionTitle ?? undefined,
        images: imgs,
        attachments: n.attachments ?? [],
        coverImageIndex: n.coverImageIndex ?? 0,
        imageSource:
          imgs[n.coverImageIndex ?? 0]?.imageWebp ||
          imgs[n.coverImageIndex ?? 0]?.imageUrl ||
          n.imageWebp ||
          n.imageUrl ||
          null,
        imageCitation:
          imgs[n.coverImageIndex ?? 0]?.imageCitation || n.imageCitation,
        createdAt: n.createdAt,
        createdLocation: n.createdLocation || "",
        attachmentLayout: n.attachmentLayout || "below",
        audioClips: n.audioClips ?? [],
        updatedAt: n.updatedAt || n.createdAt,
      });
    }
  }

  if (config.scope !== "standalone") {
    for (const q of questions) {
      if (!q.notes.trim()) continue;
      const imgs: NoteImageAttachment[] =
        q.clinicalImageWebp || q.imageUrl
          ? [
              {
                imageWebp: q.clinicalImageWebp ?? null,
                imageUrl: q.imageUrl || "",
                imageCitation: q.imageCitation || "",
              },
            ]
          : [];
      const tagList = q.tags.map((t) => t.name);
      chapters.push({
        id: `qn_${q.id}`,
        kind: "question",
        title: q.clinicalSummary?.trim() || q.title,
        step: q.step,
        tags: tagList.join(", "),
        tagList,
        content: q.notes,
        linkedQuestionTitle: q.title,
        errorReason: q.errorReason || undefined,
        images: imgs,
        coverImageIndex: 0,
        imageSource: q.clinicalImageWebp || q.imageUrl || null,
        imageCitation: q.imageCitation,
        createdAt: q.createdAt,
        updatedAt: q.createdAt,
      });
    }
  }

  const selectedTagLower = (config.selectedTags ?? []).map((t) =>
    t.trim().toLowerCase()
  );

  const filtered = chapters.filter((c) => {
    if (config.stepFilter !== "ALL" && c.step !== config.stepFilter) {
      return false;
    }
    if (selectedTagLower.length > 0) {
      const cTagsLower = c.tagList.map((t) => t.toLowerCase());
      if (!selectedTagLower.some((sel) => cTagsLower.includes(sel))) {
        return false;
      }
    }
    return true;
  });

  const stepOrder: Record<string, number> = {
    "Step 1": 1,
    "Step 2 CK": 2,
    "Step 3": 3,
    General: 4,
  };

  filtered.sort((a, b) => {
    if (config.sortBy === "title") {
      return a.title.localeCompare(b.title);
    }
    if (config.sortBy === "recent") {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    const diff = (stepOrder[a.step] ?? 9) - (stepOrder[b.step] ?? 9);
    return diff !== 0 ? diff : a.title.localeCompare(b.title);
  });

  return filtered;
}

export type RichMdBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "ul"; items: Array<{ text: string; checked?: boolean }> }
  | { type: "ol"; items: string[] }
  | { type: "quote"; lines: string[] }
  | { type: "code"; lang: string; code: string }
  | { type: "hr" }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "para"; text: string };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const t = line.trim();
  if (!t.includes("|") && !t.includes("-")) return false;
  const cells = splitTableRow(t);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function parseRichMarkdownBlocks(raw: string): RichMdBlock[] {
  const lines = (raw || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: RichMdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: Math.min(4, headingMatch[1].length) as 1 | 2 | 3 | 4,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(splitTableRow(rowLine));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", lines: quoteLines });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        const body = lines[i].trim().replace(/^[-*•]\s+/, "");
        const task = body.match(/^\[(x|X| )\]\s+(.*)$/);
        if (task) {
          items.push({ text: task[2], checked: task[1].toLowerCase() === "x" });
        } else {
          items.push({ text: body });
        }
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const ct = lines[i].trim();
      if (
        !ct ||
        ct.startsWith("```") ||
        /^#{1,4}\s+/.test(ct) ||
        /^[-*•]\s+/.test(ct) ||
        /^\d+\.\s+/.test(ct) ||
        ct.startsWith(">") ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(ct) ||
        (ct.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(ct);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "para", text: paraLines.join(" ") });
    } else {
      i++;
    }
  }
  return blocks;
}

function stripInlineMd(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/\[\[(?:Nota|Note|Q|Card):([^\]]+)\]\]/gi, "$1")
    .replace(/<u>([\s\S]+?)<\/u>/gi, "$1")
    .replace(/\*\*\*(.+?)\*\*\*/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/_([^_\n]+)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

function escapeXml(raw: string): string {
  return (raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function renderInlineMarkdownXhtml(text: string): string {
  const tokenRegex =
    /(`[^`]+`)|(\[\[(?:Nota|Note|Q|Card):([^\]]+)\]\])|(\[([^\]]+)\]\(([^)]+)\))|(<u>([\s\S]+?)<\/u>)|(\*\*\*[^*]+\*\*\*)|(\*\*[^*]+\*\*)|(__[^_]+__)|(~~[^~]+~~)|(\*[^*\n]+\*)|(_[^_\n]+_)/gi;

  let out = "";
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      out += escapeXml(text.slice(lastIdx, match.index));
    }
    const full = match[0];
    if (match[1]) {
      out += `<code>${escapeXml(full.slice(1, -1))}</code>`;
    } else if (match[2]) {
      out += `<strong>[${escapeXml(match[3])}]</strong>`;
    } else if (match[4]) {
      const label = match[5];
      const href = match[6].trim();
      if (isSafeHttpUrl(href)) {
        out += `<a href="${escapeXml(href)}">${renderInlineMarkdownXhtml(
          label
        )}</a>`;
      } else {
        out += escapeXml(label);
      }
    } else if (match[7]) {
      out += `<u>${renderInlineMarkdownXhtml(match[8])}</u>`;
    } else if (match[9]) {
      out += `<strong><em>${renderInlineMarkdownXhtml(
        full.slice(3, -3)
      )}</em></strong>`;
    } else if (match[10] || match[11]) {
      out += `<strong>${renderInlineMarkdownXhtml(full.slice(2, -2))}</strong>`;
    } else if (match[12]) {
      out += `<del>${renderInlineMarkdownXhtml(full.slice(2, -2))}</del>`;
    } else if (match[13] || match[14]) {
      out += `<em>${renderInlineMarkdownXhtml(full.slice(1, -1))}</em>`;
    }
    lastIdx = match.index + full.length;
  }
  if (lastIdx < text.length) {
    out += escapeXml(text.slice(lastIdx));
  }
  return out;
}

function renderMarkdownBlocksAsXhtml(raw: string): string {
  const blocks = parseRichMarkdownBlocks(raw);
  const out: string[] = [];

  for (const b of blocks) {
    if (b.type === "heading") {
      const tag =
        b.level === 1 ? "h2" : b.level === 2 ? "h3" : b.level === 3 ? "h4" : "h5";
      out.push(`<${tag}>${renderInlineMarkdownXhtml(b.text)}</${tag}>`);
    } else if (b.type === "hr") {
      out.push("<hr/>");
    } else if (b.type === "code") {
      out.push(`<pre><code>${escapeXml(b.code)}</code></pre>`);
    } else if (b.type === "quote") {
      out.push(
        `<blockquote>${b.lines
          .map((ln) => `<p>${renderInlineMarkdownXhtml(ln)}</p>`)
          .join("")}</blockquote>`
      );
    } else if (b.type === "ul") {
      out.push(
        `<ul>${b.items
          .map((item) => {
            const prefix =
              item.checked === true
                ? "[x] "
                : item.checked === false
                ? "[ ] "
                : "";
            return `<li>${prefix}${renderInlineMarkdownXhtml(item.text)}</li>`;
          })
          .join("")}</ul>`
      );
    } else if (b.type === "ol") {
      out.push(
        `<ol>${b.items
          .map((item) => `<li>${renderInlineMarkdownXhtml(item)}</li>`)
          .join("")}</ol>`
      );
    } else if (b.type === "table") {
      const thead = `<thead><tr>${b.headers
        .map((h) => `<th>${renderInlineMarkdownXhtml(h)}</th>`)
        .join("")}</tr></thead>`;
      const tbody = `<tbody>${b.rows
        .map(
          (row) =>
            `<tr>${b.headers
              .map((_, idx) => `<td>${renderInlineMarkdownXhtml(row[idx] ?? "")}</td>`)
              .join("")}</tr>`
        )
        .join("")}</tbody>`;
      out.push(`<table>${thead}${tbody}</table>`);
    } else {
      out.push(`<p>${renderInlineMarkdownXhtml(b.text)}</p>`);
    }
  }
  return out.join("\n");
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const m = dataUrl.match(/^data:image\/[^;]+;base64,(.+)$/);
  if (!m) return null;
  const bin = atob(m[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

type PdfInlineRun = {
  text: string;
  bold: boolean;
  italic: boolean;
  mono: boolean;
  underline: boolean;
  href?: string;
};

function tokenizePdfInline(raw: string): PdfInlineRun[] {
  const tokenRegex =
    /(`[^`]+`)|(\[\[(?:Nota|Note|Q|Card):([^\]]+)\]\])|(\[([^\]]+)\]\(([^)]+)\))|(<u>([\s\S]+?)<\/u>)|(\*\*\*[^*]+\*\*\*)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\n]+\*)|(_[^_\n]+_)/gi;
  const runs: PdfInlineRun[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      runs.push({
        text: raw.slice(lastIdx, match.index),
        bold: false,
        italic: false,
        mono: false,
        underline: false,
      });
    }
    const full = match[0];
    if (match[1]) {
      runs.push({ text: full.slice(1, -1), bold: false, italic: false, mono: true, underline: false });
    } else if (match[2]) {
      runs.push({ text: `[${match[3]}]`, bold: true, italic: false, mono: true, underline: false });
    } else if (match[4]) {
      const safeHref = isSafeHttpUrl(match[6]) ? match[6].trim() : undefined;
      runs.push({
        text: match[5],
        bold: false,
        italic: false,
        mono: false,
        underline: Boolean(safeHref),
        href: safeHref,
      });
    } else if (match[7]) {
      runs.push({
        text: stripInlineMd(match[8]),
        bold: false,
        italic: false,
        mono: false,
        underline: true,
      });
    } else if (match[9]) {
      runs.push({ text: full.slice(3, -3), bold: true, italic: true, mono: false, underline: false });
    } else if (match[10] || match[11]) {
      runs.push({ text: full.slice(2, -2), bold: true, italic: false, mono: false, underline: false });
    } else if (match[12] || match[13]) {
      runs.push({ text: full.slice(1, -1), bold: false, italic: true, mono: false, underline: false });
    }
    lastIdx = match.index + full.length;
  }
  if (lastIdx < raw.length) {
    runs.push({ text: raw.slice(lastIdx), bold: false, italic: false, mono: false, underline: false });
  }
  return runs.length > 0
    ? runs
    : [{ text: raw, bold: false, italic: false, mono: false, underline: false }];
}

function renderWrappedInlineRunsPdf(params: {
  doc: jsPDF;
  rawText: string;
  startX: number;
  startY: number;
  maxWidth: number;
  fontSize: number;
  lineHeightMm: number;
  ensureSpace: (neededMm: number) => void;
  getCurY: () => number;
  setCurY: (y: number) => void;
}): void {
  const {
    doc,
    rawText,
    startX,
    maxWidth,
    fontSize,
    lineHeightMm,
    ensureSpace,
    getCurY,
    setCurY,
  } = params;

  const runs = tokenizePdfInline(rawText);
  const words: Array<{
    text: string;
    bold: boolean;
    italic: boolean;
    mono: boolean;
    underline: boolean;
    href?: string;
  }> = [];

  for (const run of runs) {
    const cleaned = sanitizePdfText(run.text);
    const parts = cleaned.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      words.push({
        text: part,
        bold: run.bold,
        italic: run.italic,
        mono: run.mono,
        underline: run.underline,
        href: run.href,
      });
    }
  }

  let lineTokens: typeof words = [];
  let lineWidth = 0;

  const applyTokenFont = (t: (typeof words)[number]) => {
    if (t.mono) {
      doc.setFont("courier", "normal");
    } else if (t.bold && t.italic) {
      doc.setFont("helvetica", "bolditalic");
    } else if (t.bold) {
      doc.setFont("helvetica", "bold");
    } else if (t.italic) {
      doc.setFont("helvetica", "italic");
    } else {
      doc.setFont("helvetica", "normal");
    }
    doc.setFontSize(fontSize);
  };

  const flushLine = () => {
    if (lineTokens.length === 0) return;
    ensureSpace(lineHeightMm + 1);
    let x = startX;
    const y = getCurY();
    for (const tok of lineTokens) {
      applyTokenFont(tok);
      const w = doc.getTextWidth(tok.text);
      if (tok.href) {
        doc.setTextColor(3, 105, 161);
        doc.textWithLink(tok.text, x, y, { url: tok.href });
      } else {
        if (tok.mono) {
          doc.setTextColor(15, 76, 129);
        } else {
          doc.setTextColor(30, 41, 59);
        }
        doc.text(tok.text, x, y);
      }
      if (tok.underline && tok.text.trim()) {
        doc.setDrawColor(tok.href ? 3 : 51, tok.href ? 105 : 65, tok.href ? 161 : 85);
        doc.setLineWidth(0.25);
        doc.line(x, y + 0.75, x + w, y + 0.75);
      }
      x += w;
    }
    setCurY(y + lineHeightMm);
    lineTokens = [];
    lineWidth = 0;
  };

  for (const tok of words) {
    if (lineTokens.length === 0 && /^\s+$/.test(tok.text)) continue;
    applyTokenFont(tok);
    const w = doc.getTextWidth(tok.text);
    if (lineWidth + w > maxWidth && lineTokens.length > 0 && !/^\s+$/.test(tok.text)) {
      flushLine();
    }
    lineTokens.push(tok);
    lineWidth += w;
  }
  flushLine();
}

export async function generateStudyNotesPdf(params: {
  chapters: CompiledStudyChapter[];
  config: StudyBookletConfig;
  strings: UIStrings;
}): Promise<Blob> {
  const { chapters, config, strings } = params;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: config.paperSize,
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const topMargin = 18;
  const bottomMargin = 16;
  const contentW = pageWidth - marginX * 2;
  const activeTz = config.timezone || getConfiguredTimezone();
  const dateStr = formatDateTimeInTimezone(new Date(), activeTz, {
    dateOnly: true,
  });
  const emblemPng = await loadEmblemPng();

  // Preload all multi-images across chapters (preserving title, source, description & comments)
  const chapterImagesMap = new Map<
    string,
    Array<{
      prepared: { dataUrl: string; width: number; height: number } | null;
      source: string;
      citation: string;
      title: string;
      description: string;
      comments: string;
    }>
  >();

  if (config.includeImages) {
    for (const ch of chapters) {
      const preparedList: Array<{
        prepared: { dataUrl: string; width: number; height: number } | null;
        source: string;
        citation: string;
        title: string;
        description: string;
        comments: string;
      }> = [];
      const imgAtts = (ch.attachments ?? []).filter((a) => a.kind === "image");
      if (imgAtts.length > 0) {
        for (const att of imgAtts) {
          const src = att.mediaWebp || att.mediaUrl;
          if (!src) continue;
          const prepared = await prepareClinicalImageJpeg(src);
          preparedList.push({
            prepared,
            source: src,
            citation: att.sourceCitation || "",
            title: att.title || "",
            description: att.description || "",
            comments: att.comments || "",
          });
        }
      } else {
        for (const im of ch.images) {
          const src = im.imageWebp || im.imageUrl;
          if (!src) continue;
          const prepared = await prepareClinicalImageJpeg(src);
          preparedList.push({
            prepared,
            source: src,
            citation: im.imageCitation || "",
            title: im.title || "",
            description: im.description || im.caption || "",
            comments: im.comments || "",
          });
        }
      }
      chapterImagesMap.set(ch.id, preparedList);
    }
  }

  let hasCurrentPage = false;

  // 1) Optional Cover Page
  if (config.includeCover) {
    hasCurrentPage = true;
    doc.setFillColor(15, 76, 129);
    doc.rect(0, 0, pageWidth, 12, "F");

    let cy = 38;
    if (emblemPng) {
      doc.addImage(emblemPng, "PNG", marginX, cy, 18, 18);
      cy += 26;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(2, 132, 199);
    doc.text("USLME-COLAB-Q-BANK · HIGH-YIELD COMPENDIUM", marginX, cy);
    cy += 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(
      sanitizePdfText(config.bookTitle.trim() || "USMLE Study Compendium"),
      contentW
    ) as string[];
    doc.text(titleLines, marginX, cy, { lineHeightFactor: 1.2 });
    cy += titleLines.length * 10.5 + 4;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.line(marginX, cy, marginX + 55, cy);
    cy += 10;

    if (config.author.trim()) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(12);
      doc.setTextColor(71, 85, 105);
      doc.text(sanitizePdfText(config.author.trim()), marginX, cy);
      cy += 8;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(
        `${chapters.length} ${strings.notesBooklet.chaptersLabel} · ${dateStr}`
      ),
      marginX,
      cy
    );

    const countsByStep = new Map<string, number>();
    for (const c of chapters) {
      countsByStep.set(c.step, (countsByStep.get(c.step) ?? 0) + 1);
    }
    const summaryRows = Array.from(countsByStep.entries());
    const boxY = pageHeight - 62;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, boxY, contentW, 28, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 76, 129);
    doc.text(
      sanitizePdfText(strings.notesBooklet.compiledLocallyLabel),
      marginX + 6,
      boxY + 8
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const stepSummaryText = summaryRows
      .map(([st, cnt]) => `${st}: ${cnt}`)
      .join("   |   ");
    doc.text(sanitizePdfText(stepSummaryText), marginX + 6, boxY + 17);
  }

  // 2) Reserve Table of Contents page(s)
  const tocPageNumbers: number[] = [];
  const entriesPerTocPage = 26;
  if (config.includeToc && chapters.length > 0) {
    const tocPageCount = Math.max(
      1,
      Math.ceil(chapters.length / entriesPerTocPage)
    );
    for (let t = 0; t < tocPageCount; t++) {
      if (hasCurrentPage) doc.addPage();
      hasCurrentPage = true;
      tocPageNumbers.push(doc.getNumberOfPages());
    }
  }

  // 3) Render Chapters
  const chapterStartPages: { title: string; step: string; page: number }[] = [];

  for (let idx = 0; idx < chapters.length; idx++) {
    const ch = chapters[idx];
    if (hasCurrentPage) {
      doc.addPage();
    }
    hasCurrentPage = true;
    const startPage = doc.getNumberOfPages();
    chapterStartPages.push({ title: ch.title, step: ch.step, page: startPage });

    let curY = topMargin;
    const ensureSpace = (neededMm: number) => {
      if (curY + neededMm > pageHeight - bottomMargin) {
        doc.addPage();
        curY = topMargin;
      }
    };

    // Chapter kicker (+ optional reference code)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(2, 132, 199);
    const kicker = `${String(idx + 1).padStart(2, "0")}. ${ch.step.toUpperCase()}${
      ch.referenceCode ? `  ·  ${ch.referenceCode}` : ""
    }`;
    doc.text(sanitizePdfText(kicker), marginX, curY);
    curY += 5.5;

    // Chapter Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    const hLines = doc.splitTextToSize(
      sanitizePdfText(ch.title),
      contentW
    ) as string[];
    doc.text(hLines, marginX, curY, { lineHeightFactor: 1.2 });
    curY += hLines.length * 6.8 + 1;

    // Metadata subtitle line
    const metaParts: string[] = [];
    if (ch.tags) metaParts.push(`Tags: ${ch.tags}`);
    if (config.includeTimestampsAndLocation) {
      const stampSource = ch.createdAt || ch.updatedAt;
      if (stampSource) {
        metaParts.push(
          `${strings.notesView.createdAtLabel}: ${formatDateTimeInTimezone(
            stampSource,
            activeTz
          )}`
        );
      }
      if (ch.createdLocation?.trim()) {
        metaParts.push(
          `${strings.notesView.locationLabel}: ${ch.createdLocation.trim()}`
        );
      }
    }
    if (config.includeLinkedContext && ch.linkedQuestionTitle) {
      metaParts.push(`Ref: ${ch.linkedQuestionTitle}`);
    }
    if (config.includeLinkedContext && ch.errorReason) {
      metaParts.push(`Error Journal: ${ch.errorReason}`);
    }
    if (metaParts.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      const mLines = doc.splitTextToSize(
        sanitizePdfText(metaParts.join(" · ")),
        contentW
      ) as string[];
      doc.text(mLines, marginX, curY);
      curY += mLines.length * 4 + 2;
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(marginX, curY, pageWidth - marginX, curY);
    curY += 6;

    const effectiveLayout = ch.attachmentLayout || config.attachmentLayout || "below";
    const imgEntries = chapterImagesMap.get(ch.id) ?? [];
    const useSideColumn =
      (effectiveLayout === "list_right" || effectiveLayout === "list_left") &&
      imgEntries.length > 0 &&
      config.includeImages;
    const textColX =
      useSideColumn && effectiveLayout === "list_left"
        ? marginX + Math.round(contentW * 0.37)
        : marginX;
    const textColW = useSideColumn ? Math.round(contentW * 0.6) : contentW;
    const sideMediaX =
      effectiveLayout === "list_left"
        ? marginX
        : marginX + Math.round(contentW * 0.63);
    const sideMediaW = Math.round(contentW * 0.36);
    const sideStartY = curY;

    // Rich Markdown Prose Blocks (narrowed to textColW when list_right / list_left side media layout is active)
    const mdBlocks = parseRichMarkdownBlocks(ch.content);
    for (const b of mdBlocks) {
      if (b.type === "heading") {
        const pt =
          b.level === 1 ? 13 : b.level === 2 ? 11.2 : b.level === 3 ? 10.2 : 9.6;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(pt);
        doc.setTextColor(15, 76, 129);
        const lines = doc.splitTextToSize(
          sanitizePdfText(stripInlineMd(b.text)),
          textColW
        ) as string[];
        ensureSpace(lines.length * (pt * 0.45) + 4);
        curY += 2;
        doc.text(lines, textColX, curY);
        curY += lines.length * (pt * 0.45) + 1.5;
      } else if (b.type === "hr") {
        ensureSpace(5);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(textColX, curY + 1, textColX + textColW, curY + 1);
        curY += 4.5;
      } else if (b.type === "code") {
        doc.setFont("courier", "normal");
        doc.setFontSize(8.2);
        const codeLines: string[] = [];
        for (const rawLine of b.code.split("\n")) {
          const wrapped = doc.splitTextToSize(
            sanitizePdfText(rawLine || " "),
            textColW - 8
          ) as string[];
          codeLines.push(...wrapped);
        }
        const boxH = codeLines.length * 3.8 + 5;
        ensureSpace(Math.min(boxH, 40));
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(textColX, curY - 1, textColW, boxH, 1.5, 1.5, "FD");
        doc.setTextColor(15, 23, 42);
        let ly = curY + 3;
        for (const cl of codeLines) {
          if (ly > pageHeight - bottomMargin) {
            doc.addPage();
            ly = topMargin;
          }
          doc.text(cl, textColX + 4, ly);
          ly += 3.8;
        }
        curY = ly + 3;
      } else if (b.type === "ul") {
        for (const item of b.items) {
          const bulletMark =
            item.checked === true
              ? "[x] "
              : item.checked === false
              ? "[ ] "
              : "- ";
          renderWrappedInlineRunsPdf({
            doc,
            rawText: `${bulletMark}${item.text}`,
            startX: textColX + 3,
            startY: curY,
            maxWidth: textColW - 4,
            fontSize: 9.6,
            lineHeightMm: 4.5,
            ensureSpace,
            getCurY: () => curY,
            setCurY: (y) => {
              curY = y;
            },
          });
          curY += 0.8;
        }
        curY += 1.5;
      } else if (b.type === "ol") {
        b.items.forEach((item, oIdx) => {
          renderWrappedInlineRunsPdf({
            doc,
            rawText: `${oIdx + 1}. ${item}`,
            startX: textColX + 3,
            startY: curY,
            maxWidth: textColW - 4,
            fontSize: 9.6,
            lineHeightMm: 4.5,
            ensureSpace,
            getCurY: () => curY,
            setCurY: (y) => {
              curY = y;
            },
          });
          curY += 0.8;
        });
        curY += 1.5;
      } else if (b.type === "quote") {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(9.4);
        doc.setTextColor(71, 85, 105);
        const qLines = doc.splitTextToSize(
          sanitizePdfText(stripInlineMd(b.lines.join(" "))),
          textColW - 8
        ) as string[];
        const boxH = qLines.length * 4.4 + 4;
        ensureSpace(boxH + 3);
        doc.setFillColor(248, 250, 252);
        doc.rect(textColX, curY - 1, textColW, boxH, "F");
        doc.text(qLines, textColX + 4, curY + 2.5);
        curY += boxH + 2.5;
      } else if (b.type === "table") {
        const colCount = Math.max(1, b.headers.length);
        const colW = textColW / colCount;
        const rowPad = 1.8;

        const renderTableRow = (cells: string[], isHeader: boolean) => {
          doc.setFont("helvetica", isHeader ? "bold" : "normal");
          doc.setFontSize(8.4);
          const wrappedCells = b.headers.map(
            (_, cIdx) =>
              doc.splitTextToSize(
                sanitizePdfText(stripInlineMd(cells[cIdx] ?? "")),
                colW - 3
              ) as string[]
          );
          const maxLines = Math.max(1, ...wrappedCells.map((wc) => wc.length));
          const rowH = maxLines * 3.8 + rowPad * 2;
          ensureSpace(rowH + 1);
          if (isHeader) {
            doc.setFillColor(226, 232, 240);
            doc.rect(textColX, curY, textColW, rowH, "F");
          }
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.25);
          for (let c = 0; c < colCount; c++) {
            const cx = textColX + c * colW;
            doc.rect(cx, curY, colW, rowH);
            doc.setTextColor(
              isHeader ? 15 : 30,
              isHeader ? 23 : 41,
              isHeader ? 42 : 59
            );
            doc.text(wrappedCells[c], cx + 1.5, curY + rowPad + 2.5);
          }
          curY += rowH;
        };

        curY += 1.5;
        renderTableRow(b.headers, true);
        for (const r of b.rows) {
          renderTableRow(r, false);
        }
        curY += 3;
      } else {
        renderWrappedInlineRunsPdf({
          doc,
          rawText: b.text,
          startX: textColX,
          startY: curY,
          maxWidth: textColW,
          fontSize: 9.8,
          lineHeightMm: 4.5,
          ensureSpace,
          getCurY: () => curY,
          setCurY: (y) => {
            curY = y;
          },
        });
        curY += 2.2;
      }
    }

    // All Attached Figures (respecting layout: below | grid | list_right | list_left)
    const renderSingleImageBlock = (
      entry: (typeof imgEntries)[number],
      imgIdx: number,
      boxX: number,
      boxW: number,
      startY: number,
      maxImgH: number
    ): number => {
      let y = startY;
      if (config.includeImages && entry.prepared) {
        const scale = Math.min(
          (boxW - 2) / entry.prepared.width,
          maxImgH / entry.prepared.height
        );
        const drawW = entry.prepared.width * scale;
        const drawH = entry.prepared.height * scale;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.rect(boxX, y, drawW + 2, drawH + 2);
        doc.addImage(
          entry.prepared.dataUrl,
          "JPEG",
          boxX + 1,
          y + 1,
          drawW,
          drawH
        );
        y += drawH + 4;
      } else if (config.includeImages && /^https?:\/\//i.test(entry.source)) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(3, 105, 161);
        doc.textWithLink(
          sanitizePdfText(`Figure ${imgIdx + 1}: ${entry.source.slice(0, 60)}`),
          boxX,
          y + 3,
          { url: entry.source }
        );
        y += 6.5;
      }
      if (config.includeAttachmentMeta && entry.title.trim()) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(15, 23, 42);
        const tLines = doc.splitTextToSize(
          sanitizePdfText(entry.title.trim()),
          boxW
        ) as string[];
        doc.text(tLines, boxX, y);
        y += tLines.length * 3.8 + 1;
      }
      if (config.includeAttachmentMeta && entry.description.trim()) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(51, 65, 85);
        const dLines = doc.splitTextToSize(
          sanitizePdfText(entry.description.trim()),
          boxW
        ) as string[];
        doc.text(dLines, boxX, y);
        y += dLines.length * 3.6 + 1;
      }
      if (config.includeAttachmentMeta && entry.comments.trim()) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.6);
        doc.setTextColor(15, 76, 129);
        const cLines = doc.splitTextToSize(
          sanitizePdfText(entry.comments.trim()),
          boxW
        ) as string[];
        doc.text(cLines, boxX, y);
        y += cLines.length * 3.5 + 1;
      }
      if (config.includeCitations && entry.citation.trim()) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.6);
        doc.setTextColor(100, 116, 139);
        const citLines = doc.splitTextToSize(
          sanitizePdfText(
            `Fig. ${imgIdx + 1} · ${strings.media.sourcePrefix}: ${entry.citation.trim()}`
          ),
          boxW
        ) as string[];
        doc.text(citLines, boxX, y);
        y += citLines.length * 3.5 + 1.5;
      }
      return y;
    };

    if (useSideColumn) {
      const savedPage = doc.getNumberOfPages();
      const textEndY = curY;
      doc.setPage(startPage);
      let sideY = sideStartY;
      let overflowIdx = imgEntries.length;
      for (let imgIdx = 0; imgIdx < imgEntries.length; imgIdx++) {
        if (sideY + 46 > pageHeight - bottomMargin) {
          overflowIdx = imgIdx;
          break;
        }
        sideY = renderSingleImageBlock(
          imgEntries[imgIdx],
          imgIdx,
          sideMediaX,
          sideMediaW,
          sideY,
          44
        );
        sideY += 3;
      }
      doc.setPage(savedPage);
      curY = savedPage === startPage ? Math.max(textEndY, sideY) + 2 : textEndY;
      for (let imgIdx = overflowIdx; imgIdx < imgEntries.length; imgIdx++) {
        ensureSpace(64);
        curY = renderSingleImageBlock(
          imgEntries[imgIdx],
          imgIdx,
          marginX,
          Math.min(contentW, 130),
          curY,
          68
        );
        curY += 3;
      }
    } else if (effectiveLayout === "grid" && imgEntries.length > 1) {
      const colW = (contentW - 6) / 2;
      for (let i = 0; i < imgEntries.length; i += 2) {
        ensureSpace(64);
        const rowY = curY + 2;
        const leftEnd = renderSingleImageBlock(
          imgEntries[i],
          i,
          marginX,
          colW,
          rowY,
          52
        );
        const rightEnd =
          i + 1 < imgEntries.length
            ? renderSingleImageBlock(
                imgEntries[i + 1],
                i + 1,
                marginX + colW + 6,
                colW,
                rowY,
                52
              )
            : rowY;
        curY = Math.max(leftEnd, rightEnd) + 3;
      }
    } else {
      for (let imgIdx = 0; imgIdx < imgEntries.length; imgIdx++) {
        ensureSpace(78);
        curY += 2;
        curY = renderSingleImageBlock(
          imgEntries[imgIdx],
          imgIdx,
          marginX,
          Math.min(contentW, 130),
          curY,
          70
        );
        curY += 2;
      }
    }

    // Structured External Videos & PDF/Document Attachments
    const nonImgAtts = (ch.attachments ?? []).filter(
      (a) => a.kind !== "image" && Boolean(sanitizeExternalHttpUrl(a.mediaUrl))
    );
    if (nonImgAtts.length > 0) {
      ensureSpace(16);
      curY += 3;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 76, 129);
      doc.text(sanitizePdfText(strings.notes.attachmentsSectionTitle || "Anexos & Links"), marginX, curY);
      curY += 5;

      for (const att of nonImgAtts) {
        const safeUrl = sanitizeExternalHttpUrl(att.mediaUrl)!;
        const vidInfo = att.kind === "video" ? parseVideoEmbedInfo(safeUrl) : null;
        const thumbJpeg =
          config.includeImages && vidInfo?.thumbnailUrl
            ? await prepareClinicalImageJpeg(vidInfo.thumbnailUrl)
            : null;

        const hasTitle = config.includeAttachmentMeta && Boolean(att.title.trim());
        const hasDesc = config.includeAttachmentMeta && Boolean(att.description.trim());
        const hasComments = config.includeAttachmentMeta && Boolean((att.comments || "").trim());
        const hasCit = config.includeCitations && Boolean(att.sourceCitation.trim());
        const cardH = Math.max(
          24,
          16 + (hasTitle ? 4.5 : 0) + (hasDesc ? 5 : 0) + (hasComments ? 6 : 0) + (hasCit ? 4 : 0)
        );
        ensureSpace(cardH + 4);

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(marginX, curY, contentW, cardH, 2, 2, "FD");

        const thumbW = 30;
        const thumbH = 18;
        const thumbX = marginX + 3;
        const thumbY = curY + 3;
        if (thumbJpeg) {
          doc.addImage(thumbJpeg.dataUrl, "JPEG", thumbX, thumbY, thumbW, thumbH);
        } else {
          doc.setFillColor(att.kind === "video" ? 225 : 15, att.kind === "video" ? 29 : 76, att.kind === "video" ? 72 : 129);
          doc.roundedRect(thumbX, thumbY, thumbW, thumbH, 1.5, 1.5, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(255, 255, 255);
          doc.text(att.kind === "video" ? "[VIDEO]" : "[DOC]", thumbX + thumbW / 2, thumbY + 10.5, {
            align: "center",
          });
        }

        const textX = thumbX + thumbW + 4;
        const textMaxW = contentW - thumbW - 10;
        let ty = curY + 6.5;

        if (hasTitle) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          const tLine = sanitizePdfText(
            att.timestampLabel ? `${att.title.trim()} (${att.timestampLabel})` : att.title.trim()
          );
          doc.text(doc.splitTextToSize(tLine, textMaxW)[0] || tLine, textX, ty);
          ty += 4.5;
        }
        if (hasDesc) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          const dLine = doc.splitTextToSize(sanitizePdfText(att.description.trim()), textMaxW)[0] || "";
          doc.text(dLine, textX, ty);
          ty += 4.2;
        }
        if (hasComments) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.6);
          doc.setTextColor(15, 76, 129);
          const cLine = doc.splitTextToSize(sanitizePdfText((att.comments || "").trim()), textMaxW)[0] || "";
          doc.text(cLine, textX, ty);
          ty += 4;
        }
        if (hasCit) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(7.5);
          doc.setTextColor(100, 116, 139);
          doc.text(
            sanitizePdfText(`${strings.media.sourcePrefix}: ${att.sourceCitation.trim()}`).slice(0, 75),
            textX,
            ty
          );
          ty += 4;
        }

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(3, 105, 161);
        const linkLabel = sanitizePdfText(safeUrl.length > 68 ? `${safeUrl.slice(0, 65)}...` : safeUrl);
        doc.textWithLink(linkLabel, textX, Math.min(curY + cardH - 3, ty + 1), { url: safeUrl });

        curY += cardH + 3.5;
      }
    }

    // Optional Voice Recording Transcripts
    const transcribedClips = config.includeAudioTranscripts
      ? (ch.audioClips ?? []).filter((c) => Boolean((c.transcript || "").trim()))
      : [];
    if (transcribedClips.length > 0) {
      ensureSpace(16);
      curY += 3;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 76, 129);
      doc.text(
        sanitizePdfText(strings.notesView.voiceClipsLabel || "Voice Recordings"),
        marginX,
        curY
      );
      curY += 5;
      for (const clip of transcribedClips) {
        const clipHeader = `${formatDateTimeInTimezone(clip.createdAt, activeTz)} (${clip.durationSec}s)`;
        const tLines = doc.splitTextToSize(
          sanitizePdfText(clip.transcript || ""),
          contentW - 6
        ) as string[];
        const boxH = tLines.length * 4 + 9;
        ensureSpace(boxH + 3);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(marginX, curY, contentW, boxH, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.6);
        doc.setTextColor(100, 116, 139);
        doc.text(sanitizePdfText(clipHeader), marginX + 3, curY + 4.5);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.4);
        doc.setTextColor(15, 23, 42);
        doc.text(tLines, marginX + 3, curY + 8.5);
        curY += boxH + 3;
      }
    }
  }

  // 4) Backfill Table of Contents
  if (tocPageNumbers.length > 0) {
    for (let t = 0; t < tocPageNumbers.length; t++) {
      doc.setPage(tocPageNumbers[t]);
      let ty = topMargin;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(15, 76, 129);
      doc.text(
        sanitizePdfText(
          t === 0
            ? strings.notesBooklet.tocHeading
            : `${strings.notesBooklet.tocHeading} (${t + 1})`
        ),
        marginX,
        ty
      );
      ty += 6;
      doc.setDrawColor(203, 213, 225);
      doc.line(marginX, ty, pageWidth - marginX, ty);
      ty += 8;

      const slice = chapterStartPages.slice(
        t * entriesPerTocPage,
        (t + 1) * entriesPerTocPage
      );
      for (let i = 0; i < slice.length; i++) {
        const entry = slice[i];
        const globalIdx = t * entriesPerTocPage + i + 1;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        const label = sanitizePdfText(
          `${String(globalIdx).padStart(2, "0")}. ${entry.title}`
        ).slice(0, 72);
        doc.text(label, marginX, ty);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(sanitizePdfText(entry.step), pageWidth - marginX - 18, ty, {
          align: "right",
        });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(15, 76, 129);
        doc.text(String(entry.page), pageWidth - marginX, ty, {
          align: "right",
        });

        doc.setDrawColor(241, 245, 249);
        doc.line(marginX, ty + 2, pageWidth - marginX, ty + 2);
        ty += 8.2;
      }
    }
  }

  // 5) Running Headers & Footers
  const totalPages = doc.getNumberOfPages();
  const coverOffset = config.includeCover ? 1 : 0;
  for (let p = 1; p <= totalPages; p++) {
    if (config.includeCover && p === 1) continue;
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      sanitizePdfText(config.bookTitle.trim() || "USLME-Colab-Q-bank"),
      marginX,
      10
    );
    doc.text(
      sanitizePdfText(`${p - coverOffset}/${totalPages - coverOffset}`),
      pageWidth - marginX,
      pageHeight - 8,
      { align: "right" }
    );
    doc.text(sanitizePdfText("USLME-Colab-Q-bank"), marginX, pageHeight - 8);
  }

  return doc.output("blob");
}

export async function generateStudyNotesEpub(params: {
  chapters: CompiledStudyChapter[];
  config: StudyBookletConfig;
  lang: string;
}): Promise<Blob> {
  const { chapters, config, lang } = params;
  const zip = new JSZip();

  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.folder("META-INF")?.file(
    "container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const oebps = zip.folder("OEBPS")!;
  const imgFolder = oebps.folder("images")!;

  const stylesCss = `
body {
  font-family: Georgia, "Times New Roman", serif;
  line-height: 1.6;
  margin: 1.2em;
  color: inherit;
}
h1, h2, h3, h4, h5 {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: #0f4c81;
  line-height: 1.25;
  margin-top: 1.2em;
  margin-bottom: 0.45em;
}
h1 { font-size: 1.55em; border-bottom: 1px solid #cbd5e1; padding-bottom: 0.3em; }
h2 { font-size: 1.25em; }
h3 { font-size: 1.1em; }
.kicker {
  font-family: -apple-system, sans-serif;
  font-size: 0.8em;
  font-weight: 700;
  color: #0284c7;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 0.2em;
}
.meta {
  font-family: -apple-system, sans-serif;
  font-size: 0.85em;
  color: #64748b;
  margin-bottom: 1.1em;
}
ul, ol { margin: 0.5em 0 0.8em 1.2em; }
li { margin-bottom: 0.3em; }
code { font-family: monospace; background: rgba(148,163,184,0.16); padding: 0.1em 0.3em; border-radius: 3px; }
pre { background: #0f172a; color: #f8fafc; padding: 0.7em; border-radius: 5px; overflow-x: auto; font-size: 0.85em; }
pre code { background: transparent; padding: 0; }
table { width: 100%; border-collapse: collapse; margin: 1em 0; font-size: 0.9em; }
th, td { border: 1px solid #cbd5e1; padding: 0.4em 0.6em; text-align: left; }
th { background: rgba(148,163,184,0.18); font-weight: 700; }
blockquote {
  margin: 0.8em 0;
  padding: 0.6em 0.9em;
  background: rgba(148, 163, 184, 0.12);
  border-radius: 4px;
  font-style: italic;
}
figure { margin: 1.2em 0; text-align: center; }
figure img { max-width: 100%; height: auto; border-radius: 6px; }
figcaption { font-size: 0.8em; color: #64748b; font-style: italic; margin-top: 0.4em; }
.cover { text-align: left; padding: 2em 0.5em; }
.cover-sub { font-size: 1em; color: #475569; margin-top: 0.6em; }
`;
  oebps.file("styles.css", stylesCss);

  const manifestItems: string[] = [
    `<item id="styles" href="styles.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ];
  const spineRefs: string[] = [];

  const titleSafe = escapeXml(
    config.bookTitle.trim() || "USMLE High-Yield Study Compendium"
  );
  const authorSafe = escapeXml(config.author.trim() || "USLME-Colab-Q-bank");
  const bookUuid = `urn:uuid:stepvault-${Date.now()}`;

  if (config.includeCover) {
    const coverXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head><title>${titleSafe}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <div class="cover">
    <div class="kicker">USLME-Colab-Q-bank</div>
    <h1>${titleSafe}</h1>
    <p class="cover-sub">${authorSafe}</p>
    <p class="meta">${chapters.length} Chapters · ${formatDateTimeInTimezone(
      new Date(),
      config.timezone || getConfiguredTimezone(),
      { dateOnly: true }
    )}</p>
  </div>
</body>
</html>`;
    oebps.file("cover.xhtml", coverXhtml);
    manifestItems.push(
      `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`
    );
    spineRefs.push(`<itemref idref="cover"/>`);
  }

  const tocLinks: { title: string; href: string; id: string }[] = [];

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const fileId = `ch_${i + 1}`;
    const fileHref = `${fileId}.xhtml`;
    tocLinks.push({
      id: fileId,
      href: fileHref,
      title: `${String(i + 1).padStart(2, "0")}. ${ch.title}`,
    });

    const figuresHtml: string[] = [];
    if (config.includeImages && ch.images.length > 0) {
      for (let j = 0; j < ch.images.length; j++) {
        const im = ch.images[j];
        const src = im.imageWebp || im.imageUrl;
        if (!src) continue;
        const jpeg = await prepareClinicalImageJpeg(src);
        if (jpeg) {
          const bytes = dataUrlToUint8Array(jpeg.dataUrl);
          if (bytes) {
            const imgName = `fig_${i + 1}_${j + 1}.jpg`;
            imgFolder.file(imgName, bytes);
            manifestItems.push(
              `<item id="img_${i + 1}_${j + 1}" href="images/${imgName}" media-type="image/jpeg"/>`
            );
            const cap =
              config.includeCitations && im.imageCitation?.trim()
                ? `<figcaption>Fig. ${j + 1} — Source: ${escapeXml(
                    im.imageCitation.trim()
                  )}</figcaption>`
                : "";
            figuresHtml.push(
              `<figure><img src="images/${imgName}" alt="${escapeXml(
                ch.title
              )}"/>${cap}</figure>`
            );
          }
        } else if (/^https?:\/\//i.test(src)) {
          const cap =
            config.includeCitations && im.imageCitation?.trim()
              ? ` — Source: ${escapeXml(im.imageCitation.trim())}`
              : "";
          figuresHtml.push(
            `<p class="meta">External Figure ${j + 1}: ${escapeXml(
              src
            )}${cap}</p>`
          );
        }
      }
    }

    const metaParts: string[] = [ch.step];
    if (ch.referenceCode) metaParts.push(ch.referenceCode);
    if (ch.tags) metaParts.push(ch.tags);
    if (config.includeLinkedContext && ch.linkedQuestionTitle) {
      metaParts.push(`Ref: ${ch.linkedQuestionTitle}`);
    }
    if (config.includeLinkedContext && ch.errorReason) {
      metaParts.push(`Error Journal: ${ch.errorReason}`);
    }

    const chXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head><title>${escapeXml(ch.title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <div class="kicker">${escapeXml(ch.step)}${
      ch.referenceCode ? ` · ${escapeXml(ch.referenceCode)}` : ""
    }</div>
  <h1>${escapeXml(ch.title)}</h1>
  <div class="meta">${escapeXml(metaParts.join(" · "))}</div>
  ${renderMarkdownBlocksAsXhtml(ch.content)}
  ${figuresHtml.join("\n  ")}
</body>
</html>`;

    oebps.file(fileHref, chXhtml);
    manifestItems.push(
      `<item id="${fileId}" href="${fileHref}" media-type="application/xhtml+xml"/>`
    );
    spineRefs.push(`<itemref idref="${fileId}"/>`);
  }

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(
    lang
  )}">
<head><title>${titleSafe}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
      ${tocLinks
        .map((l) => `<li><a href="${l.href}">${escapeXml(l.title)}</a></li>`)
        .join("\n      ")}
    </ol>
  </nav>
</body>
</html>`;
  oebps.file("nav.xhtml", navXhtml);

  const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${bookUuid}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${titleSafe}</text></docTitle>
  <navMap>
    ${tocLinks
      .map(
        (l, idx) => `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXml(l.title)}</text></navLabel>
      <content src="${l.href}"/>
    </navPoint>`
      )
      .join("\n    ")}
  </navMap>
</ncx>`;
  oebps.file("toc.ncx", tocNcx);

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${bookUuid}</dc:identifier>
    <dc:title>${titleSafe}</dc:title>
    <dc:creator>${authorSafe}</dc:creator>
    <dc:language>${escapeXml(lang)}</dc:language>
    <meta property="dcterms:modified">${new Date()
      .toISOString()
      .replace(/\.\d+Z$/, "Z")}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join("\n    ")}
  </manifest>
  <spine toc="ncx">
    ${spineRefs.join("\n    ")}
  </spine>
</package>`;
  oebps.file("content.opf", contentOpf);

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/epub+zip",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

export function buildStudyNotesPrintableHtml(params: {
  chapters: CompiledStudyChapter[];
  config: StudyBookletConfig;
  strings: UIStrings;
}): string {
  const { chapters, config, strings } = params;
  const pageSpec = config.paperSize === "a4" ? "A4 portrait" : "letter portrait";
  const activeTz = config.timezone || getConfiguredTimezone();
  const printDate = formatDateTimeInTimezone(new Date(), activeTz, { dateOnly: true });

  const coverHtml = config.includeCover
    ? `<section class="cover">
        <div class="kicker">USLME-Colab-Q-bank</div>
        <h1>${escapeXml(config.bookTitle)}</h1>
        <p>${escapeXml(config.author)}</p>
        <p class="meta">${chapters.length} ${escapeXml(
        strings.notesBooklet.chaptersLabel
      )} · ${printDate}</p>
      </section>`
    : "";

  const tocHtml =
    config.includeToc && chapters.length > 0
      ? `<section class="toc">
          <h2>${escapeXml(strings.notesBooklet.tocHeading)}</h2>
          <ol>${chapters
            .map(
              (c, idx) =>
                `<li><span>${String(idx + 1).padStart(2, "0")}. ${escapeXml(
                  c.title
                )}</span><span class="toc-step">${escapeXml(c.step)}</span></li>`
            )
            .join("")}</ol>
        </section>`
      : "";

  const chaptersHtml = chapters
    .map((ch, idx) => {
      const effectiveLayout = ch.attachmentLayout || config.attachmentLayout || "below";
      const imgAtts = (ch.attachments ?? []).filter((a) => a.kind === "image");
      const imgItems =
        imgAtts.length > 0
          ? imgAtts.map((a) => ({
              src: a.mediaWebp || a.mediaUrl || "",
              title: a.title || "",
              description: a.description || "",
              comments: a.comments || "",
              citation: a.sourceCitation || "",
            }))
          : ch.images.map((im) => ({
              src: im.imageWebp || im.imageUrl || "",
              title: im.title || "",
              description: im.description || im.caption || "",
              comments: im.comments || "",
              citation: im.imageCitation || "",
            }));

      const validImgs = imgItems.filter((x) => Boolean(x.src));
      const imgsHtml =
        config.includeImages && validImgs.length > 0
          ? `<div class="media-wrap layout-${effectiveLayout}">${validImgs
              .map((im, imgIdx) => {
                return `<figure><img src="${escapeXml(im.src)}" alt="${escapeXml(
                  im.title || ch.title
                )}"/>${
                  config.includeAttachmentMeta && im.title
                    ? `<div class="fig-title">${escapeXml(im.title)}</div>`
                    : ""
                }${
                  config.includeAttachmentMeta && im.description
                    ? `<div class="fig-desc">${escapeXml(im.description)}</div>`
                    : ""
                }${
                  config.includeAttachmentMeta && im.comments
                    ? `<div class="fig-comments">${escapeXml(im.comments)}</div>`
                    : ""
                }${
                  config.includeCitations && im.citation
                    ? `<figcaption>Fig. ${imgIdx + 1} · ${escapeXml(
                        strings.media.sourcePrefix
                      )}: ${escapeXml(im.citation)}</figcaption>`
                    : ""
                }</figure>`;
              })
              .join("")}</div>`
          : "";

      const nonImgAtts = (ch.attachments ?? []).filter(
        (a) => a.kind !== "image" && Boolean(sanitizeExternalHttpUrl(a.mediaUrl))
      );
      const nonImgHtml =
        nonImgAtts.length > 0
          ? `<div class="ext-atts">${nonImgAtts
              .map((att) => {
                const safeUrl = sanitizeExternalHttpUrl(att.mediaUrl)!;
                return `<div class="ext-card">${
                  config.includeAttachmentMeta && att.title
                    ? `<strong>${escapeXml(att.title)}${
                        att.timestampLabel ? ` (${escapeXml(att.timestampLabel)})` : ""
                      }</strong>`
                    : ""
                }${
                  config.includeAttachmentMeta && att.description
                    ? `<p>${escapeXml(att.description)}</p>`
                    : ""
                }${
                  config.includeAttachmentMeta && att.comments
                    ? `<p class="fig-comments">${escapeXml(att.comments)}</p>`
                    : ""
                }${
                  config.includeCitations && att.sourceCitation
                    ? `<p class="fig-cit">${escapeXml(strings.media.sourcePrefix)}: ${escapeXml(
                        att.sourceCitation
                      )}</p>`
                    : ""
                }<a href="${escapeXml(safeUrl)}">${escapeXml(safeUrl)}</a></div>`;
              })
              .join("")}</div>`
          : "";

      const audioHtml =
        config.includeAudioTranscripts &&
        (ch.audioClips ?? []).some((c) => Boolean((c.transcript || "").trim()))
          ? `<div class="audio-box"><h4>${escapeXml(
              strings.notesView.voiceClipsLabel
            )}</h4>${(ch.audioClips ?? [])
              .filter((c) => Boolean((c.transcript || "").trim()))
              .map(
                (c) =>
                  `<div class="audio-item"><span class="meta">${escapeXml(
                    formatDateTimeInTimezone(c.createdAt, activeTz)
                  )} · ${c.durationSec}s</span><p>${escapeXml(
                    c.transcript || ""
                  )}</p></div>`
              )
              .join("")}</div>`
          : "";

      const timeLocParts: string[] = [];
      if (config.includeTimestampsAndLocation) {
        const ts = ch.createdAt || ch.updatedAt;
        if (ts) timeLocParts.push(formatDateTimeInTimezone(ts, activeTz));
        if (ch.createdLocation?.trim()) timeLocParts.push(ch.createdLocation.trim());
      }

      const bodyBlock = `<div class="prose-col">${renderMarkdownBlocksAsXhtml(
        ch.content
      )}</div>`;
      const mediaCol = imgsHtml
        ? `<div class="side-col">${imgsHtml}</div>`
        : "";
      const splitSection =
        (effectiveLayout === "list_right" || effectiveLayout === "list_left") &&
        mediaCol
          ? `<div class="split-row ${
              effectiveLayout === "list_left" ? "rev" : ""
            }">${
              effectiveLayout === "list_left"
                ? `${mediaCol}${bodyBlock}`
                : `${bodyBlock}${mediaCol}`
            }</div>`
          : `${bodyBlock}${imgsHtml}`;

      return `<article class="chapter">
        <div class="kicker">${String(idx + 1).padStart(2, "0")}. ${escapeXml(
        ch.step
      )}${ch.referenceCode ? ` · ${escapeXml(ch.referenceCode)}` : ""}</div>
        <h2>${escapeXml(ch.title)}</h2>
        ${
          ch.tags ||
          timeLocParts.length > 0 ||
          (config.includeLinkedContext && ch.linkedQuestionTitle)
            ? `<div class="meta">${escapeXml(
                [
                  ch.tags ? `Tags: ${ch.tags}` : "",
                  ...timeLocParts,
                  config.includeLinkedContext && ch.linkedQuestionTitle
                    ? `Ref: ${ch.linkedQuestionTitle}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              )}</div>`
            : ""
        }
        ${splitSection}
        ${nonImgHtml}
        ${audioHtml}
      </article>`;
    })
    .join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeXml(
    config.bookTitle
  )}</title>
<style>
  @page { size: ${pageSpec}; margin: 16mm; }
  body { font-family: Georgia, serif; color: #0f172a; line-height: 1.5; margin: 0; }
  .cover { page-break-after: always; padding-top: 35mm; }
  .toc { page-break-after: always; }
  .toc ol { list-style: none; padding: 0; }
  .toc li { display: flex; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding: 5px 0; font-family: Arial, sans-serif; font-size: 9.5pt; }
  .toc-step { color: #64748b; }
  .chapter { page-break-after: always; }
  .chapter:last-child { page-break-after: auto; }
  .kicker { font-family: Arial, sans-serif; font-size: 8.5pt; font-weight: 700; color: #0284c7; }
  h1, h2, h3, h4, h5 { font-family: Arial, sans-serif; color: #0f4c81; }
  .meta { font-family: Arial, sans-serif; font-size: 8.5pt; color: #64748b; margin-bottom: 10px; }
  pre { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 8px; border-radius: 4px; font-size: 8.5pt; white-space: pre-wrap; }
  code { font-family: monospace; background: #f1f5f9; padding: 1px 3px; border-radius: 2px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 8.5pt; font-family: Arial, sans-serif; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; }
  th { background: #e2e8f0; }
  blockquote { margin: 8px 0; padding: 6px 10px; background: #f8fafc; font-style: italic; }
  .split-row { display: flex; gap: 14px; align-items: flex-start; }
  .prose-col { flex: 1 1 62%; min-width: 0; }
  .side-col { flex: 0 0 36%; min-width: 0; }
  .media-wrap.layout-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  figure { margin: 10px 0; }
  figure img { max-width: 100%; max-height: 75mm; border: 1px solid #cbd5e1; border-radius: 4px; }
  .fig-title { font-family: Arial, sans-serif; font-size: 8.5pt; font-weight: 700; margin-top: 3px; }
  .fig-desc { font-family: Arial, sans-serif; font-size: 8pt; color: #334155; }
  .fig-comments { font-family: Arial, sans-serif; font-size: 7.8pt; color: #0f4c81; margin-top: 2px; }
  .fig-cit, figcaption { font-size: 8pt; color: #64748b; font-style: italic; margin-top: 2px; }
  .ext-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; margin-top: 8px; font-family: Arial, sans-serif; font-size: 8.5pt; }
  .ext-card a { color: #0369a1; word-break: break-all; }
  .audio-box { margin-top: 12px; border-top: 1px solid #cbd5e1; padding-top: 8px; }
  .audio-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 6px 8px; margin-top: 6px; font-size: 8.5pt; }
</style></head><body>${coverHtml}${tocHtml}${chaptersHtml}</body></html>`;
}

export function generateStudyNotesBlogHtml(params: {
  chapters: CompiledStudyChapter[];
  config: StudyBookletConfig;
  strings: UIStrings;
  lang: string;
}): Blob {
  const { chapters, config, strings, lang } = params;
  const activeTz = config.timezone || getConfiguredTimezone();
  const dateStr = formatDateTimeInTimezone(new Date(), activeTz, {
    dateOnly: true,
  });
  const allTags = Array.from(
    new Set(chapters.flatMap((c) => c.tagList).filter(Boolean))
  );

  const tocHtml =
    config.includeToc && chapters.length > 1
      ? `<nav class="toc" aria-label="${escapeXml(strings.notesBooklet.tocHeading)}">
          <h2>${escapeXml(strings.notesBooklet.tocHeading)}</h2>
          <ol>${chapters
            .map(
              (c, idx) =>
                `<li><a href="#sec-${idx + 1}">${escapeXml(c.title)}</a> <span>${escapeXml(
                  c.step
                )}</span></li>`
            )
            .join("")}</ol>
        </nav>`
      : "";

  const sectionsHtml = chapters
    .map((ch, idx) => {
      const imgsHtml =
        config.includeImages && ch.images.length > 0
          ? `<div class="gallery">${ch.images
              .map((im, imgIdx) => {
                const src = im.imageWebp || im.imageUrl;
                if (!src) return "";
                return `<figure><img src="${escapeXml(src)}" alt="${escapeXml(
                  ch.title
                )}" loading="lazy"/>${
                  config.includeCitations && im.imageCitation
                    ? `<figcaption>Fig. ${imgIdx + 1} · ${escapeXml(
                        strings.media.sourcePrefix
                      )}: ${escapeXml(im.imageCitation)}</figcaption>`
                    : ""
                }</figure>`;
              })
              .join("")}</div>`
          : "";

      const metaParts = [
        ch.step,
        ch.referenceCode || "",
        ch.tags ? `Tags: ${ch.tags}` : "",
        config.includeLinkedContext && ch.linkedQuestionTitle
          ? `Ref: ${ch.linkedQuestionTitle}`
          : "",
      ].filter(Boolean);

      return `<section id="sec-${idx + 1}" class="article-section">
        <div class="section-meta">${escapeXml(metaParts.join(" · "))}</div>
        <h2>${escapeXml(ch.title)}</h2>
        ${renderMarkdownBlocksAsXhtml(ch.content)}
        ${imgsHtml}
      </section>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="${escapeXml(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXml(config.bookTitle || "USMLE Study Article")}</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      line-height: 1.7;
      color: #0f172a;
      background: #f8fafc;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #020617; color: #e2e8f0; }
      .sheet { background: #0f172a !important; border-color: #1e293b !important; }
      h1, h2, h3, h4 { color: #e2e8f0 !important; }
      .toc, blockquote, pre { background: #020617 !important; border-color: #1e293b !important; }
      th { background: #1e293b !important; }
      td, th { border-color: #334155 !important; }
    }
    .wrap { max-width: 820px; margin: 0 auto; padding: 32px 16px 64px; }
    .sheet { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 36px 28px; }
    @media (min-width: 640px) { .sheet { padding: 48px 52px; } }
    .kicker { font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #0369a1; }
    h1 { font-size: clamp(1.75rem, 3vw, 2.35rem); line-height: 1.2; margin: 8px 0 12px; color: #0f172a; }
    .byline { font-size: 14px; color: #64748b; padding-bottom: 20px; border-bottom: 1px solid #e2e8f0; margin-bottom: 28px; }
    .toc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 22px; margin-bottom: 32px; }
    .toc h2 { margin-top: 0; font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #0369a1; }
    .toc ol { margin: 8px 0 0 18px; padding: 0; }
    .toc li { margin: 6px 0; font-size: 14px; }
    .toc a { color: #0369a1; text-decoration: none; font-weight: 600; }
    .toc a:hover { text-decoration: underline; }
    .toc span { color: #64748b; font-size: 12px; margin-left: 6px; }
    .article-section { margin-top: 34px; padding-top: 26px; border-top: 1px solid #e2e8f0; }
    .article-section:first-of-type { margin-top: 0; padding-top: 0; border-top: 0; }
    .section-meta { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #64748b; margin-bottom: 6px; }
    h2 { font-size: 1.45rem; color: #0f172a; margin: 4px 0 14px; line-height: 1.3; }
    h3 { font-size: 1.15rem; color: #0f4c81; margin: 20px 0 8px; }
    h4 { font-size: 1rem; color: #334155; margin: 16px 0 6px; }
    p, li { font-family: Georgia, "Times New Roman", serif; font-size: 16px; }
    code { font-family: ui-monospace, monospace; font-size: 0.88em; background: rgba(148,163,184,0.18); padding: 2px 5px; border-radius: 4px; }
    pre { background: #0f172a; color: #f8fafc; padding: 14px 16px; border-radius: 8px; overflow-x: auto; font-size: 13px; line-height: 1.5; }
    pre code { background: transparent; padding: 0; }
    blockquote { margin: 16px 0; padding: 12px 16px; background: #f8fafc; border-left: 3px solid #0284c7; font-style: italic; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    figure { margin: 20px 0; text-align: center; }
    figure img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid #cbd5e1; }
    figcaption { font-size: 12.5px; color: #64748b; font-style: italic; margin-top: 6px; }
  </style>
</head>
<body>
  <main class="wrap">
    <article class="sheet">
      <div class="kicker">USLME-Colab-Q-bank · Medical Study Article</div>
      <h1>${escapeXml(config.bookTitle || "USMLE Study Compendium")}</h1>
      <div class="byline">
        ${escapeXml(config.author || "USLME-Colab-Q-bank")} · ${dateStr} · ${
    chapters.length
  } ${escapeXml(strings.notesBooklet.chaptersLabel)}${
    allTags.length > 0 ? ` · ${escapeXml(allTags.join(", "))}` : ""
  }
      </div>
      ${tocHtml}
      ${sectionsHtml}
    </article>
  </main>
</body>
</html>`;

  return new Blob([html], { type: "text/html;charset=utf-8" });
}

// ==========================================
// Individual Rich Study Note PDF (1-click per note)
// ==========================================

export async function generateSingleStudyNotePdf(params: {
  note: StudyNote;
  strings: UIStrings;
  author?: string;
  configOverrides?: Partial<StudyBookletConfig>;
}): Promise<Blob> {
  const { note, strings, author, configOverrides } = params;
  const chapter: CompiledStudyChapter = {
    id: `sn_${note.id}`,
    kind: "standalone",
    title: note.title.trim() || `Study Note #${note.id}`,
    referenceCode: note.referenceCode || "",
    step: note.step,
    tags: note.tagsText,
    tagList: parseTagsList(note.tagsText),
    content: note.content,
    linkedQuestionTitle: note.questionTitle ?? undefined,
    images:
      note.images && note.images.length > 0
        ? note.images
        : note.imageWebp || note.imageUrl
        ? [
            {
              imageWebp: note.imageWebp ?? null,
              imageUrl: note.imageUrl || "",
              imageCitation: note.imageCitation || "",
            },
          ]
        : [],
    attachments: note.attachments ?? [],
    coverImageIndex: note.coverImageIndex ?? 0,
    createdAt: note.createdAt,
    createdLocation: note.createdLocation || "",
    attachmentLayout:
      configOverrides?.attachmentLayout || note.attachmentLayout || "below",
    audioClips: note.audioClips ?? [],
    updatedAt: note.updatedAt || note.createdAt,
  };

  return generateStudyNotesPdf({
    chapters: [chapter],
    config: {
      ...DEFAULT_STUDY_BOOKLET_CONFIG,
      bookTitle: chapter.title,
      author: author || "",
      includeCover: false,
      includeToc: false,
      includeImages: true,
      includeCitations: true,
      includeLinkedContext: true,
      attachmentLayout: chapter.attachmentLayout || "below",
      ...configOverrides,
    },
    strings,
  });
}

// ==========================================
// Markdown (.md) Export & Smart Import (Round-Trip YAML Frontmatter)
// ==========================================

function slugifyFilename(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "study-note"
  );
}

export function serializeNoteToMarkdown(
  note: StudyNote,
  options?: {
    links?: ContentLink[];
    mediaPathMap?: Map<number, string>;
    timezone?: string;
  }
): string {
  const tagsList = parseTagsList(note.tagsText);
  const tz = options?.timezone || getConfiguredTimezone();
  const yamlLines = [
    "---",
    `title: ${JSON.stringify(note.title || "Untitled Note")}`,
    note.referenceCode ? `referenceCode: ${JSON.stringify(note.referenceCode)}` : "",
    `step: ${JSON.stringify(note.step || "General")}`,
    `tags: [${tagsList.map((t) => JSON.stringify(t)).join(", ")}]`,
    note.questionTitle ? `questionTitle: ${JSON.stringify(note.questionTitle)}` : "",
    note.createdLocation ? `createdLocation: ${JSON.stringify(note.createdLocation)}` : "",
    note.attachmentLayout ? `attachmentLayout: ${JSON.stringify(note.attachmentLayout)}` : "",
    `createdAt: ${JSON.stringify(
      note.createdAt
        ? formatDateTimeInTimezone(note.createdAt, tz, { includeTimezone: true })
        : formatDateTimeInTimezone(new Date(), tz, { includeTimezone: true })
    )}`,
    `updatedAt: ${JSON.stringify(
      note.updatedAt
        ? formatDateTimeInTimezone(note.updatedAt, tz, { includeTimezone: true })
        : formatDateTimeInTimezone(new Date(), tz, { includeTimezone: true })
    )}`,
    "---",
  ].filter(Boolean);

  const sections: string[] = [yamlLines.join("\n"), "", note.content.trim()];

  const atts = (note.attachments ?? []).filter(
    (a) => a.mediaUrl || a.mediaWebp
  );
  if (atts.length > 0) {
    const attLines: string[] = ["", "## Anexos & Referências", ""];
    atts.forEach((a, idx) => {
      const localRelPath = options?.mediaPathMap?.get(idx);
      const url = sanitizeExternalHttpUrl(a.mediaUrl);
      if (a.kind === "image") {
        const target = localRelPath || url;
        if (target) {
          attLines.push(`![${a.title || `Imagem ${idx + 1}`}](${target})`);
        } else if (a.title) {
          attLines.push(`- [Imagem local] ${a.title}`);
        }
      } else if (url) {
        const label = a.title || (a.kind === "video" ? "Vídeo" : "Documento");
        const ts = a.timestampLabel ? ` (${a.timestampLabel})` : "";
        attLines.push(`- [${label}${ts}](${url})`);
      }
      if (a.description) attLines.push(`  - Descrição: ${a.description}`);
      if (a.comments) attLines.push(`  - Comentários/Sinopse: ${a.comments}`);
      if (a.sourceCitation) attLines.push(`  - Fonte: ${a.sourceCitation}`);
    });
    sections.push(attLines.join("\n"));
  }

  const audioWithTranscript = (note.audioClips ?? []).filter((c) =>
    Boolean((c.transcript || "").trim())
  );
  if (audioWithTranscript.length > 0) {
    const audioLines: string[] = ["", "## Transcrições de Áudio", ""];
    audioWithTranscript.forEach((c) => {
      audioLines.push(
        `- **${formatDateTimeInTimezone(c.createdAt, tz)} (${c.durationSec}s)**: ${c.transcript?.trim()}`
      );
    });
    sections.push(audioLines.join("\n"));
  }

  return `${sections.join("\n").trim()}\n`;
}

export function exportSingleNoteMarkdown(note: StudyNote): {
  blob: Blob;
  filename: string;
} {
  const md = serializeNoteToMarkdown(note);
  const filename = `${slugifyFilename(note.referenceCode || note.title)}.md`;
  return {
    blob: new Blob([md], { type: "text/markdown;charset=utf-8" }),
    filename,
  };
}

export function exportBatchNotesMarkdown(notes: StudyNote[]): Blob {
  const combined = notes
    .map((n) => serializeNoteToMarkdown(n))
    .join("\n\n<!-- note-separator -->\n\n");
  return new Blob([combined], { type: "text/markdown;charset=utf-8" });
}

export async function exportBatchNotesMarkdownZip(
  notes: StudyNote[]
): Promise<Blob> {
  const zip = new JSZip();
  const mediaFolder = zip.folder("media");
  const usedNames = new Set<string>();

  for (const n of notes) {
    const base = slugifyFilename(n.referenceCode || n.title);
    let fname = `${base}.md`;
    let counter = 2;
    while (usedNames.has(fname)) {
      fname = `${base}-${counter++}.md`;
    }
    usedNames.add(fname);

    const mediaMap = new Map<number, string>();
    (n.attachments ?? []).forEach((a, idx) => {
      if (a.kind === "image" && a.mediaWebp && mediaFolder) {
        const bytes = dataUrlToUint8Array(a.mediaWebp);
        if (bytes) {
          const imgName = `${base}_fig_${idx + 1}.webp`;
          mediaFolder.file(imgName, bytes);
          mediaMap.set(idx, `media/${imgName}`);
        }
      }
    });

    zip.file(fname, serializeNoteToMarkdown(n, { mediaPathMap: mediaMap }));
  }

  return zip.generateAsync({ type: "blob" });
}

export interface ParsedImportedMarkdownNote {
  sourceFilename: string;
  title: string;
  referenceCode: string;
  step: USMLEStep | "General";
  tagsText: string;
  content: string;
  questionTitle: string;
  createdLocation?: string;
  attachmentLayout?: NoteAttachmentLayout;
  attachments: NoteAttachment[];
  matchedNoteId: number | null;
  collisionMode: "create" | "update";
}

function unquoteYaml(val: string): string {
  const t = val.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    try {
      if (t.startsWith('"')) return String(JSON.parse(t));
    } catch {
      // fallback
    }
    return t.slice(1, -1);
  }
  return t;
}

export function parseMarkdownFilesToNotes(
  files: Array<{ name: string; text: string }>,
  existingNotes: StudyNote[],
  refPattern?: string,
  timezone?: string
): ParsedImportedMarkdownNote[] {
  const out: ParsedImportedMarkdownNote[] = [];

  for (const file of files) {
    const raw = (file.text || "").replace(/\r\n/g, "\n").trim();
    if (!raw) continue;

    let body = raw;
    let fmTitle = "";
    let fmRef = "";
    let fmStep: USMLEStep | "General" = "General";
    let fmTags: string[] = [];
    let fmQuestionTitle = "";
    let fmCreatedLocation = "";
    let fmAttachmentLayout: NoteAttachmentLayout | undefined;

    const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (fmMatch) {
      const fmBlock = fmMatch[1];
      body = (fmMatch[2] || "").trim();
      for (const line of fmBlock.split("\n")) {
        const colonIdx = line.indexOf(":");
        if (colonIdx === -1) continue;
        const key = line.slice(0, colonIdx).trim().toLowerCase();
        const val = line.slice(colonIdx + 1).trim();
        if (key === "title") fmTitle = unquoteYaml(val);
        else if (key === "referencecode" || key === "reference") fmRef = unquoteYaml(val);
        else if (key === "questiontitle") fmQuestionTitle = unquoteYaml(val);
        else if (key === "createdlocation") fmCreatedLocation = unquoteYaml(val);
        else if (key === "attachmentlayout") {
          const lay = unquoteYaml(val);
          if (lay === "below" || lay === "grid" || lay === "list_right" || lay === "list_left") {
            fmAttachmentLayout = lay;
          }
        } else if (key === "step") {
          const s = unquoteYaml(val);
          if (s === "Step 1" || s === "Step 2 CK" || s === "Step 3" || s === "General") {
            fmStep = s;
          }
        } else if (key === "tags") {
          if (val.startsWith("[") && val.endsWith("]")) {
            try {
              const arr = JSON.parse(val) as unknown[];
              fmTags = arr.map((x) => String(x).trim()).filter(Boolean);
            } catch {
              fmTags = val
                .slice(1, -1)
                .split(",")
                .map((x) => unquoteYaml(x))
                .filter(Boolean);
            }
          } else {
            fmTags = parseTagsList(unquoteYaml(val));
          }
        }
      }
    }

    // Fallback title from first H1 or filename
    if (!fmTitle) {
      const h1 = body.match(/^#\s+(.+)$/m);
      if (h1?.[1]) {
        fmTitle = h1[1].trim();
      } else {
        fmTitle = file.name.replace(/\.md$/i, "").replace(/[-_]+/g, " ").trim();
      }
    }

    // Fallback inline hashtags if no frontmatter tags (strictly excluding #NOTE... reference codes)
    if (fmTags.length === 0) {
      const inlineTagsMatch = body.match(/^Tags?:\s*(.+)$/im);
      if (inlineTagsMatch?.[1]) {
        fmTags = parseTagsList(inlineTagsMatch[1]);
      } else {
        const hashMatches = Array.from(body.matchAll(/(?:^|\s)#([A-Za-z0-9_-]{2,30})\b/g));
        fmTags = Array.from(
          new Set(
            hashMatches
              .map((m) => m[1])
              .filter((tok) => !isNoteReferenceCodeToken(tok, fmRef))
          )
        ).slice(0, 6);
      }
    }

    // Extract external image, video, and document URLs cleanly
    const attachments: NoteAttachment[] = [];
    const seenUrls = new Set<string>();
    const addAttachmentFromUrl = (rawUrl: string, altTitle: string, isImageSyntax: boolean) => {
      const safe = sanitizeExternalHttpUrl(rawUrl);
      if (!safe || seenUrls.has(safe)) return;
      seenUrls.add(safe);
      const vid = parseVideoEmbedInfo(safe);
      let kind: NoteAttachmentKind = "document";
      let provider: NoteAttachment["externalProvider"] = "";
      if (isImageSyntax || /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(safe)) {
        kind = "image";
      } else if (vid.provider === "youtube" || vid.provider === "vimeo") {
        kind = "video";
        provider = vid.provider;
      } else if (/\.pdf(\?.*)?$/i.test(safe) || /drive\.google\.com/i.test(safe)) {
        kind = "document";
        provider = /drive\.google\.com/i.test(safe) ? "google_drive" : "pdf";
      }
      attachments.push({
        kind,
        title: altTitle.trim(),
        description: "",
        sourceCitation: "",
        mediaWebp: null,
        mediaUrl: safe,
        externalProvider: provider,
        timestampLabel: vid.timestampLabel,
        mimeType: "",
        isCover: attachments.filter((a) => a.kind === "image").length === 0 && kind === "image",
        sortOrder: attachments.length,
      });
    };

    for (const m of body.matchAll(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g)) {
      addAttachmentFromUrl(m[2], m[1] || "", true);
    }
    for (const m of body.matchAll(/(?<!!)\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
      if (
        /youtu\.?be|vimeo\.com|\.pdf(\?|$)|drive\.google\.com/i.test(m[2])
      ) {
        addAttachmentFromUrl(m[2], m[1] || "", false);
      }
    }

    const tagsText = fmTags.join(", ");
    const referenceCode =
      fmRef ||
      generateNoteReferenceCode({
        pattern: refPattern,
        tagsText,
        step: fmStep,
        title: fmTitle,
        timezone: timezone || getConfiguredTimezone(),
      });

    const matched = existingNotes.find(
      (n) =>
        (fmRef && n.referenceCode.toLowerCase() === fmRef.toLowerCase()) ||
        n.title.trim().toLowerCase() === fmTitle.trim().toLowerCase()
    );

    out.push({
      sourceFilename: file.name,
      title: fmTitle,
      referenceCode,
      step: fmStep,
      tagsText,
      content: body,
      questionTitle: fmQuestionTitle,
      createdLocation: fmCreatedLocation,
      attachmentLayout: fmAttachmentLayout,
      attachments,
      matchedNoteId: matched?.id ?? null,
      collisionMode: matched ? "update" : "create",
    });
  }

  return out;
}

