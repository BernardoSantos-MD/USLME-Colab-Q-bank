import {
  buildRestorePointSnapshot,
  importColabBundle,
  restoreFromSnapshot,
  setSuspendDbMutationNotify,
} from "../db/sqlite";
import type { AutoSyncSnapshot, RestorePointPayload } from "../types/qbank";
import {
  downloadAutoSyncSnapshot,
  findAutoSyncDriveFile,
  uploadAutoSyncSnapshot,
} from "./driveSync";
import { hasDriveAccessToken } from "./googleAuth";
import { saveLocalRestorePoint } from "../utils/sessionContinuity";

const AUTOSYNC_SETTINGS_KEY = "usmle_colab_autosync_settings_v1";
const DEVICE_ID_KEY = "usmle_colab_device_id_v1";

export interface AutoSyncSettings {
  enabled: boolean;
  autoResolveByTimestamp: boolean;
  lastSyncedHash: string;
  lastSyncedAt: string;
  pendingOfflineChanges: boolean;
  lastError: string;
}

export interface AutoSyncResult {
  status:
    | "skipped_disabled"
    | "skipped_offline"
    | "skipped_no_token"
    | "in_sync"
    | "pushed_initial"
    | "pushed_local"
    | "pulled_remote"
    | "conflict"
    | "resolved_merge"
    | "error";
  localSnapshot?: AutoSyncSnapshot;
  remoteSnapshot?: AutoSyncSnapshot;
  remoteFileId?: string;
  message?: string;
}

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return "dev_browser";
  }
}

export function getAutoSyncSettings(): AutoSyncSettings {
  try {
    const raw = localStorage.getItem(AUTOSYNC_SETTINGS_KEY);
    if (!raw) {
      return {
        enabled: false,
        autoResolveByTimestamp: false,
        lastSyncedHash: "",
        lastSyncedAt: "",
        pendingOfflineChanges: false,
        lastError: "",
      };
    }
    const parsed = JSON.parse(raw) as Partial<AutoSyncSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      autoResolveByTimestamp: Boolean(parsed.autoResolveByTimestamp),
      lastSyncedHash: String(parsed.lastSyncedHash || ""),
      lastSyncedAt: String(parsed.lastSyncedAt || ""),
      pendingOfflineChanges: Boolean(parsed.pendingOfflineChanges),
      lastError: String(parsed.lastError || ""),
    };
  } catch {
    return {
      enabled: false,
      autoResolveByTimestamp: false,
      lastSyncedHash: "",
      lastSyncedAt: "",
      pendingOfflineChanges: false,
      lastError: "",
    };
  }
}

