export interface CachedTranslation {
  translation: string;
  options?: Record<string, string>;
  clinicalNote?: string;
  keyTerms?: { en: string; translated: string }[];
  provider?: string;
  isEdited?: boolean;
  updatedAt: string;
}

const STORAGE_KEY = "usmle_colab_translation_cache_v1";

function readStore(): Record<string, CachedTranslation> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedTranslation>;
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, CachedTranslation>) {
  if (typeof window === "undefined") return;
  try {
    // Keep cache bounded to ~250 entries to avoid quota overflow
    const entries = Object.entries(store);
    if (entries.length > 250) {
      entries.sort((a, b) =>
        (b[1].updatedAt || "").localeCompare(a[1].updatedAt || "")
      );
      store = Object.fromEntries(entries.slice(0, 250));
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function makeKey(questionId: number, targetLang: string): string {
  return `${questionId}:${targetLang}`;
}

export function getCachedTranslation(
  questionId: number,
  targetLang: string
): CachedTranslation | null {
  const store = readStore();
  return store[makeKey(questionId, targetLang)] ?? null;
}

export function setCachedTranslation(
  questionId: number,
  targetLang: string,
  entry: Omit<CachedTranslation, "updatedAt">
): CachedTranslation {
  const store = readStore();
  const full: CachedTranslation = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };
  store[makeKey(questionId, targetLang)] = full;
  writeStore(store);
  return full;
}

export function clearCachedTranslation(
  questionId: number,
  targetLang: string
): void {
  const store = readStore();
  delete store[makeKey(questionId, targetLang)];
  writeStore(store);
}
