import { getAccessToken } from "./googleAuth";
import type {
  AutoSyncSnapshot,
  ColabShareBundle,
  CustomPrompt,
  RestorePointPayload,
  UserPreferences,
} from "../types/qbank";
import {
  formatBackupTimestampLabel,
  getConfiguredTimezone,
} from "../utils/timezone";

const DRIVE_FOLDER_NAME = "USLME-Colab-Q-bank";
export const DRIVE_SQLITE_FILENAME = "usmle_qbank_backup.sqlite";
export const DRIVE_CONFIG_FILENAME = "usmle_colab_config.json";
export const DRIVE_BUNDLE_FILENAME = "usmle_colab_bundle.json";
export const DRIVE_AUTOSYNC_FILENAME = "usmle_colab_autosync.json";
export const DRIVE_RP_PREFIX = "usmle_rp_";

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export interface DriveConfigPayload {
  schemaVersion: 1;
  updatedAt: string;
  preferences: Pick<UserPreferences, "uiLang" | "targetLang" | "darkMode"> &
    Partial<
      Pick<
        UserPreferences,
        | "timezone"
        | "defaultNoteAttachmentLayout"
        | "aiProvider"
        | "aiAutoFallback"
        | "aiFallbackOrder"
        | "aiAttachmentLangMode"
      >
    >;
  prompts: Array<Pick<CustomPrompt, "title" | "promptText" | "mode">>;
}

function requireToken(): string {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Google sign-in required for Google Drive sync.");
  }
  return token;
}

async function getOrCreateAppFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!searchRes.ok) {
    throw new Error(`Drive search failed (${searchRes.status}).`);
  }
  const data = (await searchRes.json()) as { files?: { id: string }[] };
  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Could not create Drive folder (${createRes.status}).`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listDriveSyncFiles(): Promise<DriveFileMeta[]> {
  const token = requireToken();
  const folderId = await getOrCreateAppFolder(token);
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=100`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to list Drive files (${res.status}).`);
  }
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files ?? [];
}

async function uploadOrUpdateMultipart(
  token: string,
  folderId: string,
  filename: string,
  mimeType: string,
  blob: Blob,
  existingFileId?: string
): Promise<DriveFileMeta> {
  const metadata = existingFileId
    ? { name: filename, mimeType }
    : { name: filename, mimeType, parents: [folderId] };

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" })
  );
  form.append("file", blob);

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await fetch(url, {
    method: existingFileId ? "PATCH" : "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Drive upload failed (${res.status}): ${errText}`);
  }
  return (await res.json()) as DriveFileMeta;
}

export async function syncBackupToDrive(params: {
  sqliteBlob: Blob;
  config: DriveConfigPayload;
  bundle: ColabShareBundle;
}): Promise<DriveFileMeta[]> {
  const token = requireToken();
  const folderId = await getOrCreateAppFolder(token);
  const existing = await listDriveSyncFiles();

  const findId = (name: string) => existing.find((f) => f.name === name)?.id;

  await uploadOrUpdateMultipart(
    token,
    folderId,
    DRIVE_SQLITE_FILENAME,
    "application/x-sqlite3",
    params.sqliteBlob,
    findId(DRIVE_SQLITE_FILENAME)
  );

  await uploadOrUpdateMultipart(
    token,
    folderId,
    DRIVE_CONFIG_FILENAME,
    "application/json",
    new Blob([JSON.stringify(params.config, null, 2)], {
      type: "application/json",
    }),
    findId(DRIVE_CONFIG_FILENAME)
  );

  await uploadOrUpdateMultipart(
    token,
    folderId,
    DRIVE_BUNDLE_FILENAME,
    "application/json",
    new Blob([JSON.stringify(params.bundle, null, 2)], {
      type: "application/json",
    }),
    findId(DRIVE_BUNDLE_FILENAME)
  );

  return listDriveSyncFiles();
}

export async function uploadRestorePointToDrive(
  snapshot: RestorePointPayload,
  sqliteBlob?: Blob
): Promise<DriveFileMeta[]> {
  const token = requireToken();
  const folderId = await getOrCreateAppFolder(token);
  const stamp = formatBackupTimestampLabel(
    new Date(snapshot.createdAt),
    getConfiguredTimezone()
  );
  const scopeSlug =
    snapshot.domains.length === 4 ? "all" : snapshot.domains.join("-");

  const jsonFilename = `${DRIVE_RP_PREFIX}${stamp}_${scopeSlug}.json`;
  await uploadOrUpdateMultipart(
    token,
    folderId,
    jsonFilename,
    "application/json",
    new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    })
  );

  if (sqliteBlob) {
    const sqliteFilename = `${DRIVE_RP_PREFIX}${stamp}_full.sqlite`;
    await uploadOrUpdateMultipart(
      token,
      folderId,
      sqliteFilename,
      "application/x-sqlite3",
      sqliteBlob
    );
  }

  return listDriveSyncFiles();
}

export async function downloadDriveFileAsBlob(fileId: string): Promise<Blob> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status}).`);
  }
  return res.blob();
}

export async function downloadDriveConfig(
  fileId: string
): Promise<DriveConfigPayload> {
  const blob = await downloadDriveFileAsBlob(fileId);
  const text = await blob.text();
  return JSON.parse(text) as DriveConfigPayload;
}

export async function downloadDriveRestorePoint(
  fileId: string
): Promise<RestorePointPayload> {
  const blob = await downloadDriveFileAsBlob(fileId);
  const text = await blob.text();
  return JSON.parse(text) as RestorePointPayload;
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete Drive file (${res.status}).`);
  }
}

export async function findAutoSyncDriveFile(): Promise<DriveFileMeta | null> {
  const files = await listDriveSyncFiles();
  return files.find((f) => f.name === DRIVE_AUTOSYNC_FILENAME) ?? null;
}

export async function uploadAutoSyncSnapshot(
  snapshot: AutoSyncSnapshot,
  existingFileId?: string
): Promise<DriveFileMeta> {
  const token = requireToken();
  const folderId = await getOrCreateAppFolder(token);
  let targetId = existingFileId;
  if (!targetId) {
    const existing = await findAutoSyncDriveFile();
    targetId = existing?.id;
  }
  return uploadOrUpdateMultipart(
    token,
    folderId,
    DRIVE_AUTOSYNC_FILENAME,
    "application/json",
    new Blob([JSON.stringify(snapshot)], { type: "application/json" }),
    targetId
  );
}

export async function downloadAutoSyncSnapshot(
  fileId: string
): Promise<AutoSyncSnapshot> {
  const blob = await downloadDriveFileAsBlob(fileId);
  const text = await blob.text();
  return JSON.parse(text) as AutoSyncSnapshot;
}