export function saveAutoSyncSettings(
  partial: Partial<AutoSyncSettings>
): AutoSyncSettings {
  const next = { ...getAutoSyncSettings(), ...partial };
  try {
    localStorage.setItem(AUTOSYNC_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function markLocalSyncDirty(): void {
  const cur = getAutoSyncSettings();
  if (!cur.pendingOfflineChanges) {
    saveAutoSyncSettings({ pendingOfflineChanges: true });
  }
}

// Deterministic canonical hash (FNV-1a 64-bit dual hex) independent of key insertion order
function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalStringify(v)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`)
    .join(",")}}`;
}

export function computeCanonicalHash(payload: unknown): string {
  const str = canonicalStringify(payload);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0)
    .toString(16)
    .padStart(8, "0")}_${str.length}`;
}

export async function buildAutoSyncSnapshot(): Promise<AutoSyncSnapshot> {
  const snap = await buildRestorePointSnapshot({
    label: "AutoSync Snapshot",
    trigger: "manual",
    domains: ["questions", "flashcards", "notes", "config"],
  });

  const payload: AutoSyncSnapshot["payload"] = {
    questions: (snap.questions ?? []).sort((a, b) =>
      a.title.localeCompare(b.title)
    ),
    studyNotes: (snap.studyNotes ?? []).sort((a, b) =>
      `${a.title}_${a.referenceCode || ""}`.localeCompare(
        `${b.title}_${b.referenceCode || ""}`
      )
    ),
    noteTemplates: (snap.noteTemplates ?? []).sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    decks: (snap.decks ?? []).sort((a, b) => a.name.localeCompare(b.name)),
    flashcards: (snap.flashcards ?? []).sort((a, b) =>
      a.front.localeCompare(b.front)
    ),
    tagsCatalog: (snap.tagsCatalog ?? []).sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    studyStations: (snap.studyStations ?? []).sort((a, b) =>
      a.code.localeCompare(b.code)
    ),
    studySessions: snap.studySessions ?? [],
    similarityFolders: (snap.similarityFolders ?? []).sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    questionFlashcardRules: (snap.questionFlashcardRules ?? []).sort((a, b) =>
      a.questionTitle.localeCompare(b.questionTitle)
    ),
    contentLinks: snap.contentLinks ?? [],
    savedViews: (snap.savedViews ?? []).sort((a, b) =>
      `${a.entityType}_${a.name}`.localeCompare(`${b.entityType}_${b.name}`)
    ),
    config: snap.config ?? {
      preferences: {
        uiLang: "en",
        targetLang: "pt-BR",
        darkMode: false,
        reviewerName: "",
      },
      prompts: [],
    },
  };

  return {
    schemaVersion: 2,
    app: "USLME-Colab-Q-bank",
    deviceId: getDeviceId(),
    updatedAt: new Date().toISOString(),
    contentHash: computeCanonicalHash(payload),
    payload,
  };
}

export async function applyAutoSyncSnapshot(
  snapshot: AutoSyncSnapshot
): Promise<void> {
  // Always create a local pre-restore safety snapshot before overwriting local state
  const preRestore = await buildRestorePointSnapshot({
    label: "AutoSync Pre-Restore Safety",
    trigger: "pre_restore",
    domains: ["questions", "flashcards", "notes", "config"],
  });
  await saveLocalRestorePoint(preRestore);

  const rp: RestorePointPayload = {
    schemaVersion: 3,
    id: `autosync_${Date.now()}`,
    createdAt: snapshot.updatedAt,
    label: "AutoSync Cloud State",
    trigger: "manual",
    domains: ["questions", "flashcards", "notes", "config"],
    counts: {
      questions: snapshot.payload.questions.length,
      flashcards: snapshot.payload.flashcards.length,
      notes: snapshot.payload.studyNotes.length,
      prompts: snapshot.payload.config.prompts.length,
    },
    tagsCatalog: snapshot.payload.tagsCatalog,
    questions: snapshot.payload.questions,
    studyNotes: snapshot.payload.studyNotes,
    noteTemplates: snapshot.payload.noteTemplates,
    decks: snapshot.payload.decks,
    flashcards: snapshot.payload.flashcards,
    similarityFolders: snapshot.payload.similarityFolders,
    questionFlashcardRules: snapshot.payload.questionFlashcardRules,
    contentLinks: snapshot.payload.contentLinks,
    savedViews: snapshot.payload.savedViews,
    studyStations: snapshot.payload.studyStations,
    studySessions: snapshot.payload.studySessions,
    config: snapshot.payload.config,
  };

  setSuspendDbMutationNotify(true);
  try {
    await restoreFromSnapshot(rp, ["questions", "flashcards", "notes", "config"]);
  } finally {
    setSuspendDbMutationNotify(false);
  }
}

export async function smartMergeAutoSyncSnapshots(
  localSnap: AutoSyncSnapshot,
  remoteSnap: AutoSyncSnapshot,
  remoteFileId?: string
): Promise<AutoSyncSnapshot> {
  setSuspendDbMutationNotify(true);
  try {
    await importColabBundle({
      schemaVersion: 1,
      app: "USLME-Colab-Q-bank",
      exportedAt: new Date().toISOString(),
      tagsCatalog: remoteSnap.payload.tagsCatalog,
      questions: remoteSnap.payload.questions,
      studyNotes: remoteSnap.payload.studyNotes,
      noteTemplates: remoteSnap.payload.noteTemplates,
      decks: remoteSnap.payload.decks,
      flashcards: remoteSnap.payload.flashcards.map((f) => ({
        deckName: f.deckName,
        questionTitle: f.questionTitle,
        sourceExcerpt: f.sourceExcerpt,
        sourceType: f.sourceType,
        cardType: f.cardType,
        front: f.front,
        back: f.back,
        imageWebp: f.imageWebp,
        imageUrl: f.imageUrl,
        imageCitation: f.imageCitation,
        tags: f.tags,
      })),
      prompts: remoteSnap.payload.config.prompts,
    });
  } finally {
    setSuspendDbMutationNotify(false);
  }

  // Also merge any missing studyNotes by title + referenceCode if importColabBundle skipped same title
  const mergedSnap = await buildAutoSyncSnapshot();
  mergedSnap.updatedAt =
    localSnap.updatedAt > remoteSnap.updatedAt
      ? localSnap.updatedAt
      : new Date().toISOString();

  await uploadAutoSyncSnapshot(mergedSnap, remoteFileId);
  saveAutoSyncSettings({
    lastSyncedHash: mergedSnap.contentHash,
    lastSyncedAt: new Date().toISOString(),
    pendingOfflineChanges: false,
    lastError: "",
  });
  return mergedSnap;
}

export async function runAutoSync(options?: {
  force?: boolean;
}): Promise<AutoSyncResult> {
  const settings = getAutoSyncSettings();
  if (!settings.enabled && !options?.force) {
    return { status: "skipped_disabled" };
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    saveAutoSyncSettings({ pendingOfflineChanges: true });
    return { status: "skipped_offline" };
  }
  if (!hasDriveAccessToken()) {
    return { status: "skipped_no_token" };
  }

  try {
    const localSnap = await buildAutoSyncSnapshot();
    const remoteMeta = await findAutoSyncDriveFile();

    // First-ever AutoSync on Drive: push local state
    if (!remoteMeta) {
      await uploadAutoSyncSnapshot(localSnap);
      saveAutoSyncSettings({
        lastSyncedHash: localSnap.contentHash,
        lastSyncedAt: new Date().toISOString(),
        pendingOfflineChanges: false,
        lastError: "",
      });
      return { status: "pushed_initial", localSnapshot: localSnap };
    }

    const remoteSnap = await downloadAutoSyncSnapshot(remoteMeta.id);
    const localHash = localSnap.contentHash;
    const remoteHash = remoteSnap.contentHash;
    const baseHash = settings.lastSyncedHash;

    if (localHash === remoteHash) {
      saveAutoSyncSettings({
        lastSyncedHash: localHash,
        lastSyncedAt: new Date().toISOString(),
        pendingOfflineChanges: false,
        lastError: "",
      });
      return {
        status: "in_sync",
        localSnapshot: localSnap,
        remoteSnapshot: remoteSnap,
      };
    }

    // 3-Way / Base-Hash comparison:
    // Case A: Only local changed since last sync -> Push local
    if (baseHash && remoteHash === baseHash && localHash !== baseHash) {
      await uploadAutoSyncSnapshot(localSnap, remoteMeta.id);
      saveAutoSyncSettings({
        lastSyncedHash: localHash,
        lastSyncedAt: new Date().toISOString(),
        pendingOfflineChanges: false,
        lastError: "",
      });
      return {
        status: "pushed_local",
        localSnapshot: localSnap,
        remoteSnapshot: remoteSnap,
      };
    }

    // Case B: Only remote changed since last sync -> Pull remote
    if (baseHash && localHash === baseHash && remoteHash !== baseHash) {
      await applyAutoSyncSnapshot(remoteSnap);
      saveAutoSyncSettings({
        lastSyncedHash: remoteHash,
        lastSyncedAt: new Date().toISOString(),
        pendingOfflineChanges: false,
        lastError: "",
      });
      return {
        status: "pulled_remote",
        localSnapshot: localSnap,
        remoteSnapshot: remoteSnap,
      };
    }

    // Case C: Both changed or no base hash (first time connecting a 2nd device)
    if (settings.autoResolveByTimestamp) {
      const localTs = Date.parse(localSnap.updatedAt) || 0;
      const remoteTs = Date.parse(remoteSnap.updatedAt) || 0;
      if (localTs >= remoteTs) {
        await uploadAutoSyncSnapshot(localSnap, remoteMeta.id);
        saveAutoSyncSettings({
          lastSyncedHash: localHash,
          lastSyncedAt: new Date().toISOString(),
          pendingOfflineChanges: false,
          lastError: "",
        });
        return {
          status: "pushed_local",
          localSnapshot: localSnap,
          remoteSnapshot: remoteSnap,
        };
      } else {
        await applyAutoSyncSnapshot(remoteSnap);
        saveAutoSyncSettings({
          lastSyncedHash: remoteHash,
          lastSyncedAt: new Date().toISOString(),
          pendingOfflineChanges: false,
          lastError: "",
        });
        return {
          status: "pulled_remote",
          localSnapshot: localSnap,
          remoteSnapshot: remoteSnap,
        };
      }
    }

    return {
      status: "conflict",
      localSnapshot: localSnap,
      remoteSnapshot: remoteSnap,
      remoteFileId: remoteMeta.id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AutoSync failed.";
    saveAutoSyncSettings({ lastError: msg });
    return { status: "error", message: msg };
  }
}

export async function resolveAutoSyncConflict(
  resolution: "keep_local" | "use_cloud" | "merge",
  localSnap: AutoSyncSnapshot,
  remoteSnap: AutoSyncSnapshot,
  remoteFileId?: string
): Promise<AutoSyncResult> {
  if (resolution === "keep_local") {
    await uploadAutoSyncSnapshot(localSnap, remoteFileId);
    saveAutoSyncSettings({
      lastSyncedHash: localSnap.contentHash,
      lastSyncedAt: new Date().toISOString(),
      pendingOfflineChanges: false,
      lastError: "",
    });
    return { status: "pushed_local", localSnapshot: localSnap };
  }

  if (resolution === "use_cloud") {
    await applyAutoSyncSnapshot(remoteSnap);
    saveAutoSyncSettings({
      lastSyncedHash: remoteSnap.contentHash,
      lastSyncedAt: new Date().toISOString(),
      pendingOfflineChanges: false,
      lastError: "",
    });
    return { status: "pulled_remote", remoteSnapshot: remoteSnap };
  }

  const merged = await smartMergeAutoSyncSnapshots(
    localSnap,
    remoteSnap,
    remoteFileId
  );
  return { status: "resolved_merge", localSnapshot: merged };
}
