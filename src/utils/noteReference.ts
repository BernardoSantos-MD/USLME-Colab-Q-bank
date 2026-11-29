import type { USMLEStep } from "../types/qbank";
import { getDatePartsInTimezone } from "./timezone";

const REF_PATTERN_KEY = "usmle_colab_note_ref_pattern_v1";

const LEGACY_DEFAULT_NOTE_REF_PATTERN = "#{TAG}{YYYY}{MM}{DD}{HH}{mm}";
export const DEFAULT_NOTE_REF_PATTERN = "#NOTE{YYYY}{MM}{DD}{HH}{mm}";

export const NOTE_REF_PRESET_PATTERNS = [
  "#NOTE{YYYY}{MM}{DD}{HH}{mm}",
  "NOTE-{YYYY}{MM}{DD}-{HH}{mm}",
  "#{STEP}-{YYYY}{MM}{DD}-{HH}{mm}",
  "#{TAG}{YYYY}{MM}{DD}{HH}{mm}",
] as const;

export function isNoteReferenceCodeToken(
  token: string,
  referenceCode?: string
): boolean {
  const clean = (token || "").trim();
  if (!clean) return false;
  const bare = clean.replace(/^#+/, "").trim();
  if (!bare) return false;
  if (referenceCode && referenceCode.trim()) {
    const bareRef = referenceCode.trim().replace(/^#+/, "").trim();
    if (bareRef && bare.toLowerCase() === bareRef.toLowerCase()) {
      return true;
    }
  }
  // Matches generated reference codes like #NOTE202611281330, #PRO202611221304, NOTE-20261128-1330, #S1-20261128-1330
  if (/^(?:NOTE|[A-Z]{2,5})\d{8,14}$/i.test(bare)) return true;
  if (/^(?:NOTE|S[123]|GEN)-[A-Z0-9-]*\d{6,}$/i.test(bare)) return true;
  return false;
}

export function loadNoteRefPattern(): string {
  if (typeof window === "undefined") return DEFAULT_NOTE_REF_PATTERN;
  try {
    const raw = window.localStorage.getItem(REF_PATTERN_KEY);
    if (!raw || !raw.trim()) return DEFAULT_NOTE_REF_PATTERN;
    const trimmed = raw.trim();
    if (trimmed === LEGACY_DEFAULT_NOTE_REF_PATTERN) {
      window.localStorage.setItem(REF_PATTERN_KEY, DEFAULT_NOTE_REF_PATTERN);
      return DEFAULT_NOTE_REF_PATTERN;
    }
    return trimmed;
  } catch {
    return DEFAULT_NOTE_REF_PATTERN;
  }
}

export function saveNoteRefPattern(pattern: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = pattern.trim() || DEFAULT_NOTE_REF_PATTERN;
    window.localStorage.setItem(REF_PATTERN_KEY, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export function parseTagsList(tagsText: string): string[] {
  return (tagsText || "")
    .split(/[,;]+/)
    .map((t) => t.trim())
    .filter(
      (t, idx, arr) =>
        t.length > 0 &&
        !isNoteReferenceCodeToken(t) &&
        arr.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === idx
    );
}

export function formatTagsList(tags: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim();
    if (!clean || isNoteReferenceCodeToken(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.join(", ");
}

function stepShortCode(step?: USMLEStep | "General" | string): string {
  if (step === "Step 1") return "S1";
  if (step === "Step 2 CK") return "S2";
  if (step === "Step 3") return "S3";
  return "GEN";
}

function normalizeTagToken(tagsText?: string, step?: string, title?: string): string {
  const firstTag = parseTagsList(tagsText || "")[0] || "";
  const source = firstTag || title || step || "NOTE";
  const ascii = source
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return (ascii.slice(0, 3) || "NOT").padEnd(3, "X").slice(0, 3);
}

export function generateNoteReferenceCode(params: {
  pattern?: string;
  tagsText?: string;
  step?: USMLEStep | "General" | string;
  title?: string;
  date?: Date;
  timezone?: string;
}): string {
  const pat = (params.pattern || loadNoteRefPattern()).trim() || DEFAULT_NOTE_REF_PATTERN;
  const p = getDatePartsInTimezone(params.date ?? new Date(), params.timezone);

  const tagCode = normalizeTagToken(params.tagsText, params.step, params.title);
  const stepCode = stepShortCode(params.step);

  return pat
    .replace(/\{TAG\}/gi, tagCode)
    .replace(/\{STEP\}/gi, stepCode)
    .replace(/\{YYYY\}/g, p.year)
    .replace(/\{YY\}/g, p.shortYear)
    .replace(/\{MM\}/g, p.month)
    .replace(/\{DD\}/g, p.day)
    .replace(/\{HH\}/g, p.hour)
    .replace(/\{mm\}/g, p.minute)
    .replace(/\{SS\}/g, p.second);
}

export function generateNoteReference(params?: {
  tag?: string;
  pattern?: string;
  step?: USMLEStep | "General" | string;
  title?: string;
  date?: Date;
  timezone?: string;
}): string {
  return generateNoteReferenceCode({
    pattern: params?.pattern,
    tagsText: params?.tag,
    step: params?.step,
    title: params?.title,
    date: params?.date,
    timezone: params?.timezone,
  });
}
