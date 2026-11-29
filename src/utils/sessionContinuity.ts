import type {
  ErrorReason,
  FlashcardReleaseMode,
  NoteAttachment,
  NoteAttachmentLayout,
  NoteAudioClip,
  NoteImageAttachment,
  QuestionOption,
  RestorePointPayload,
  USMLEStep,
} from "../types/qbank";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "./timezone";

export interface NoteDraft {
  draftId?: number | null;
  editingId: number | null;
  title: string;
  referenceCode: string;
  content: string;
  step: USMLEStep | "General";
  tagsText: string;
  questionId: number | null;
  images: NoteImageAttachment[];
  attachments?: NoteAttachment[];
  coverImageIndex: number;
  audioClips: NoteAudioClip[];
  createdLocation?: string;
  attachmentLayout?: NoteAttachmentLayout;
  updatedAt: string;
}

export interface FlashcardDraft {
  draftId?: number | null;
  editingCardId?: number | null;
  questionId?: number | null;
  deckId: number;
  cardType: "basic" | "cloze";
  front: string;
  back: string;
  imageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
  unlockTrigger?: FlashcardReleaseMode;
  unlockOptionLetter?: string;
  updatedAt: string;
}

export type PersistedAppView =
  | "bank"
  | "register"
  | "blocks"
  | "simulator"
  | "flashcards"
  | "notes"
  | "analytics"
  | "settings";

export interface RegisterQuestionDraft {
  draftId?: number | null;
  editingQuestionId?: number | null;
  tab: "screenshot" | "link" | "manual" | "ai_generate";
  step: USMLEStep;
  title: string;
  titleEdited: boolean;
  clinicalSummary: string;
  stemEn: string;
  stemTranslated: string;
  translatedLang: string;
  labsText: string;
  options: QuestionOption[];
  correctOption: string;
  answerConfirmedByUser: boolean;
  hint: string;
  explanation: string;
  notes: string;
  sourceUrl: string;
  errorReason: ErrorReason;
  selectedTagIds: number[];
  isFlagged: boolean;
  clinicalImageWebp: string | null;
  imageUrl?: string;
  imageCitation?: string;
  rawOcrText: string;
  updatedAt: string;
}

export interface PersistedSessionState {
  view: PersistedAppView;
  activeBlockId: number | null;
  simulatorIndexByBlock: Record<number, number>;
  editingQuestionId: number | null;
  blocksSubTab: "builder" | "history";
  updatedAt: string;
}

const SESSION_KEY = "usmle_colab_session_state_v1";
const DRAFT_KEY = "usmle_colab_register_draft_v1";
const NOTE_DRAFT_KEY = "usmle_colab_note_draft_v1";
const FLASHCARD_DRAFT_KEY = "usmle_colab_flashcard_draft_v1";
const AUTO_DAILY_KEY = "usmle_colab_last_auto_backup_date_v1";

const RP_IDB_NAME = "USMLEColabQBank_RestorePoints";
const RP_IDB_STORE = "snapshots";
const AUDIO_IDB_NAME = "USMLEColabQBank_NoteAudio";
const AUDIO_IDB_STORE = "clips";
const MAX_AUTO_SNAPSHOTS = 10;
const MAX_TOTAL_SNAPSHOTS = 30;

export function loadSessionState(): PersistedSessionState | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSessionState>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      view: parsed.view || "bank",
      activeBlockId:
        typeof parsed.activeBlockId === "number" ? parsed.activeBlockId : null,
      simulatorIndexByBlock:
        parsed.simulatorIndexByBlock &&
        typeof parsed.simulatorIndexByBlock === "object"
          ? parsed.simulatorIndexByBlock
          : {},
      editingQuestionId:
        typeof parsed.editingQuestionId === "number"
          ? parsed.editingQuestionId
          : null,
      blocksSubTab:
        parsed.blocksSubTab === "history" ? "history" : "builder",
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveSessionState(partial: Partial<PersistedSessionState>): void {
  try {
    const prev = loadSessionState() ?? {
      view: "bank" as PersistedAppView,
      activeBlockId: null,
      simulatorIndexByBlock: {},
      editingQuestionId: null,
      blocksSubTab: "builder" as const,
      updatedAt: new Date().toISOString(),
    };
    const next: PersistedSessionState = {
      ...prev,
      ...partial,
      simulatorIndexByBlock: {
        ...prev.simulatorIndexByBlock,
        ...(partial.simulatorIndexByBlock ?? {}),
      },
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRegisterDraft(): RegisterQuestionDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RegisterQuestionDraft;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRegisterDraft(draft: RegisterQuestionDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearRegisterDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function shouldCreateAutoDailyBackup(): boolean {
  try {
    const today = formatDateTimeInTimezone(new Date(), getConfiguredTimezone(), {
      dateOnly: true,
    });
    return localStorage.getItem(AUTO_DAILY_KEY) !== today;
  } catch {
    return false;
  }
}

export function markAutoDailyBackupDone(): void {
  try {
    const today = formatDateTimeInTimezone(new Date(), getConfiguredTimezone(), {
      dateOnly: true,
    });
    localStorage.setItem(AUTO_DAILY_KEY, today);
  } catch {
    // Ignore
  }
}

function openRestoreDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(RP_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RP_IDB_STORE)) {
        db.createObjectStore(RP_IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listLocalRestorePoints(): Promise<RestorePointPayload[]> {
  try {
    const db = await openRestoreDb();
    const items = await new Promise<RestorePointPayload[]>((resolve, reject) => {
      const tx = db.transaction(RP_IDB_STORE, "readonly");
      const store = tx.objectStore(RP_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () =>
        resolve((req.result as RestorePointPayload[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function saveLocalRestorePoint(
  payload: RestorePointPayload
): Promise<void> {
  try {
    const db = await openRestoreDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RP_IDB_STORE, "readwrite");
      const store = tx.objectStore(RP_IDB_STORE);
      const req = store.put(payload);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    // Prune old automatic snapshots cleanly
    const all = await listLocalRestorePoints();
    const autos = all.filter((item) => item.trigger !== "manual");
    const toDelete: string[] = [];
    if (autos.length > MAX_AUTO_SNAPSHOTS) {
      for (const old of autos.slice(MAX_AUTO_SNAPSHOTS)) {
        toDelete.push(old.id);
      }
    }
    if (all.length - toDelete.length > MAX_TOTAL_SNAPSHOTS) {
      for (const extra of all.slice(MAX_TOTAL_SNAPSHOTS)) {
        if (!toDelete.includes(extra.id)) toDelete.push(extra.id);
      }
    }
    for (const id of toDelete) {
      await deleteLocalRestorePoint(id);
    }
  } catch (err) {
    console.warn("Could not save local restore point:", err);
  }
}

export async function deleteLocalRestorePoint(id: string): Promise<void> {
  try {
    const db = await openRestoreDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RP_IDB_STORE, "readwrite");
      const store = tx.objectStore(RP_IDB_STORE);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export async function deleteLocalRestorePoints(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  try {
    const db = await openRestoreDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RP_IDB_STORE, "readwrite");
      const store = tx.objectStore(RP_IDB_STORE);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return ids.length;
  } catch {
    return 0;
  }
}

export async function clearLocalRestorePoints(
  mode: "auto_only" | "all"
): Promise<number> {
  const all = await listLocalRestorePoints();
  const targets =
    mode === "auto_only"
      ? all.filter((item) => item.trigger !== "manual")
      : all;
  return deleteLocalRestorePoints(targets.map((item) => item.id));
}

export function loadNoteDraft(): NoteDraft | null {
  try {
    const raw = localStorage.getItem(NOTE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NoteDraft;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveNoteDraft(draft: NoteDraft): void {
  try {
    localStorage.setItem(NOTE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearNoteDraft(): void {
  try {
    localStorage.removeItem(NOTE_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function loadFlashcardDraft(): FlashcardDraft | null {
  try {
    const raw = localStorage.getItem(FLASHCARD_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FlashcardDraft;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveFlashcardDraft(draft: FlashcardDraft): void {
  try {
    localStorage.setItem(FLASHCARD_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearFlashcardDraft(): void {
  try {
    localStorage.removeItem(FLASHCARD_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUDIO_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_IDB_STORE)) {
        db.createObjectStore(AUDIO_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveNoteAudioBlob(id: string, blob: Blob): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_IDB_STORE, "readwrite");
    const store = tx.objectStore(AUDIO_IDB_STORE);
    const req = store.put(blob, id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getNoteAudioBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(AUDIO_IDB_STORE, "readonly");
      const store = tx.objectStore(AUDIO_IDB_STORE);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteNoteAudioBlob(id: string): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_IDB_STORE, "readwrite");
      const store = tx.objectStore(AUDIO_IDB_STORE);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

/**
 * Safe WebKit/Safari-compatible Blob -> Base64 encoder using arrayBuffer() + chunked btoa().
 * Avoids FileReader.readAsDataURL(), which throws "The string did not match the expected pattern."
 * on Safari/iOS WebKit for recorded audio blobs with complex MIME parameters.
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function sanitizeAudioMimeType(raw?: string): string {
  const base = (raw || "").split(";")[0].trim().toLowerCase();
  if (!base) return "audio/mp4";
  if (base === "audio/x-m4a" || base === "audio/m4a" || base === "video/mp4") {
    return "audio/mp4";
  }
  if (base === "audio/x-wav") return "audio/wav";
  if (base === "video/webm") return "audio/webm";
  return base;
}

export function pickSupportedAudioRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  const isAppleWebKit =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent || "") &&
    !/Chrome|CriOS|Edg|Firefox/i.test(navigator.userAgent || "");

  const candidates = isAppleWebKit
    ? ["audio/mp4", "audio/aac", "audio/webm;codecs=opus", "audio/webm"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Try next candidate
    }
  }
  return undefined;
}

export function sanitizeExternalHttpUrl(raw: string): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export interface ParsedVideoEmbed {
  provider: "youtube" | "vimeo" | "link";
  embedUrl: string | null;
  thumbnailUrl: string | null;
  timestampLabel: string;
}

export function parseVideoEmbedInfo(rawUrl: string): ParsedVideoEmbed {
  const cleanUrl = sanitizeExternalHttpUrl(rawUrl);
  if (!cleanUrl) {
    return { provider: "link", embedUrl: null, thumbnailUrl: null, timestampLabel: "" };
  }
  try {
    const u = new URL(cleanUrl);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();

    // YouTube
    if (host === "youtu.be" || host.endsWith("youtube.com")) {
      let videoId = "";
      if (host === "youtu.be") {
        videoId = u.pathname.replace(/^\//, "").split("/")[0] || "";
      } else if (u.pathname.startsWith("/shorts/")) {
        videoId = u.pathname.split("/")[2] || "";
      } else if (u.pathname.startsWith("/embed/")) {
        videoId = u.pathname.split("/")[2] || "";
      } else {
        videoId = u.searchParams.get("v") || "";
      }

      if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
        const rawT = u.searchParams.get("t") || u.searchParams.get("start") || "";
        const sec = parseInt(rawT.replace(/[^\d]/g, ""), 10);
        const startParam = Number.isFinite(sec) && sec > 0 ? `?start=${sec}` : "";
        const mm = Number.isFinite(sec) && sec > 0 ? Math.floor(sec / 60) : 0;
        const ss = Number.isFinite(sec) && sec > 0 ? sec % 60 : 0;
        const timestampLabel =
          Number.isFinite(sec) && sec > 0
            ? `${mm}:${String(ss).padStart(2, "0")}`
            : "";
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube.com/embed/${videoId}${startParam}`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          timestampLabel,
        };
      }
    }

    // Vimeo
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const match = u.pathname.match(/\/(?:video\/)?(\d{5,15})/);
      if (match?.[1]) {
        return {
          provider: "vimeo",
          embedUrl: `https://player.vimeo.com/video/${match[1]}`,
          thumbnailUrl: null,
          timestampLabel: "",
        };
      }
    }
  } catch {
    // Fallback below
  }

  return { provider: "link", embedUrl: null, thumbnailUrl: null, timestampLabel: "" };
}
