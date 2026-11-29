import initSqlJs, { type Database } from "sql.js";
import type {
  AnalyticsData,
  AnalyticsPeriodMetrics,
  AnalyticsPeriodPreset,
  Block,
  BlockFilters,
  BlockItem,
  BlockMode,
  ChatMessage,
  ColabShareBundle,
  CollectionEntityType,
  CollectionViewMode,
  ContentEntityType,
  CustomPrompt,
  DifficultyFeedback,
  ErrorReason,
  Flashcard,
  FlashcardDeck,
  FlashcardReleaseMode,
  FlashcardUnlockStatus,
  FolderColorToken,
  FolderMatchMode,
  FolderScope,
  NoteAttachment,
  NoteAttachmentKind,
  NoteAttachmentLayout,
  NoteAttachmentProvider,
  NoteAudioClip,
  NoteImageAttachment,
  NoteTemplate,
  PromptMode,
  Question,
  QuestionOption,
  RestoreDomain,
  RestorePointPayload,
  StudyActivityView,
  StudyCheckinMethod,
  StudyNote,
  StudyPhase,
  StudySession,
  StudyStation,
  Tag,
  TagCategory,
  TagWithUsage,
  TargetTranslationLanguage,
  UILanguage,
  USMLEStep,
  UserPreferences,
} from "../types/qbank";
import { createInitialFsrsState } from "../utils/fsrs";
import {
  detectDeviceTimezone,
  setConfiguredTimezone,
} from "../utils/timezone";
import {
  LEGACY_TAG_REMAP,
  OFFICIAL_USMLE_TAGS,
} from "../utils/usmleTaxonomy";
import { isNoteReferenceCodeToken } from "../utils/noteReference";

const IDB_NAME = "USMLEColabQBank_SQLite";
const IDB_STORE = "database";
const IDB_KEY = "main_db_v2";

let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;
let suspendMutationNotify = false;
const mutationListeners = new Set<() => void>();

export function subscribeDbMutations(cb: () => void): () => void {
  mutationListeners.add(cb);
  return () => {
    mutationListeners.delete(cb);
  };
}

export function setSuspendDbMutationNotify(suspend: boolean): void {
  suspendMutationNotify = suspend;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSavedBytes(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () =>
        resolve(req.result ? new Uint8Array(req.result) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function saveBytesToIdb(bytes: Uint8Array): Promise<void> {
  try {
    const idb = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(bytes, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB persist warning:", err);
  }
}

export async function persistDb(): Promise<void> {
  if (!dbInstance) return;
  const data = dbInstance.export();
  await saveBytesToIdb(data);
  if (!suspendMutationNotify) {
    for (const cb of mutationListeners) {
      cb();
    }
  }
}

function tryAlter(db: Database, sql: string) {
  try {
    db.run(sql);
  } catch {
    // Column already exists
  }
}

function createSchema(db: Database) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      clinical_summary TEXT DEFAULT '',
      step TEXT NOT NULL,
      stem_en TEXT NOT NULL,
      stem_pt TEXT DEFAULT '',
      translated_lang TEXT DEFAULT 'pt-BR',
      labs_text TEXT DEFAULT '',
      options_json TEXT NOT NULL,
      correct_option TEXT NOT NULL,
      hint TEXT DEFAULT '',
      explanation TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      source_url TEXT DEFAULT '',
      clinical_image_webp TEXT,
      image_url TEXT DEFAULT '',
      image_citation TEXT DEFAULT '',
      error_reason TEXT DEFAULT '',
      is_flagged INTEGER DEFAULT 0,
      rating INTEGER DEFAULT 0,
      difficulty_feedback TEXT DEFAULT '',
      review_comment TEXT DEFAULT '',
      last_reviewed_by TEXT DEFAULT '',
      last_reviewed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'system'
    );

    CREATE TABLE IF NOT EXISTS question_tags (
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (question_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      total_questions INTEGER NOT NULL,
      time_limit_sec INTEGER NOT NULL,
      time_elapsed_sec INTEGER DEFAULT 0,
      filters_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS block_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_id INTEGER NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      selected_option TEXT,
      is_correct INTEGER,
      is_flagged INTEGER DEFAULT 0,
      hint_used INTEGER DEFAULT 0,
      struck_options_json TEXT DEFAULT '[]',
      time_spent_sec INTEGER DEFAULT 0,
      answered_at TEXT,
      UNIQUE(block_id, position)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS decks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deck_id INTEGER NOT NULL DEFAULT 1 REFERENCES decks(id) ON DELETE CASCADE,
      question_id INTEGER REFERENCES questions(id) ON DELETE SET NULL,
      source_excerpt TEXT DEFAULT '',
      source_type TEXT NOT NULL DEFAULT 'question',
      card_type TEXT NOT NULL DEFAULT 'basic',
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      image_webp TEXT,
      image_url TEXT DEFAULT '',
      image_citation TEXT DEFAULT '',
      fsrs_state_json TEXT NOT NULL,
      due_date TEXT NOT NULL,
      reps INTEGER DEFAULT 0,
      lapses INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'general',
      is_default INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_preferences (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER REFERENCES questions(id) ON DELETE SET NULL,
      reference_code TEXT DEFAULT '',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      step TEXT NOT NULL DEFAULT 'General',
      tags_text TEXT DEFAULT '',
      image_webp TEXT,
      image_url TEXT DEFAULT '',
      image_citation TEXT DEFAULT '',
      images_json TEXT DEFAULT '[]',
      cover_image_index INTEGER DEFAULT 0,
      audio_clips_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS note_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'Clinical',
      content TEXT NOT NULL,
      default_tags TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcard_tags (
      flashcard_id INTEGER NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (flashcard_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS study_note_tags (
      note_id INTEGER NOT NULL REFERENCES study_notes(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (note_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS study_stations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      default_activity TEXT NOT NULL DEFAULT 'general',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      station_id INTEGER REFERENCES study_stations(id) ON DELETE SET NULL,
      station_label TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'button',
      activity_view TEXT NOT NULL DEFAULT 'general',
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      target_id INTEGER,
      title_preview TEXT DEFAULT '',
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      autosaved_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_drafts_entity_status
      ON drafts(entity_type, status, updated_at DESC);

    CREATE TABLE IF NOT EXISTS similarity_folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      scope TEXT NOT NULL DEFAULT 'both',
      phase TEXT NOT NULL DEFAULT 'consolidation',
      color_token TEXT NOT NULL DEFAULT 'sky',
      icon_name TEXT NOT NULL DEFAULT 'Folder',
      cover_image_webp TEXT,
      cover_image_url TEXT DEFAULT '',
      match_mode TEXT NOT NULL DEFAULT 'any_tag',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS similarity_folder_tags (
      folder_id INTEGER NOT NULL REFERENCES similarity_folders(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (folder_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS similarity_folder_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folder_id INTEGER NOT NULL REFERENCES similarity_folders(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      pin_mode TEXT NOT NULL DEFAULT 'include',
      created_at TEXT NOT NULL,
      UNIQUE (folder_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS note_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id INTEGER NOT NULL REFERENCES study_notes(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'image',
      title TEXT DEFAULT '',
      description TEXT DEFAULT '',
      source_citation TEXT DEFAULT '',
      media_webp TEXT,
      media_url TEXT DEFAULT '',
      external_provider TEXT DEFAULT '',
      timestamp_label TEXT DEFAULT '',
      mime_type TEXT DEFAULT '',
      is_cover INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS content_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL,
      source_id INTEGER NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      relation_kind TEXT NOT NULL DEFAULT 'citation',
      context_label TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE (source_type, source_id, target_type, target_id, relation_kind)
    );

    CREATE TABLE IF NOT EXISTS question_flashcard_rules (
      question_id INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
      release_mode TEXT NOT NULL DEFAULT 'immediate',
      max_cards_to_release INTEGER NOT NULL DEFAULT 0,
      selected_flashcard_ids_json TEXT NOT NULL DEFAULT '[]',
      option_card_map_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      name TEXT NOT NULL,
      view_mode TEXT NOT NULL DEFAULT 'cards',
      group_by TEXT NOT NULL DEFAULT 'none',
      sort_by TEXT NOT NULL DEFAULT 'updated_desc',
      sort_dir TEXT NOT NULL DEFAULT 'desc',
      visible_columns_json TEXT NOT NULL DEFAULT '[]',
      filters_json TEXT NOT NULL DEFAULT '{}',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations if loading an older .sqlite backup
  tryAlter(db, "ALTER TABLE questions ADD COLUMN translated_lang TEXT DEFAULT 'pt-BR'");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN hint TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN rating INTEGER DEFAULT 0");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN difficulty_feedback TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN review_comment TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN last_reviewed_by TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN last_reviewed_at TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN image_url TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN image_citation TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE questions ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0");
  tryAlter(db, "ALTER TABLE block_items ADD COLUMN hint_used INTEGER DEFAULT 0");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN deck_id INTEGER NOT NULL DEFAULT 1");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN image_url TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN image_citation TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN unlock_status TEXT NOT NULL DEFAULT 'unlocked'");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN unlock_trigger TEXT NOT NULL DEFAULT 'immediate'");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN unlock_option_letter TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN unlocked_at TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE flashcards ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN image_webp TEXT");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN image_url TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN image_citation TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN reference_code TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN images_json TEXT DEFAULT '[]'");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN cover_image_index INTEGER DEFAULT 0");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN audio_clips_json TEXT DEFAULT '[]'");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN created_location TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE study_notes ADD COLUMN attachment_layout TEXT DEFAULT 'below'");
  tryAlter(db, "ALTER TABLE note_attachments ADD COLUMN comments TEXT DEFAULT ''");
  tryAlter(db, "ALTER TABLE blocks ADD COLUMN folder_id INTEGER REFERENCES similarity_folders(id) ON DELETE SET NULL");
  tryAlter(db, "ALTER TABLE blocks ADD COLUMN study_phase TEXT DEFAULT 'custom'");
  tryAlter(db, "ALTER TABLE blocks ADD COLUMN session_id INTEGER REFERENCES study_sessions(id) ON DELETE SET NULL");
  tryAlter(db, "ALTER TABLE study_sessions ADD COLUMN folder_id INTEGER REFERENCES similarity_folders(id) ON DELETE SET NULL");
  tryAlter(db, "ALTER TABLE study_sessions ADD COLUMN block_id INTEGER REFERENCES blocks(id) ON DELETE SET NULL");
  tryAlter(db, "ALTER TABLE study_sessions ADD COLUMN goal_questions INTEGER DEFAULT 0");

  // One-time non-destructive migration to the official 39 USMLE Subjects & Systems taxonomy
  const migRow = db.exec(
    "SELECT value FROM app_preferences WHERE key = 'usmle_taxonomy_v2_migrated'"
  );
  if (!migRow[0]?.values?.length) {
    applyOfficialUsmleTagsInDb(db);
    db.run(
      "INSERT OR REPLACE INTO app_preferences (key, value) VALUES ('usmle_taxonomy_v2_migrated', 'true')"
    );
  }

  // Ensure default deck exists
  db.run(
    "INSERT OR IGNORE INTO decks (id, name, description, created_at) VALUES (1, 'USMLE High-Yield', 'Default collaborative USMLE deck', ?)",
    [new Date().toISOString()]
  );

  // Ensure default prompts exist if empty
  const promptCount = Number(
    db.exec("SELECT COUNT(*) FROM prompts")[0]?.values[0]?.[0] ?? 0
  );
  if (promptCount === 0) {
    seedDefaultPrompts(db);
  }

  // Ensure default note templates exist if empty
  const tplCount = Number(
    db.exec("SELECT COUNT(*) FROM note_templates")[0]?.values[0]?.[0] ?? 0
  );
  if (tplCount === 0) {
    const nowIso = new Date().toISOString();
    const defaultTemplates: Array<[string, string, string, string]> = [
      [
        "Clinical Vignette High-Yield",
        "Clinical",
        `## Core Concept / Diagnosis\n- **Classic Presentation:** \n- **Pathophysiology:** \n\n### Key Vignette Clues\n- \n\n### Option Traps & Differentials\n| Condition | Distinguishing Feature | Management |\n|---|---|---|\n| Primary Dx | | |\n| Look-alike | | |`,
        "High-Yield, Clinical",
      ],
      [
        "Pharmacology Rapid Sheet",
        "Pharmacology",
        `## Drug / Class Summary\n- **Mechanism of Action:** \n- **Clinical Indications:** \n\n### Adverse Effects & Contraindications\n- **Major Toxicity:** \n- **Contraindications:** \n\n> **Board Pearl:** `,
        "Pharmacology, Mechanism",
      ],
      [
        "Error Log & Root Cause",
        "Review",
        `## Why I Missed This\n- [ ] Knowledge gap\n- [ ] Misread vignette clue\n- [ ] Last-second switch\n\n### One-Line Rule to Remember\n> `,
        "Error-Log, Review",
      ],
    ];
    for (const [name, category, content, defaultTags] of defaultTemplates) {
      db.run(
        "INSERT OR IGNORE INTO note_templates (name, category, content, default_tags, created_at) VALUES (?, ?, ?, ?, ?)",
        [name, category, content, defaultTags, nowIso]
      );
    }
  }

  // Ensure default study check-in stations exist if empty
  const stationCount = Number(
    db.exec("SELECT COUNT(*) FROM study_stations")[0]?.values[0]?.[0] ?? 0
  );
  if (stationCount === 0) {
    const nowIso = new Date().toISOString();
    const defaultStations: Array<[string, string, StudyActivityView]> = [
      ["DESK-HOME", "Home Study Desk", "general"],
      ["LIB-MED", "Medical Library", "blocks"],
      ["HOSP-CALL", "Call Room / Rounds", "flashcards"],
    ];
    for (const [code, label, activity] of defaultStations) {
      db.run(
        "INSERT OR IGNORE INTO study_stations (code, label, default_activity, created_at) VALUES (?, ?, ?, ?)",
        [code, label, activity, nowIso]
      );
    }
  }

  // Backfill study_note_tags from legacy tags_text for existing notes
  const unlinkedNotes = db.exec(
    `SELECT n.id, n.tags_text FROM study_notes n
     WHERE TRIM(COALESCE(n.tags_text, '')) != ''
       AND NOT EXISTS (SELECT 1 FROM study_note_tags snt WHERE snt.note_id = n.id)`
  );
  for (const row of unlinkedNotes[0]?.values ?? []) {
    const noteId = Number(row[0]);
    const tagsText = String(row[1] ?? "");
    const names = tagsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const tName of names) {
      db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, 'custom')", [
        tName,
      ]);
      const tRes = db.exec(
        "SELECT id FROM tags WHERE LOWER(name) = LOWER(?)",
        [tName]
      );
      const tId = Number(tRes[0]?.values[0]?.[0] ?? 0);
      if (tId) {
        db.run(
          "INSERT OR IGNORE INTO study_note_tags (note_id, tag_id) VALUES (?, ?)",
          [noteId, tId]
        );
      }
    }
  }

  // Backfill note_attachments from legacy images_json if note has no attachments yet
  const notesForAtt = db.exec(
    `SELECT n.id, n.images_json, n.image_webp, n.image_url, n.image_citation, n.cover_image_index
     FROM study_notes n
     WHERE NOT EXISTS (SELECT 1 FROM note_attachments na WHERE na.note_id = n.id)`
  );
  const backfillNow = new Date().toISOString();
  for (const row of notesForAtt[0]?.values ?? []) {
    const noteId = Number(row[0]);
    const imgs = parseNoteImages(
      row[1] ? String(row[1]) : "[]",
      row[2] ? String(row[2]) : null,
      String(row[3] ?? ""),
      String(row[4] ?? "")
    );
    const coverIdx = Number(row[5] ?? 0);
    imgs.forEach((im, idx) => {
      db.run(
        `INSERT INTO note_attachments (note_id, kind, title, description, source_citation, media_webp, media_url, external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at)
         VALUES (?, 'image', ?, ?, ?, ?, ?, '', '', 'image/webp', ?, ?, ?)`,
        [
          noteId,
          im.title || "",
          im.description || im.caption || "",
          im.sourceCitation || im.imageCitation || "",
          im.imageWebp ?? null,
          im.imageUrl || "",
          idx === coverIdx ? 1 : 0,
          idx,
          backfillNow,
        ]
      );
    });
  }

  // One-time migration of legacy shadow localStorage custom note tags -> SQLite tags SSOT
  if (typeof window !== "undefined") {
    try {
      const legacyCustomTagsRaw = window.localStorage.getItem("usmle_colab_custom_note_tags_v1");
      if (legacyCustomTagsRaw) {
        const parsed = JSON.parse(legacyCustomTagsRaw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string" && item.trim()) {
              const clean = item.trim();
              const exists = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [clean]);
              if (!exists[0]?.values.length) {
                db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, 'custom')", [clean]);
              }
            }
          }
        }
        window.localStorage.removeItem("usmle_colab_custom_note_tags_v1");
      }

      // Migrate legacy single-slot localStorage drafts into SQLite drafts table
      const legacyKeys: Array<{ key: string; entityType: "question" | "note" | "flashcard" }> = [
        { key: "usmle_colab_register_draft_v1", entityType: "question" },
        { key: "usmle_colab_note_draft_v1", entityType: "note" },
        { key: "usmle_colab_flashcard_draft_v1", entityType: "flashcard" },
      ];
      for (const lk of legacyKeys) {
        const rawDraft = window.localStorage.getItem(lk.key);
        if (rawDraft) {
          try {
            const parsed = JSON.parse(rawDraft) as Record<string, unknown>;
            const preview = String(parsed.title || parsed.front || parsed.stemEn || "").trim().slice(0, 80);
            const targetId = typeof parsed.editingId === "number"
              ? parsed.editingId
              : typeof parsed.editingCardId === "number"
              ? parsed.editingCardId
              : null;
            const existingDraft = db.exec(
              "SELECT id FROM drafts WHERE entity_type = ? AND status = 'active' LIMIT 1",
              [lk.entityType]
            );
            if (!existingDraft[0]?.values.length) {
              db.run(
                `INSERT INTO drafts (entity_type, target_id, title_preview, payload_json, status, autosaved_at, created_at, updated_at)
                 VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
                [
                  lk.entityType,
                  targetId,
                  preview,
                  rawDraft,
                  String(parsed.updatedAt || backfillNow),
                  backfillNow,
                  backfillNow,
                ]
              );
            }
            window.localStorage.removeItem(lk.key);
          } catch {
            window.localStorage.removeItem(lk.key);
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
}

function seedDefaultPrompts(db: Database) {
  const now = new Date().toISOString();
  const defaults: Array<[string, string, PromptMode]> = [
    [
      "Concept Summary",
      "Provide a high-yield summary of the core concepts needed to solve this question.",
      "concepts",
    ],
    [
      "Socratic Tutor",
      "Help me understand the underlying topic step by step without giving away the answer.",
      "socratic",
    ],
    [
      "Analyze Distractors",
      "Explain why each incorrect option is wrong here and what clinical change would make it correct.",
      "distractors",
    ],
    [
      "Differential Matrix",
      "Create a comparative table of look-alike differential diagnoses for this clinical vignette.",
      "differentials",
    ],
  ];

  for (const [title, promptText, mode] of defaults) {
    db.run(
      "INSERT INTO prompts (title, prompt_text, mode, is_default, created_at) VALUES (?, ?, ?, 1, ?)",
      [title, promptText, mode, now]
    );
  }
}

function applyOfficialUsmleTagsInDb(db: Database): void {
  // 1. Seed all 39 official Subjects & Systems
  for (const t of OFFICIAL_USMLE_TAGS) {
    db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
      t.name,
      t.category,
    ]);
    db.run("UPDATE tags SET category = ? WHERE LOWER(name) = LOWER(?)", [
      t.category,
      t.name,
    ]);
  }

  // 2. Non-destructively remap legacy starter tags onto canonical tag IDs
  for (const [legacyName, canonical] of Object.entries(LEGACY_TAG_REMAP)) {
    const oldRes = db.exec("SELECT id FROM tags WHERE name = ?", [legacyName]);
    const oldId = Number(oldRes[0]?.values[0]?.[0] ?? 0);
    if (!oldId) continue;
    const newRes = db.exec("SELECT id FROM tags WHERE name = ?", [
      canonical.name,
    ]);
    const newId = Number(newRes[0]?.values[0]?.[0] ?? 0);
    if (!newId || newId === oldId) continue;

    db.run(
      "INSERT OR IGNORE INTO question_tags (question_id, tag_id) SELECT question_id, ? FROM question_tags WHERE tag_id = ?",
      [newId, oldId]
    );
    db.run(
      "INSERT OR IGNORE INTO flashcard_tags (flashcard_id, tag_id) SELECT flashcard_id, ? FROM flashcard_tags WHERE tag_id = ?",
      [newId, oldId]
    );
    db.run(
      "INSERT OR IGNORE INTO study_note_tags (note_id, tag_id) SELECT note_id, ? FROM study_note_tags WHERE tag_id = ?",
      [newId, oldId]
    );
    db.run(
      "INSERT OR IGNORE INTO similarity_folder_tags (folder_id, tag_id) SELECT folder_id, ? FROM similarity_folder_tags WHERE tag_id = ?",
      [newId, oldId]
    );
    db.run("DELETE FROM tags WHERE id = ?", [oldId]);
  }

  // Remove legacy Internal Medicine only if it has zero associations
  const imRes = db.exec("SELECT id FROM tags WHERE name = 'Internal Medicine'");
  const imId = Number(imRes[0]?.values[0]?.[0] ?? 0);
  if (imId) {
    const usedCnt = Number(
      db.exec(
        `SELECT (
          (SELECT COUNT(*) FROM question_tags WHERE tag_id = ?) +
          (SELECT COUNT(*) FROM flashcard_tags WHERE tag_id = ?) +
          (SELECT COUNT(*) FROM study_note_tags WHERE tag_id = ?)
        )`,
        [imId, imId, imId]
      )[0]?.values[0]?.[0] ?? 0
    );
    if (usedCnt === 0) {
      db.run("DELETE FROM tags WHERE id = ?", [imId]);
    }
  }
}

export async function syncOfficialUsmleTags(): Promise<void> {
  const db = await getDb();
  applyOfficialUsmleTagsInDb(db);
  await persistDb();
}

function seedDemoData(db: Database) {
  applyOfficialUsmleTagsInDb(db);

  const tagMap = new Map<string, number>();
  const tagRows = db.exec("SELECT id, name FROM tags");
  if (tagRows[0]) {
    for (const row of tagRows[0].values) {
      tagMap.set(String(row[1]), Number(row[0]));
    }
  }

  const sampleQuestions = [
    {
      title: "USMLE Step 1 (2026-11-12, 09:15)",
      clinicalSummary:
        "NSAID + ACE inhibitor nephrotoxicity (afferent vs efferent arteriole)",
      step: "Step 1",
      stemEn:
        "A 68-year-old man with hypertension and osteoarthritis comes to the emergency department due to 2 days of decreased urine output and generalized weakness. Medications include lisinopril, hydrochlorothiazide, and high-dose ibuprofen started 5 days ago for knee pain. Blood pressure is 142/86 mm Hg, pulse is 78/min. Physical examination shows mild bilateral lower extremity edema. Serum creatinine is 3.4 mg/dL (baseline 1.0 mg/dL). Which of the following best explains the acute decline in glomerular filtration rate?",
      stemTranslated:
        "Homem de 68 anos com hipertensão e osteoartrite chega ao pronto-socorro por diminuição do débito urinário e fraqueza há 2 dias. Usa lisinopril, hidroclorotiazida e ibuprofeno em alta dose iniciado há 5 dias para dor no joelho. PA 142/86 mmHg, FC 78 bpm. Creatinina sérica 3,4 mg/dL (basal 1,0). O que explica a queda aguda da TFG?",
      translatedLang: "pt-BR",
      labsText:
        "Sodium: 136 mEq/L\nPotassium: 5.9 mEq/L\nBUN: 44 mg/dL\nCreatinine: 3.4 mg/dL\nFractional excretion of sodium (FENa): 0.6%",
      options: [
        {
          letter: "A",
          text: "Afferent arteriolar vasoconstriction combined with efferent arteriolar dilation",
          explanation:
            "NSAIDs block COX-mediated prostaglandin vasodilation of the afferent arteriole (causing constriction), while ACE inhibitors block Angiotensin II-mediated efferent arteriolar tone (causing dilation). Together, glomerular capillary hydrostatic pressure drops sharply.",
        },
        {
          letter: "B",
          text: "Efferent arteriolar vasoconstriction combined with afferent arteriolar dilation",
          explanation:
            "This would increase intraglomerular hydrostatic pressure and filtration fraction rather than decreasing GFR.",
        },
        {
          letter: "C",
          text: "Immune complex deposition along the glomerular basement membrane",
          explanation:
            "Immune-complex glomerulonephritis presents with hematuria, RBC casts, or nephrotic proteinuria rather than an acute prerenal decline (FENa 0.6%) right after starting ibuprofen.",
        },
        {
          letter: "D",
          text: "Direct osmotic tubular necrosis of the proximal convoluted tubule",
          explanation:
            "Osmotic nephrosis is typically caused by mannitol, IVIG sucrose stabilizers, or radiocontrast—not NSAID + ACEi therapy.",
        },
        {
          letter: "E",
          text: "Increased oncotic pressure within Bowman's space",
          explanation:
            "Bowman's space normally contains minimal protein; oncotic pressure inside Bowman's space is negligible and not increased by NSAIDs.",
        },
      ],
      correctOption: "A",
      hint: "Focus on how prostaglandins regulate the afferent arteriole and how angiotensin II maintains tone in the efferent arteriole.",
      explanation:
        "NSAIDs (ibuprofen) inhibit COX, reducing prostaglandin-mediated vasodilation of the afferent arteriole (causing afferent vasoconstriction). ACE inhibitors (lisinopril) block Angiotensin II, causing efferent arteriolar dilation. Together with diuretic-induced volume depletion ('triple whammy'), glomerular capillary hydrostatic pressure drops sharply, precipitating prerenal acute kidney injury.",
      notes:
        "Triple Whammy: NSAID (afferent constriction) + ACEi/ARB (efferent dilation) + Diuretic (volume depletion). FENa < 1% supports initial prerenal physiology.",
      sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/",
      errorReason: "",
      isFlagged: 1,
      tags: ["Renal, Urinary Systems & Electrolytes", "Pharmacology", "Pathophysiology"],
      createdAt: "2026-11-12T09:15:00.000Z",
    },
    {
      title: "USMLE Step 1 (2026-11-14, 14:40)",
      clinicalSummary:
        "Hypertrophic Cardiomyopathy (HCM) murmur with Valsalva maneuver",
      step: "Step 1",
      stemEn:
        "A 21-year-old collegiate basketball player is evaluated after experiencing a brief syncopal episode during practice. Cardiac auscultation reveals a harsh systolic crescendo-decrescendo murmur best heard at the left lower sternal border. When the patient performs a Valsalva maneuver, the murmur increases in intensity. Which of the following pathophysiologic mechanisms is most directly responsible for this auscultatory finding?",
      stemTranslated:
        "Jogador universitário de basquete de 21 anos avaliado após síncope breve durante treino. Ausculta revela sopro sistólico rude em crescendo-decrescendo no bordo esternal inferior esquerdo. Durante a manobra de Valsalva, o sopro aumenta de intensidade. Qual mecanismo fisiopatológico explica esse achado?",
      translatedLang: "pt-BR",
      labsText:
        "ECG: Left ventricular hypertrophy with deep narrow Q waves in lateral leads",
      options: [
        {
          letter: "A",
          text: "Increased left ventricular preload dilating the outflow tract",
          explanation:
            "Increased preload (e.g., squatting or passive leg raise) actually widens the LVOT and decreases the HCM murmur intensity.",
        },
        {
          letter: "B",
          text: "Decreased venous return reducing left ventricular cavity volume",
          explanation:
            "Valsalva increases intrathoracic pressure, lowering venous return and LV end-diastolic volume. This brings the hypertrophied septum closer to the anterior mitral leaflet, worsening dynamic LVOT obstruction.",
        },
        {
          letter: "C",
          text: "Increased afterload delaying aortic valve closure",
          explanation:
            "Increased afterload (e.g., handgrip) opposes LV ejection, increases LV volume, and diminishes the HCM murmur.",
        },
        {
          letter: "D",
          text: "Elevated pulmonary vascular resistance augmenting right-to-left shunting",
          explanation:
            "This mechanism explains worsening cyanosis in Tetralogy of Fallot, not the left lower sternal border murmur of HCM.",
        },
        {
          letter: "E",
          text: "Enhanced vagal tone prolonging diastolic filling time",
          explanation:
            "Longer diastolic filling increases LV volume, which reduces rather than augments LVOT obstruction in HCM.",
        },
      ],
      correctOption: "B",
      hint: "Think about what Valsalva does to intrathoracic pressure, venous return, and the distance between the interventricular septum and anterior mitral leaflet.",
      explanation:
        "In Hypertrophic Cardiomyopathy (HCM), Valsalva decreases preload (venous return), shrinking the left ventricular cavity. This brings the hypertrophied interventricular septum closer to the anterior mitral leaflet (SAM), worsening dynamic LVOT obstruction and increasing murmur intensity.",
      notes:
        "High-yield rule: almost ALL murmurs decrease with Valsalva (lower preload) EXCEPT Hypertrophic Cardiomyopathy (HOCM) and Mitral Valve Prolapse (MVP).",
      sourceUrl: "",
      errorReason: "Leitura apressada",
      isFlagged: 0,
      tags: ["Cardiovascular System", "Pathophysiology"],
      createdAt: "2026-11-14T14:40:00.000Z",
    },
    {
      title: "USMLE Step 2 CK (2026-11-16, 11:05)",
      clinicalSummary: "Thyroid Storm — exact sequence of drug administration",
      step: "Step 2 CK",
      stemEn:
        "A 34-year-old woman with poorly controlled Graves disease is brought to the emergency department 12 hours after an emergency appendectomy with fever, agitation, and palpitations. Temperature is 39.8°C (103.6°F), blood pressure is 154/68 mm Hg, and pulse is 152/min and irregularly irregular. Examination reveals diaphoresis, exophthalmos, and a diffuse nontender goiter. Intravenous fluids and propranolol are initiated. Which of the following should be administered next before initiating iodine therapy?",
      stemTranslated:
        "Mulher de 34 anos com doença de Graves mal controlada chega 12h após apendicectomia com febre (39,8°C), agitação e palpitações. PA 154/68, FC 152 irregularmente irregular. Diaforese, exoftalmia e bócio difuso. Iniciados fluidos EV e propranolol. O que deve ser administrado antes da terapia com iodo?",
      translatedLang: "pt-BR",
      labsText:
        "TSH: < 0.01 µU/mL\nFree T4: 5.8 ng/dL (normal 0.8–1.8)\nECG: Atrial fibrillation with rapid ventricular response",
      options: [
        { letter: "A", text: "Levothyroxine" },
        { letter: "B", text: "Propylthiouracil (PTU)" },
        { letter: "C", text: "Radioactive iodine (131-I)" },
        { letter: "D", text: "Amiodarone" },
        { letter: "E", text: "Immediate subtotal thyroidectomy" },
      ],
      correctOption: "B",
      hint: "Giving iodine before blocking thyroid peroxidase can fuel new hormone synthesis (Jod-Basedow phenomenon).",
      explanation:
        "In thyroid storm, the classic sequence ('Beta-blocker -> PTU -> Potassium iodide -> Glucocorticoid') requires blocking new hormone synthesis with PTU at least 1 hour BEFORE giving iodine (Lugol solution / SSKI).",
      notes:
        "PTU > Methimazole in thyroid storm because PTU also blocks peripheral T4 -> T3 conversion.",
      sourceUrl: "",
      errorReason: "",
      isFlagged: 0,
      tags: ["Endocrine, Diabetes & Metabolism", "Pharmacology", "Physiology"],
      createdAt: "2026-11-16T11:05:00.000Z",
    },
    {
      title: "USMLE Step 1 (2026-11-17, 19:20)",
      clinicalSummary:
        "Allergic Bronchopulmonary Aspergillosis (ABPA) in severe asthma",
      step: "Step 1",
      stemEn:
        "A 29-year-old man with a history of severe persistent asthma presents with worsening cough productive of brownish mucus plugs and low-grade fever over 3 weeks. Chest CT reveals central bronchiectasis. Laboratory studies show peripheral eosinophilia (1,400/mm3) and markedly elevated total serum IgE (1,850 IU/mL). Skin prick testing is positive for Aspergillus fumigatus. What is the primary immunologic mechanism driving this patient's airway remodeling?",
      stemTranslated:
        "Homem de 29 anos com asma grave persistente apresenta tosse produtiva com tampões mucosos acastanhados e febrícula há 3 semanas. TC de tórax: bronquiectasias centrais. Eosinofilia periférica e IgE total 1.850 UI/mL. Prick test positivo para Aspergillus fumigatus. Qual mecanismo imunológico primário?",
      translatedLang: "pt-BR",
      labsText: "WBC: 11,200/mm3 (14% eosinophils)\nTotal IgE: 1,850 IU/mL",
      options: [
        {
          letter: "A",
          text: "Type I and Type III hypersensitivity reactions to colonizing fungal antigens",
        },
        {
          letter: "B",
          text: "Angioinvasive fungal hyphae causing hemorrhagic pulmonary infarction",
        },
        {
          letter: "C",
          text: "Type IV granulomatous necrosis mediated by Th1 CD4+ T cells",
        },
        {
          letter: "D",
          text: "Autoantibodies directed against type IV collagen in alveolar basement membrane",
        },
        {
          letter: "E",
          text: "Complement-mediated lysis of bronchial epithelial cilia",
        },
      ],
      correctOption: "A",
      hint: "Notice the combination of markedly elevated IgE + eosinophilia (immediate reaction) and immune-complex bronchiectasis.",
      explanation:
        "Allergic bronchopulmonary aspergillosis (ABPA) occurs in patients with asthma or cystic fibrosis. Colonization by Aspergillus triggers IgE-mediated (Type I) eosinophilic inflammation and immune complex (Type III) damage leading to central bronchiectasis.",
      notes:
        "Brownish mucus plugs + Asthma/CF + Central bronchiectasis + IgE > 1000 = ABPA. Tx: Systemic steroids + Itraconazole.",
      sourceUrl: "",
      errorReason: "Falta de conhecimento",
      isFlagged: 1,
      tags: ["Pulmonary & Critical Care", "Microbiology", "Immunology"],
      createdAt: "2026-11-17T19:20:00.000Z",
    },
    {
      title: "USMLE Step 2 CK (2026-11-18, 08:50)",
      clinicalSummary: "Acute Bacterial Meningitis — empiric therapy > 50 yo",
      step: "Step 2 CK",
      stemEn:
        "A 64-year-old man is brought to the emergency department with fever, severe headache, neck stiffness, and confusion for 10 hours. Temperature is 39.2°C, BP is 110/70 mm Hg, pulse is 108/min. Fundoscopic examination shows no papilledema and he has no focal neurologic deficits. Blood cultures are drawn. Which of the following is the most appropriate immediate empiric regimen?",
      stemTranslated:
        "Homem de 64 anos chega ao PS com febre, cefaleia intensa, rigidez de nuca e confusão há 10h. T 39,2°C, sem papiledema nem déficit focal. Hemoculturas colhidas. Qual esquema empírico imediato mais adequado?",
      translatedLang: "pt-BR",
      labsText:
        "CSF planned after initial stabilization (no contraindication to LP)",
      options: [
        { letter: "A", text: "Ceftriaxone plus vancomycin alone" },
        {
          letter: "B",
          text: "Ceftriaxone, vancomycin, ampicillin, and dexamethasone",
        },
        { letter: "C", text: "Acyclovir and ceftriaxone" },
        { letter: "D", text: "Meropenem plus gentamicin" },
        { letter: "E", text: "Wait for CSF Gram stain before giving antibiotics" },
      ],
      correctOption: "B",
      hint: "Pay close attention to the patient's age (> 50 years old) and which additional organism must be covered.",
      explanation:
        "For patients > 50 years old (or immunocompromised) with suspected acute bacterial meningitis, empiric therapy must cover S. pneumoniae (vancomycin + ceftriaxone), N. meningitidis (ceftriaxone), and Listeria monocytogenes (ampicillin). Dexamethasone is given with or before the first antibiotic dose.",
      notes:
        "Age > 50 or immunocompromised: add AMPICILLIN for Listeria monocytogenes.",
      sourceUrl: "",
      errorReason: "Troca na última hora",
      isFlagged: 0,
      tags: ["Nervous System", "Infectious Diseases", "Pharmacology"],
      createdAt: "2026-11-18T08:50:00.000Z",
    },
    {
      title: "USMLE Step 1 (2026-11-19, 21:10)",
      clinicalSummary: "Tumor Lysis Syndrome electrolyte profile",
      step: "Step 1",
      stemEn:
        "A 14-year-old boy with newly diagnosed Burkitt lymphoma develops acute oliguria, muscle cramps, and peaked T waves on ECG 36 hours after initiating combination chemotherapy. Which of the following sets of serum electrolyte abnormalities is most consistent with this complication?",
      stemTranslated:
        "Menino de 14 anos com linfoma de Burkitt recém-diagnosticado desenvolve oligúria aguda, câimbras e ondas T apiculadas no ECG 36h após iniciar quimioterapia. Qual perfil eletrolítico é mais consistente?",
      translatedLang: "pt-BR",
      labsText: "ECG: Peaked T waves and widened QRS complexes",
      options: [
        {
          letter: "A",
          text: "Hyperkalemia, hyperphosphatemia, hypocalcemia, hyperuricemia",
        },
        {
          letter: "B",
          text: "Hypokalemia, hypophosphatemia, hypercalcemia, hyperuricemia",
        },
        {
          letter: "C",
          text: "Hyperkalemia, hypophosphatemia, hypercalcemia, hypouricemia",
        },
        {
          letter: "D",
          text: "Hyponatremia, hyperkalemia, metabolic alkalosis, hypouricemia",
        },
        {
          letter: "E",
          text: "Hypercalcemia, hyperphosphatemia, hypokalemia, hyperuricemia",
        },
      ],
      correctOption: "A",
      hint: "Intracellular ions spill into blood, and excess phosphate binds serum calcium (explaining the muscle cramps).",
      explanation:
        "Tumor lysis syndrome releases intracellular K+, PO4^3-, and nucleic acids (metabolized to uric acid). Excess phosphate precipitates with serum calcium, causing secondary hypocalcemia.",
      notes:
        "Everything goes UP in Tumor Lysis Syndrome (K+, PO4-, Uric Acid) EXCEPT Calcium (which drops!).",
      sourceUrl: "",
      errorReason: "",
      isFlagged: 0,
      tags: ["Hematology & Oncology", "Renal, Urinary Systems & Electrolytes", "Pathophysiology"],
      createdAt: "2026-11-19T21:10:00.000Z",
    },
  ];

  const qIds: number[] = [];
  for (const q of sampleQuestions) {
    db.run(
      `INSERT INTO questions (
        title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
        options_json, correct_option, hint, explanation, notes, source_url,
        clinical_image_webp, error_reason, is_flagged, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      [
        q.title,
        q.clinicalSummary,
        q.step,
        q.stemEn,
        q.stemTranslated,
        q.translatedLang,
        q.labsText,
        JSON.stringify(q.options),
        q.correctOption,
        q.hint,
        q.explanation,
        q.notes,
        q.sourceUrl,
        q.errorReason,
        q.isFlagged,
        q.createdAt,
      ]
    );
    const idRes = db.exec("SELECT last_insert_rowid()");
    const qId = Number(idRes[0].values[0][0]);
    qIds.push(qId);

    for (const tagName of q.tags) {
      const tid = tagMap.get(tagName);
      if (tid) {
        db.run(
          "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)",
          [qId, tid]
        );
      }
    }
  }

  // Seed 2 historical completed blocks
  const block1Filters: BlockFilters = {
    step: "Step 1",
    tagIds: [],
    status: "all",
    errorReason: "ALL",
    search: "",
  };
  db.run(
    `INSERT INTO blocks (name, mode, status, total_questions, time_limit_sec, time_elapsed_sec, filters_json, created_at, completed_at)
     VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, ?)`,
    [
      "Block #01 — Step 1 Base (Renal & Cardio)",
      "tutor",
      3,
      270,
      215,
      JSON.stringify(block1Filters),
      "2026-11-15T10:00:00.000Z",
      "2026-11-15T10:04:00.000Z",
    ]
  );
  const b1Id = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 1, 'A', 1, 1, 0, '["C","E"]', 68, '2026-11-15T10:01:08.000Z')`,
    [b1Id, qIds[0]]
  );
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 2, 'A', 0, 0, 1, '[]', 82, '2026-11-15T10:02:30.000Z')`,
    [b1Id, qIds[1]]
  );
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 3, 'B', 0, 1, 0, '["D"]', 65, '2026-11-15T10:03:35.000Z')`,
    [b1Id, qIds[3]]
  );

  db.run(
    `INSERT INTO blocks (name, mode, status, total_questions, time_limit_sec, time_elapsed_sec, filters_json, created_at, completed_at)
     VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, ?)`,
    [
      "Block #02 — Mixed Review Step 1 & 2 CK",
      "timed",
      4,
      360,
      290,
      JSON.stringify({ ...block1Filters, step: "ALL" }),
      "2026-11-18T16:00:00.000Z",
      "2026-11-18T16:05:00.000Z",
    ]
  );
  const b2Id = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 1, 'B', 1, 0, 0, '["A"]', 58, '2026-11-18T16:01:00.000Z')`,
    [b2Id, qIds[2]]
  );
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 2, 'A', 0, 0, 0, '[]', 79, '2026-11-18T16:02:19.000Z')`,
    [b2Id, qIds[4]]
  );
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 3, 'A', 1, 0, 0, '["B","C"]', 64, '2026-11-18T16:03:23.000Z')`,
    [b2Id, qIds[5]]
  );
  db.run(
    `INSERT INTO block_items (block_id, question_id, position, selected_option, is_correct, is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at)
     VALUES (?, ?, 4, 'B', 1, 0, 0, '[]', 89, '2026-11-18T16:04:52.000Z')`,
    [b2Id, qIds[1]]
  );

  // Seed 2 decks + 4 flashcards
  db.run(
    "INSERT OR IGNORE INTO decks (id, name, description, created_at) VALUES (2, 'Pharmacology & Pathophys', 'High-yield mechanisms & drug interactions', ?)",
    [new Date().toISOString()]
  );

  const nowIso = new Date(Date.now() - 3600 * 1000).toISOString();
  const sampleCards = [
    {
      deckId: 2,
      questionId: qIds[0],
      sourceExcerpt:
        "ibuprofen + lisinopril -> afferent vasoconstriction + efferent dilation",
      sourceType: "question",
      cardType: "cloze",
      front:
        "In 'Triple Whammy' AKI, NSAIDs cause {{c1::afferent arteriolar vasoconstriction}} while ACE inhibitors cause {{c2::efferent arteriolar dilation}}.",
      back: "Sharply reduces glomerular capillary hydrostatic pressure -> prerenal AKI (FENa < 1%).",
    },
    {
      deckId: 1,
      questionId: qIds[1],
      sourceExcerpt: "Valsalva maneuver increases murmur intensity in HCM",
      sourceType: "question",
      cardType: "basic",
      front:
        "Which 2 cardiac murmurs INCREASE in intensity during the Valsalva maneuver?",
      back: "1. Hypertrophic Cardiomyopathy (HOCM)\n2. Mitral Valve Prolapse (MVP — click/murmur moves earlier into systole).",
    },
    {
      deckId: 2,
      questionId: qIds[2],
      sourceExcerpt: "administer PTU before iodine therapy in thyroid storm",
      sourceType: "chat",
      cardType: "cloze",
      front:
        "In thyroid storm, administer {{c1::Propylthiouracil (PTU)}} at least 1 hour BEFORE {{c2::iodine (Lugol/SSKI)}} to prevent the {{c3::Jod-Basedow}} effect.",
      back: "PTU also inhibits peripheral T4 -> T3 conversion.",
    },
    {
      deckId: 1,
      questionId: qIds[5],
      sourceExcerpt:
        "Hyperkalemia, hyperphosphatemia, hypocalcemia, hyperuricemia",
      sourceType: "notes",
      cardType: "basic",
      front: "Why does HYPOCALCEMIA occur in Tumor Lysis Syndrome?",
      back: "Excess intracellular phosphate released from lysed tumor cells binds serum calcium (calcium-phosphate precipitation).",
    },
  ];

  for (const c of sampleCards) {
    db.run(
      `INSERT INTO flashcards (deck_id, question_id, source_excerpt, source_type, card_type, front, back, image_webp, fsrs_state_json, due_date, reps, lapses, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 0, 0, ?)`,
      [
        c.deckId,
        c.questionId,
        c.sourceExcerpt,
        c.sourceType,
        c.cardType,
        c.front,
        c.back,
        createInitialFsrsState(),
        nowIso,
        nowIso,
      ]
    );
  }
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await initSqlJs({
      locateFile: () => "/sql-wasm.wasm",
      useOldExtensionFunctions: false,
    });

    const savedBytes = await loadSavedBytes();
    let db: Database;

    if (savedBytes && savedBytes.length > 0) {
      db = new SQL.Database(savedBytes);
      createSchema(db);
    } else {
      db = new SQL.Database();
      createSchema(db);
      seedDemoData(db);
      await saveBytesToIdb(db.export());
    }

    dbInstance = db;
    return db;
  })();

  return initPromise;
}

// Preferences (UI language defaults to English 'en')
export async function getPreferences(): Promise<UserPreferences> {
  const db = await getDb();
  const res = db.exec("SELECT key, value FROM app_preferences");
  const map = new Map<string, string>();
  for (const row of res[0]?.values ?? []) {
    map.set(String(row[0]), String(row[1]));
  }
  const rawAccess = map.get("accessMode");
  const rawAutosave = map.get("autosaveDrafts");
  const storedTz = map.get("timezone");
  const effectiveTz = setConfiguredTimezone(storedTz || detectDeviceTimezone());
  const rawLayout = map.get("defaultNoteAttachmentLayout") as
    | NoteAttachmentLayout
    | undefined;
  const rawAiProvider = map.get("aiProvider");
  const aiProvider: UserPreferences["aiProvider"] =
    rawAiProvider === "gemini" ||
    rawAiProvider === "openai" ||
    rawAiProvider === "claude"
      ? rawAiProvider
      : "auto";
  const rawAiAutoFallback = map.get("aiAutoFallback");
  const rawFallbackOrder = (map.get("aiFallbackOrder") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(
      (s): s is "gemini" | "openai" | "claude" =>
        s === "gemini" || s === "openai" || s === "claude"
    );
  const defaultOrder: Array<"gemini" | "openai" | "claude"> = [
    "gemini",
    "openai",
    "claude",
  ];
  const aiFallbackOrder: Array<"gemini" | "openai" | "claude"> =
    rawFallbackOrder.length > 0
      ? [
          ...Array.from(new Set(rawFallbackOrder)),
          ...defaultOrder.filter((p) => !rawFallbackOrder.includes(p)),
        ]
      : defaultOrder;
  const rawAttachLang = map.get("aiAttachmentLangMode");
  const aiAttachmentLangMode: UserPreferences["aiAttachmentLangMode"] =
    rawAttachLang === "target" ? "target" : "en";

  return {
    uiLang: (map.get("uiLang") as UILanguage) || "en",
    targetLang: (map.get("targetLang") as TargetTranslationLanguage) || "pt-BR",
    darkMode: map.get("darkMode") === "true",
    accessMode: rawAccess === "google" ? "google" : "anonymous",
    reviewerName: map.get("reviewerName") || "",
    timezone: effectiveTz,
    defaultNoteAttachmentLayout:
      rawLayout === "grid" ||
      rawLayout === "list_right" ||
      rawLayout === "list_left"
        ? rawLayout
        : "below",
    aiProvider,
    aiAutoFallback:
      rawAiAutoFallback === undefined ? true : rawAiAutoFallback !== "false",
    aiFallbackOrder,
    aiAttachmentLangMode,
    autosaveDrafts: rawAutosave === undefined ? true : rawAutosave !== "false",
    defaultFlashcardReleaseMode:
      (map.get("defaultFlashcardReleaseMode") as FlashcardReleaseMode) ||
      "immediate",
    activeStudyPhase:
      (map.get("activeStudyPhase") as StudyPhase) || "consolidation",
    viewPrefsQuestionsJson: map.get("viewPrefsQuestionsJson") || "",
    viewPrefsFlashcardsJson: map.get("viewPrefsFlashcardsJson") || "",
    viewPrefsNotesJson: map.get("viewPrefsNotesJson") || "",
  };
}

export async function savePreferences(
  partial: Partial<UserPreferences>
): Promise<UserPreferences> {
  const db = await getDb();
  if (partial.timezone !== undefined) {
    partial = {
      ...partial,
      timezone: setConfiguredTimezone(partial.timezone),
    };
  }
  const entries = Object.entries(partial);
  for (const [k, v] of entries) {
    if (v !== undefined) {
      const serialized = Array.isArray(v) ? v.join(",") : String(v);
      db.run(
        "INSERT OR REPLACE INTO app_preferences (key, value) VALUES (?, ?)",
        [k, serialized]
      );
    }
  }
  await persistDb();
  return getPreferences();
}

// Custom Prompts CRUD
export async function getAllPrompts(): Promise<CustomPrompt[]> {
  const db = await getDb();
  const res = db.exec(
    "SELECT id, title, prompt_text, mode, is_default, created_at FROM prompts ORDER BY id ASC"
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    title: String(r[1]),
    promptText: String(r[2]),
    mode: String(r[3]) as PromptMode,
    isDefault: Boolean(r[4]),
    createdAt: String(r[5]),
  }));
}

export async function saveCustomPrompt(input: {
  id?: number;
  title: string;
  promptText: string;
  mode: PromptMode;
}): Promise<CustomPrompt[]> {
  const db = await getDb();
  const now = new Date().toISOString();
  if (input.id) {
    db.run(
      "UPDATE prompts SET title = ?, prompt_text = ?, mode = ? WHERE id = ?",
      [input.title.trim(), input.promptText.trim(), input.mode, input.id]
    );
  } else {
    db.run(
      "INSERT INTO prompts (title, prompt_text, mode, is_default, created_at) VALUES (?, ?, ?, 0, ?)",
      [input.title.trim(), input.promptText.trim(), input.mode, now]
    );
  }
  await persistDb();
  return getAllPrompts();
}

export async function deleteCustomPrompt(id: number): Promise<CustomPrompt[]> {
  const db = await getDb();
  db.run("DELETE FROM prompts WHERE id = ?", [id]);
  await persistDb();
  return getAllPrompts();
}

// Flashcard Decks CRUD
export async function getAllDecks(): Promise<FlashcardDeck[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const res = db.exec(
    `SELECT d.id, d.name, d.description, d.created_at,
            (SELECT COUNT(*) FROM flashcards f WHERE f.deck_id = d.id) as card_count,
            (SELECT COUNT(*) FROM flashcards f WHERE f.deck_id = d.id AND COALESCE(f.unlock_status, 'unlocked') = 'unlocked' AND f.due_date <= ?) as due_count
     FROM decks d
     ORDER BY d.id ASC`,
    [nowIso]
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    name: String(r[1]),
    description: String(r[2] ?? ""),
    createdAt: String(r[3]),
    cardCount: Number(r[4] ?? 0),
    dueCount: Number(r[5] ?? 0),
  }));
}

export async function createDeck(
  name: string,
  description = ""
): Promise<FlashcardDeck[]> {
  const db = await getDb();
  db.run(
    "INSERT OR IGNORE INTO decks (name, description, created_at) VALUES (?, ?, ?)",
    [name.trim(), description.trim(), new Date().toISOString()]
  );
  await persistDb();
  return getAllDecks();
}

export async function renameDeck(
  id: number,
  name: string,
  description = ""
): Promise<FlashcardDeck[]> {
  const db = await getDb();
  db.run("UPDATE decks SET name = ?, description = ? WHERE id = ?", [
    name.trim(),
    description.trim(),
    id,
  ]);
  await persistDb();
  return getAllDecks();
}

export async function deleteDeck(id: number): Promise<FlashcardDeck[]> {
  const db = await getDb();
  if (id === 1) {
    throw new Error("Default deck cannot be deleted.");
  }
  db.run("DELETE FROM decks WHERE id = ?", [id]);
  await persistDb();
  return getAllDecks();
}

function mapQuestionRow(db: Database, row: unknown[]): Question {
  const id = Number(row[0]);
  const tagRes = db.exec(
    `SELECT t.id, t.name, t.category FROM tags t
     INNER JOIN question_tags qt ON qt.tag_id = t.id
     WHERE qt.question_id = ?
     ORDER BY t.category, t.name`,
    [id]
  );
  const tags: Tag[] = (tagRes[0]?.values ?? []).map((t) => ({
    id: Number(t[0]),
    name: String(t[1]),
    category: String(t[2]) as TagCategory,
  }));

  const attemptRes = db.exec(
    `SELECT is_correct, hint_used FROM block_items
     WHERE question_id = ? AND answered_at IS NOT NULL
     ORDER BY answered_at DESC`,
    [id]
  );
  const attempts = attemptRes[0]?.values ?? [];
  const lastAttemptCorrect =
    attempts.length > 0 && attempts[0][0] !== null
      ? Number(attempts[0][0])
      : null;

  const hintRes = db.exec(
    "SELECT COUNT(*) FROM block_items WHERE question_id = ? AND hint_used = 1",
    [id]
  );
  const hintUsedCount = Number(hintRes[0]?.values[0]?.[0] ?? 0);

  let options: QuestionOption[] = [];
  try {
    options = JSON.parse(String(row[8])) as QuestionOption[];
  } catch {
    options = [];
  }

  return {
    id,
    title: String(row[1]),
    clinicalSummary: String(row[2] ?? ""),
    step: String(row[3]) as USMLEStep,
    stemEn: String(row[4]),
    stemTranslated: String(row[5] ?? ""),
    translatedLang: String(row[6] ?? "pt-BR"),
    labsText: String(row[7] ?? ""),
    options,
    correctOption: String(row[9]),
    hint: String(row[10] ?? ""),
    explanation: String(row[11] ?? ""),
    notes: String(row[12] ?? ""),
    sourceUrl: String(row[13] ?? ""),
    clinicalImageWebp: row[14] ? String(row[14]) : null,
    imageUrl: String(row[23] ?? ""),
    imageCitation: String(row[24] ?? ""),
    errorReason: String(row[15] ?? "") as ErrorReason,
    isFlagged: Boolean(row[16]),
    rating: Number(row[17] ?? 0),
    difficultyFeedback: String(row[18] ?? "") as DifficultyFeedback,
    reviewComment: String(row[19] ?? ""),
    lastReviewedBy: String(row[20] ?? ""),
    lastReviewedAt: String(row[21] ?? ""),
    createdAt: String(row[22]),
    isPinned: Boolean(row[25]),
    tags,
    lastAttemptCorrect,
    attemptCount: attempts.length,
    hintUsedCount,
  };
}

export async function getAllTags(): Promise<Tag[]> {
  const db = await getDb();
  const res = db.exec(
    "SELECT id, name, category FROM tags ORDER BY category, name"
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    name: String(r[1]),
    category: String(r[2]) as TagCategory,
  }));
}

export async function createTag(
  name: string,
  category: TagCategory = "custom"
): Promise<Tag> {
  const db = await getDb();
  const trimmed = name.trim();
  const existing = db.exec(
    "SELECT id, name, category FROM tags WHERE LOWER(name) = LOWER(?)",
    [trimmed]
  );
  if (!existing[0]?.values.length) {
    db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
      trimmed,
      category,
    ]);
  }
  const res = db.exec(
    "SELECT id, name, category FROM tags WHERE LOWER(name) = LOWER(?)",
    [trimmed]
  );
  await persistDb();
  const r = res[0].values[0];
  return {
    id: Number(r[0]),
    name: String(r[1]),
    category: String(r[2]) as TagCategory,
  };
}

export async function getTagsWithUsageCounts(): Promise<TagWithUsage[]> {
  const db = await getDb();
  const res = db.exec(`
    SELECT t.id, t.name, t.category,
           (SELECT COUNT(*) FROM question_tags qt WHERE qt.tag_id = t.id) as q_cnt,
           (SELECT COUNT(*) FROM flashcard_tags ft WHERE ft.tag_id = t.id) as f_cnt,
           (SELECT COUNT(*) FROM study_note_tags nt WHERE nt.tag_id = t.id) as n_cnt
    FROM tags t
    ORDER BY t.category, t.name
  `);
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    name: String(r[1]),
    category: String(r[2]) as TagCategory,
    questionCount: Number(r[3] ?? 0),
    flashcardCount: Number(r[4] ?? 0),
    noteCount: Number(r[5] ?? 0),
  }));
}

function rewriteCommaTagList(
  raw: string,
  oldName: string,
  newName: string | null
): string {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  const seen = new Set<string>();
  const oldLower = oldName.trim().toLowerCase();
  for (const p of parts) {
    const val = p.toLowerCase() === oldLower ? newName : p;
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out.join(", ");
}

export async function updateTag(
  id: number,
  name: string,
  category: TagCategory
): Promise<Tag> {
  const db = await getDb();
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Tag name cannot be empty.");
  }
  const prevRes = db.exec("SELECT name FROM tags WHERE id = ?", [id]);
  const oldName = String(prevRes[0]?.values[0]?.[0] ?? "");

  const dupRes = db.exec(
    "SELECT id FROM tags WHERE LOWER(name) = LOWER(?) AND id != ?",
    [trimmed, id]
  );
  if (dupRes[0]?.values.length) {
    throw new Error(`Tag "${trimmed}" already exists.`);
  }

  db.run("UPDATE tags SET name = ?, category = ? WHERE id = ?", [
    trimmed,
    category,
    id,
  ]);

  if (oldName && oldName !== trimmed) {
    const notesRes = db.exec("SELECT id, tags_text FROM study_notes");
    for (const r of notesRes[0]?.values ?? []) {
      const noteId = Number(r[0]);
      const raw = String(r[1] ?? "");
      const updated = rewriteCommaTagList(raw, oldName, trimmed);
      if (updated !== raw) {
        db.run("UPDATE study_notes SET tags_text = ? WHERE id = ?", [
          updated,
          noteId,
        ]);
      }
    }
    const tplRes = db.exec("SELECT id, default_tags FROM note_templates");
    for (const r of tplRes[0]?.values ?? []) {
      const tplId = Number(r[0]);
      const raw = String(r[1] ?? "");
      const updated = rewriteCommaTagList(raw, oldName, trimmed);
      if (updated !== raw) {
        db.run("UPDATE note_templates SET default_tags = ? WHERE id = ?", [
          updated,
          tplId,
        ]);
      }
    }
    const draftsRes = db.exec("SELECT id, payload_json FROM drafts WHERE entity_type = 'note'");
    for (const r of draftsRes[0]?.values ?? []) {
      const dId = Number(r[0]);
      try {
        const parsed = JSON.parse(String(r[1] ?? "{}")) as { tagsText?: string };
        if (typeof parsed.tagsText === "string") {
          const updated = rewriteCommaTagList(parsed.tagsText, oldName, trimmed);
          if (updated !== parsed.tagsText) {
            parsed.tagsText = updated;
            db.run("UPDATE drafts SET payload_json = ? WHERE id = ?", [
              JSON.stringify(parsed),
              dId,
            ]);
          }
        }
      } catch {
        // Ignore malformed draft payload
      }
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("usmle_colab_custom_note_tags_v1");
    } catch {
      // Ignore
    }
  }

  await persistDb();
  return { id, name: trimmed, category };
}

export async function deleteTag(id: number): Promise<void> {
  const db = await getDb();
  const prevRes = db.exec("SELECT name FROM tags WHERE id = ?", [id]);
  const oldName = String(prevRes[0]?.values[0]?.[0] ?? "");
  db.run("DELETE FROM tags WHERE id = ?", [id]);

  if (oldName) {
    const notesRes = db.exec("SELECT id, tags_text FROM study_notes");
    for (const r of notesRes[0]?.values ?? []) {
      const noteId = Number(r[0]);
      const raw = String(r[1] ?? "");
      const updated = rewriteCommaTagList(raw, oldName, null);
      if (updated !== raw) {
        db.run("UPDATE study_notes SET tags_text = ? WHERE id = ?", [
          updated,
          noteId,
        ]);
      }
    }
    const tplRes = db.exec("SELECT id, default_tags FROM note_templates");
    for (const r of tplRes[0]?.values ?? []) {
      const tplId = Number(r[0]);
      const raw = String(r[1] ?? "");
      const updated = rewriteCommaTagList(raw, oldName, null);
      if (updated !== raw) {
        db.run("UPDATE note_templates SET default_tags = ? WHERE id = ?", [
          updated,
          tplId,
        ]);
      }
    }
    const draftsRes = db.exec("SELECT id, payload_json FROM drafts WHERE entity_type IN ('note', 'question', 'flashcard')");
    for (const r of draftsRes[0]?.values ?? []) {
      const dId = Number(r[0]);
      try {
        const parsed = JSON.parse(String(r[1] ?? "{}")) as {
          tagsText?: string;
          selectedTagIds?: number[];
          tagIds?: number[];
        };
        let changed = false;
        if (typeof parsed.tagsText === "string") {
          const updated = rewriteCommaTagList(parsed.tagsText, oldName, null);
          if (updated !== parsed.tagsText) {
            parsed.tagsText = updated;
            changed = true;
          }
        }
        if (Array.isArray(parsed.selectedTagIds) && parsed.selectedTagIds.includes(id)) {
          parsed.selectedTagIds = parsed.selectedTagIds.filter((tid) => tid !== id);
          changed = true;
        }
        if (Array.isArray(parsed.tagIds) && parsed.tagIds.includes(id)) {
          parsed.tagIds = parsed.tagIds.filter((tid) => tid !== id);
          changed = true;
        }
        if (changed) {
          db.run("UPDATE drafts SET payload_json = ? WHERE id = ?", [
            JSON.stringify(parsed),
            dId,
          ]);
        }
      } catch {
        // Ignore malformed draft payload
      }
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("usmle_colab_custom_note_tags_v1");
    } catch {
      // Ignore
    }
  }

  await persistDb();
}

export async function getAllQuestions(): Promise<Question[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
            options_json, correct_option, hint, explanation, notes, source_url,
            clinical_image_webp, error_reason, is_flagged, rating, difficulty_feedback,
            review_comment, last_reviewed_by, last_reviewed_at, created_at,
            image_url, image_citation, is_pinned
     FROM questions
     ORDER BY is_pinned DESC, created_at DESC, id DESC`
  );
  return (res[0]?.values ?? []).map((row) => mapQuestionRow(db, row));
}

export async function getQuestionById(id: number): Promise<Question | null> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
            options_json, correct_option, hint, explanation, notes, source_url,
            clinical_image_webp, error_reason, is_flagged, rating, difficulty_feedback,
            review_comment, last_reviewed_by, last_reviewed_at, created_at,
            image_url, image_citation, is_pinned
     FROM questions WHERE id = ?`,
    [id]
  );
  if (!res[0]?.values.length) return null;
  return mapQuestionRow(db, res[0].values[0]);
}

export interface SaveQuestionInput {
  id?: number;
  title: string;
  clinicalSummary: string;
  step: USMLEStep;
  stemEn: string;
  stemTranslated: string;
  translatedLang: string;
  labsText: string;
  options: QuestionOption[];
  correctOption: string;
  hint: string;
  explanation: string;
  notes: string;
  sourceUrl: string;
  clinicalImageWebp: string | null;
  imageUrl?: string;
  imageCitation?: string;
  errorReason: ErrorReason;
  isFlagged: boolean;
  rating?: number;
  difficultyFeedback?: DifficultyFeedback;
  reviewComment?: string;
  lastReviewedBy?: string;
  lastReviewedAt?: string;
  tagIds: number[];
}

export async function saveQuestion(input: SaveQuestionInput): Promise<Question> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  let qId = input.id;
  if (qId) {
    db.run(
      `UPDATE questions SET
        title = ?, clinical_summary = ?, step = ?, stem_en = ?, stem_pt = ?,
        translated_lang = ?, labs_text = ?, options_json = ?, correct_option = ?,
        hint = ?, explanation = ?, notes = ?, source_url = ?,
        clinical_image_webp = ?, image_url = ?, image_citation = ?,
        error_reason = ?, is_flagged = ?,
        rating = COALESCE(?, rating),
        review_comment = COALESCE(?, review_comment),
        last_reviewed_by = COALESCE(?, last_reviewed_by),
        last_reviewed_at = COALESCE(?, last_reviewed_at)
       WHERE id = ?`,
      [
        input.title,
        input.clinicalSummary,
        input.step,
        input.stemEn,
        input.stemTranslated,
        input.translatedLang,
        input.labsText,
        JSON.stringify(input.options),
        input.correctOption,
        input.hint,
        input.explanation,
        input.notes,
        input.sourceUrl,
        input.clinicalImageWebp,
        (input.imageUrl ?? "").trim(),
        (input.imageCitation ?? "").trim(),
        input.errorReason,
        input.isFlagged ? 1 : 0,
        input.rating ?? null,
        input.reviewComment ?? null,
        input.lastReviewedBy ?? null,
        input.lastReviewedAt ?? null,
        qId,
      ]
    );
    db.run("DELETE FROM question_tags WHERE question_id = ?", [qId]);
  } else {
    db.run(
      `INSERT INTO questions (
        title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
        options_json, correct_option, hint, explanation, notes, source_url,
        clinical_image_webp, image_url, image_citation, error_reason, is_flagged, rating, review_comment,
        last_reviewed_by, last_reviewed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.title,
        input.clinicalSummary,
        input.step,
        input.stemEn,
        input.stemTranslated,
        input.translatedLang,
        input.labsText,
        JSON.stringify(input.options),
        input.correctOption,
        input.hint,
        input.explanation,
        input.notes,
        input.sourceUrl,
        input.clinicalImageWebp,
        (input.imageUrl ?? "").trim(),
        (input.imageCitation ?? "").trim(),
        input.errorReason,
        input.isFlagged ? 1 : 0,
        input.rating ?? 0,
        input.reviewComment ?? "",
        input.lastReviewedBy ?? "",
        input.lastReviewedAt ?? "",
        nowIso,
      ]
    );
    qId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  }

  for (const tid of input.tagIds) {
    db.run(
      "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)",
      [qId, tid]
    );
  }

  await persistDb();
  const saved = await getQuestionById(qId);
  if (!saved) throw new Error("Question not found after saving.");
  return saved;
}

export async function updateQuestionNotesAndError(
  questionId: number,
  notes: string,
  errorReason: ErrorReason,
  stemTranslated?: string,
  translatedLang?: string
): Promise<void> {
  const db = await getDb();
  if (typeof stemTranslated === "string") {
    db.run(
      "UPDATE questions SET notes = ?, error_reason = ?, stem_pt = ?, translated_lang = ? WHERE id = ?",
      [notes, errorReason, stemTranslated, translatedLang || "pt-BR", questionId]
    );
  } else {
    db.run("UPDATE questions SET notes = ?, error_reason = ? WHERE id = ?", [
      notes,
      errorReason,
      questionId,
    ]);
  }
  await persistDb();
}

export async function updateQuestionHint(
  questionId: number,
  hint: string
): Promise<void> {
  const db = await getDb();
  db.run("UPDATE questions SET hint = ? WHERE id = ?", [hint, questionId]);
  await persistDb();
}

export async function updateQuestionReview(
  questionId: number,
  rating: number,
  reviewComment: string,
  lastReviewedBy: string,
  difficultyFeedback?: DifficultyFeedback
): Promise<void> {
  const db = await getDb();
  const clampedRating = Math.max(0, Math.min(5, Math.round(rating)));
  const nowIso = new Date().toISOString();
  if (difficultyFeedback !== undefined) {
    db.run(
      "UPDATE questions SET rating = ?, difficulty_feedback = ?, review_comment = ?, last_reviewed_by = ?, last_reviewed_at = ? WHERE id = ?",
      [
        clampedRating,
        difficultyFeedback,
        reviewComment.trim(),
        lastReviewedBy.trim() || "Anonymous Reviewer",
        nowIso,
        questionId,
      ]
    );
  } else {
    db.run(
      "UPDATE questions SET rating = ?, review_comment = ?, last_reviewed_by = ?, last_reviewed_at = ? WHERE id = ?",
      [
        clampedRating,
        reviewComment.trim(),
        lastReviewedBy.trim() || "Anonymous Reviewer",
        nowIso,
        questionId,
      ]
    );
  }
  await persistDb();
}

export async function updateQuestionDifficultyFeedback(
  questionId: number,
  difficultyFeedback: DifficultyFeedback
): Promise<void> {
  const db = await getDb();
  db.run(
    "UPDATE questions SET difficulty_feedback = ? WHERE id = ?",
    [difficultyFeedback, questionId]
  );
  await persistDb();
}

// Study Notes CRUD (Local-first in SQLite, works in Anonymous Mode)
function parseNoteImages(
  imagesJson: string | null | undefined,
  legacyWebp: string | null,
  legacyUrl: string,
  legacyCitation: string
): NoteImageAttachment[] {
  try {
    const parsed = JSON.parse(imagesJson || "[]") as NoteImageAttachment[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((im) => im && (im.imageWebp || im.imageUrl));
    }
  } catch {
    // Fallback to legacy single image
  }
  if (legacyWebp || legacyUrl) {
    return [
      {
        imageWebp: legacyWebp,
        imageUrl: legacyUrl,
        imageCitation: legacyCitation,
      },
    ];
  }
  return [];
}

function parseNoteAudioClips(raw: string | null | undefined): NoteAudioClip[] {
  try {
    const parsed = JSON.parse(raw || "[]") as NoteAudioClip[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function syncNoteTags(
  db: Database,
  noteId: number,
  tagsText: string,
  explicitTagIds?: number[],
  referenceCode?: string
): string {
  const resolvedTags: Tag[] = [];
  const seenIds = new Set<number>();

  for (const tid of explicitTagIds ?? []) {
    const res = db.exec("SELECT id, name, category FROM tags WHERE id = ?", [
      tid,
    ]);
    const r = res[0]?.values[0];
    if (r && !seenIds.has(Number(r[0]))) {
      seenIds.add(Number(r[0]));
      resolvedTags.push({
        id: Number(r[0]),
        name: String(r[1]),
        category: String(r[2]) as TagCategory,
      });
    }
  }

  const textTokens = tagsText
    .split(",")
    .map((s) => s.trim())
    .filter((token) => Boolean(token) && !isNoteReferenceCodeToken(token, referenceCode));
  for (const token of textTokens) {
    let res = db.exec(
      "SELECT id, name, category FROM tags WHERE LOWER(name) = LOWER(?)",
      [token]
    );
    if (!res[0]?.values.length) {
      db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, 'custom')", [
        token,
      ]);
      res = db.exec(
        "SELECT id, name, category FROM tags WHERE LOWER(name) = LOWER(?)",
        [token]
      );
    }
    const r = res[0]?.values[0];
    if (r && !seenIds.has(Number(r[0]))) {
      seenIds.add(Number(r[0]));
      resolvedTags.push({
        id: Number(r[0]),
        name: String(r[1]),
        category: String(r[2]) as TagCategory,
      });
    }
  }

  db.run("DELETE FROM study_note_tags WHERE note_id = ?", [noteId]);
  for (const t of resolvedTags) {
    db.run(
      "INSERT OR IGNORE INTO study_note_tags (note_id, tag_id) VALUES (?, ?)",
      [noteId, t.id]
    );
  }

  return resolvedTags.map((t) => t.name).join(", ");
}

export async function getAllStudyNotes(): Promise<StudyNote[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT n.id, n.question_id, q.title, n.reference_code, n.title, n.content, n.step, n.tags_text,
            n.image_webp, n.image_url, n.image_citation, n.images_json, n.cover_image_index,
            n.audio_clips_json, n.created_at, n.updated_at, n.is_pinned,
            n.is_archived, n.created_location, n.attachment_layout
     FROM study_notes n
     LEFT JOIN questions q ON q.id = n.question_id
     ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id DESC`
  );
  return (res[0]?.values ?? []).map((r) => {
    const noteId = Number(r[0]);
    const tagRes = db.exec(
      `SELECT t.id, t.name, t.category FROM tags t
       INNER JOIN study_note_tags snt ON snt.tag_id = t.id
       WHERE snt.note_id = ?
       ORDER BY t.category, t.name`,
      [noteId]
    );
    const noteTags: Tag[] = (tagRes[0]?.values ?? []).map((t) => ({
      id: Number(t[0]),
      name: String(t[1]),
      category: String(t[2]) as TagCategory,
    }));

    const attRes = db.exec(
      `SELECT id, note_id, kind, title, description, source_citation, comments, media_webp, media_url,
              external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at
       FROM note_attachments
       WHERE note_id = ?
       ORDER BY sort_order ASC, id ASC`,
      [noteId]
    );
    const attachments: NoteAttachment[] = (attRes[0]?.values ?? []).map((a) => ({
      id: Number(a[0]),
      noteId: Number(a[1]),
      kind: String(a[2] || "image") as NoteAttachmentKind,
      title: String(a[3] ?? ""),
      description: String(a[4] ?? ""),
      sourceCitation: String(a[5] ?? ""),
      comments: String(a[6] ?? ""),
      mediaWebp: a[7] ? String(a[7]) : null,
      mediaUrl: String(a[8] ?? ""),
      externalProvider: String(a[9] ?? "") as NoteAttachmentProvider,
      timestampLabel: String(a[10] ?? ""),
      mimeType: String(a[11] ?? ""),
      isCover: Boolean(a[12]),
      sortOrder: Number(a[13] ?? 0),
      createdAt: String(a[14] ?? ""),
    }));

    const legacyWebp = r[8] ? String(r[8]) : null;
    const legacyUrl = String(r[9] ?? "");
    const legacyCitation = String(r[10] ?? "");
    const imagesFromAtt: NoteImageAttachment[] = attachments
      .filter((a) => a.kind === "image" && (a.mediaWebp || a.mediaUrl))
      .map((a) => ({
        imageWebp: a.mediaWebp,
        imageUrl: a.mediaUrl,
        imageCitation: a.sourceCitation,
        title: a.title,
        description: a.description,
        sourceCitation: a.sourceCitation,
        comments: a.comments || "",
      }));
    const images =
      imagesFromAtt.length > 0
        ? imagesFromAtt
        : parseNoteImages(
            r[11] ? String(r[11]) : "[]",
            legacyWebp,
            legacyUrl,
            legacyCitation
          );
    const attCoverIdx = imagesFromAtt.length > 0
      ? Math.max(
          0,
          attachments
            .filter((a) => a.kind === "image" && (a.mediaWebp || a.mediaUrl))
            .findIndex((a) => a.isCover)
        )
      : Number(r[12] ?? 0);
    const coverImageIndex =
      images.length > 0
        ? Math.max(0, Math.min(images.length - 1, attCoverIdx))
        : 0;
    const coverImg = images[coverImageIndex];
    const rawLayout = String(r[19] || "below");
    const attachmentLayout: NoteAttachmentLayout =
      rawLayout === "grid" ||
      rawLayout === "list_right" ||
      rawLayout === "list_left"
        ? rawLayout
        : "below";
    return {
      id: noteId,
      questionId: r[1] ? Number(r[1]) : null,
      questionTitle: r[2] ? String(r[2]) : null,
      referenceCode: String(r[3] ?? ""),
      title: String(r[4]),
      content: String(r[5]),
      step: String(r[6] || "General") as StudyNote["step"],
      tagsText: String(r[7] ?? ""),
      imageWebp: coverImg?.imageWebp ?? legacyWebp,
      imageUrl: coverImg?.imageUrl ?? legacyUrl,
      imageCitation: coverImg?.imageCitation ?? legacyCitation,
      images,
      attachments,
      coverImageIndex,
      audioClips: parseNoteAudioClips(r[13] ? String(r[13]) : "[]"),
      tags: noteTags,
      createdAt: String(r[14]),
      updatedAt: String(r[15]),
      isPinned: Boolean(r[16]),
      isArchived: Boolean(r[17]),
      createdLocation: String(r[18] ?? ""),
      attachmentLayout,
    };
  });
}

export async function saveStudyNote(input: {
  id?: number;
  questionId?: number | null;
  referenceCode?: string;
  title: string;
  content: string;
  step?: USMLEStep | "General";
  tagsText?: string;
  tagIds?: number[];
  imageWebp?: string | null;
  imageUrl?: string;
  imageCitation?: string;
  images?: NoteImageAttachment[];
  attachments?: NoteAttachment[];
  coverImageIndex?: number;
  audioClips?: NoteAudioClip[];
  isPinned?: boolean;
  isArchived?: boolean;
  createdLocation?: string;
  attachmentLayout?: NoteAttachmentLayout;
}): Promise<StudyNote[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  const incomingAttachments = input.attachments;
  const normalizedImages: NoteImageAttachment[] =
    incomingAttachments && incomingAttachments.length > 0
      ? incomingAttachments
          .filter((a) => a.kind === "image" && (a.mediaWebp || a.mediaUrl))
          .map((a) => ({
            imageWebp: a.mediaWebp ?? null,
            imageUrl: (a.mediaUrl ?? "").trim(),
            imageCitation: (a.sourceCitation ?? "").trim(),
            title: a.title || "",
            description: a.description || "",
            sourceCitation: a.sourceCitation || "",
            comments: a.comments || "",
          }))
      : input.images && input.images.length > 0
      ? input.images.filter((im) => im && (im.imageWebp || im.imageUrl))
      : input.imageWebp || (input.imageUrl && input.imageUrl.trim())
      ? [
          {
            imageWebp: input.imageWebp ?? null,
            imageUrl: (input.imageUrl ?? "").trim(),
            imageCitation: (input.imageCitation ?? "").trim(),
          },
        ]
      : [];

  const safeCoverIdx =
    normalizedImages.length > 0
      ? Math.max(
          0,
          Math.min(normalizedImages.length - 1, input.coverImageIndex ?? 0)
        )
      : 0;
  const cover = normalizedImages[safeCoverIdx];
  const primaryWebp = cover?.imageWebp ?? null;
  const primaryUrl = cover?.imageUrl ?? "";
  const primaryCitation = cover?.imageCitation ?? "";
  const imagesJson = JSON.stringify(normalizedImages);
  const audioJson = JSON.stringify(input.audioClips ?? []);

  let noteId = input.id;
  if (noteId) {
    db.run(
      `UPDATE study_notes SET question_id = ?, reference_code = ?, title = ?, content = ?, step = ?, tags_text = ?,
       image_webp = ?, image_url = ?, image_citation = ?, images_json = ?, cover_image_index = ?,
       audio_clips_json = ?, is_pinned = COALESCE(?, is_pinned),
       is_archived = COALESCE(?, is_archived),
       created_location = COALESCE(?, created_location),
       attachment_layout = COALESCE(?, attachment_layout),
       updated_at = ? WHERE id = ?`,
      [
        input.questionId ?? null,
        (input.referenceCode ?? "").trim(),
        input.title.trim(),
        input.content.trim(),
        input.step || "General",
        (input.tagsText || "").trim(),
        primaryWebp,
        primaryUrl,
        primaryCitation,
        imagesJson,
        safeCoverIdx,
        audioJson,
        input.isPinned === undefined ? null : input.isPinned ? 1 : 0,
        input.isArchived === undefined ? null : input.isArchived ? 1 : 0,
        input.createdLocation === undefined ? null : input.createdLocation.trim(),
        input.attachmentLayout ?? null,
        nowIso,
        noteId,
      ]
    );
  } else {
    db.run(
      `INSERT INTO study_notes (question_id, reference_code, title, content, step, tags_text, image_webp, image_url, image_citation, images_json, cover_image_index, audio_clips_json, is_pinned, is_archived, created_location, attachment_layout, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.questionId ?? null,
        (input.referenceCode ?? "").trim(),
        input.title.trim(),
        input.content.trim(),
        input.step || "General",
        (input.tagsText || "").trim(),
        primaryWebp,
        primaryUrl,
        primaryCitation,
        imagesJson,
        safeCoverIdx,
        audioJson,
        input.isPinned ? 1 : 0,
        input.isArchived ? 1 : 0,
        (input.createdLocation ?? "").trim(),
        input.attachmentLayout || "below",
        nowIso,
        nowIso,
      ]
    );
    noteId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  }

  // Sync structured note_attachments
  db.run("DELETE FROM note_attachments WHERE note_id = ?", [noteId]);
  if (incomingAttachments && incomingAttachments.length > 0) {
    let imgSeen = 0;
    incomingAttachments.forEach((att, idx) => {
      const isImg = att.kind === "image";
      const isCover = isImg ? imgSeen === safeCoverIdx : false;
      if (isImg) imgSeen += 1;
      db.run(
        `INSERT INTO note_attachments (note_id, kind, title, description, source_citation, comments, media_webp, media_url, external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          noteId,
          att.kind || "image",
          (att.title || "").trim(),
          (att.description || "").trim(),
          (att.sourceCitation || "").trim(),
          (att.comments || "").trim(),
          att.mediaWebp ?? null,
          (att.mediaUrl || "").trim(),
          att.externalProvider || "",
          (att.timestampLabel || "").trim(),
          (att.mimeType || "").trim(),
          isCover ? 1 : 0,
          idx,
          att.createdAt || nowIso,
        ]
      );
    });
  } else {
    normalizedImages.forEach((im, idx) => {
      db.run(
        `INSERT INTO note_attachments (note_id, kind, title, description, source_citation, comments, media_webp, media_url, external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at)
         VALUES (?, 'image', ?, ?, ?, ?, ?, ?, '', '', 'image/webp', ?, ?, ?)`,
        [
          noteId,
          (im.title || "").trim(),
          (im.description || im.caption || "").trim(),
          (im.sourceCitation || im.imageCitation || "").trim(),
          (im.comments || "").trim(),
          im.imageWebp ?? null,
          (im.imageUrl || "").trim(),
          idx === safeCoverIdx ? 1 : 0,
          idx,
          nowIso,
        ]
      );
    });
  }

  const syncedTagsText = syncNoteTags(
    db,
    noteId,
    (input.tagsText || "").trim(),
    input.tagIds,
    (input.referenceCode ?? "").trim()
  );
  if (syncedTagsText !== (input.tagsText || "").trim()) {
    db.run("UPDATE study_notes SET tags_text = ? WHERE id = ?", [
      syncedTagsText,
      noteId,
    ]);
  }

  await persistDb();
  return getAllStudyNotes();
}

export async function toggleStudyNoteArchived(
  id: number,
  archived?: boolean
): Promise<StudyNote[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  if (archived === undefined) {
    const res = db.exec("SELECT is_archived FROM study_notes WHERE id = ?", [id]);
    const next = res[0]?.values[0]?.[0] ? 0 : 1;
    db.run("UPDATE study_notes SET is_archived = ?, updated_at = ? WHERE id = ?", [
      next,
      nowIso,
      id,
    ]);
  } else {
    db.run("UPDATE study_notes SET is_archived = ?, updated_at = ? WHERE id = ?", [
      archived ? 1 : 0,
      nowIso,
      id,
    ]);
  }
  await persistDb();
  return getAllStudyNotes();
}

export async function deleteStudyNote(id: number): Promise<StudyNote[]> {
  const db = await getDb();
  db.run("DELETE FROM study_notes WHERE id = ?", [id]);
  await persistDb();
  return getAllStudyNotes();
}

export async function getAllNoteTemplates(): Promise<NoteTemplate[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, name, category, content, default_tags, created_at
     FROM note_templates
     ORDER BY id ASC`
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    name: String(r[1]),
    category: String(r[2] ?? "Clinical"),
    content: String(r[3] ?? ""),
    defaultTags: String(r[4] ?? ""),
    createdAt: String(r[5]),
  }));
}

export async function saveNoteTemplate(input: {
  id?: number;
  name: string;
  category: string;
  content: string;
  defaultTags?: string;
}): Promise<NoteTemplate[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  if (input.id) {
    db.run(
      `UPDATE note_templates SET name = ?, category = ?, content = ?, default_tags = ? WHERE id = ?`,
      [
        input.name.trim(),
        input.category.trim() || "Clinical",
        input.content,
        (input.defaultTags ?? "").trim(),
        input.id,
      ]
    );
  } else {
    db.run(
      `INSERT OR REPLACE INTO note_templates (name, category, content, default_tags, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.name.trim(),
        input.category.trim() || "Clinical",
        input.content,
        (input.defaultTags ?? "").trim(),
        nowIso,
      ]
    );
  }
  await persistDb();
  return getAllNoteTemplates();
}

export async function deleteNoteTemplate(id: number): Promise<NoteTemplate[]> {
  const db = await getDb();
  db.run("DELETE FROM note_templates WHERE id = ?", [id]);
  await persistDb();
  return getAllNoteTemplates();
}

export async function toggleQuestionFlag(questionId: number): Promise<boolean> {
  const db = await getDb();
  const res = db.exec("SELECT is_flagged FROM questions WHERE id = ?", [
    questionId,
  ]);
  const next = res[0]?.values[0]?.[0] ? 0 : 1;
  db.run("UPDATE questions SET is_flagged = ? WHERE id = ?", [next, questionId]);
  await persistDb();
  return Boolean(next);
}

export async function deleteQuestion(questionId: number): Promise<void> {
  const db = await getDb();
  db.run("DELETE FROM questions WHERE id = ?", [questionId]);
  await persistDb();
}

export async function filterQuestionsForBlock(
  filters: BlockFilters
): Promise<Question[]> {
  const all = await getAllQuestions();
  const db = await getDb();

  let folderMatchedIds: Set<number> | null = null;
  if (filters.folderId) {
    const fRes = db.exec(
      "SELECT match_mode FROM similarity_folders WHERE id = ?",
      [filters.folderId]
    );
    if (fRes[0]?.values.length) {
      const matchMode = String(fRes[0].values[0][0] || "any_tag");
      const ftRes = db.exec(
        "SELECT tag_id FROM similarity_folder_tags WHERE folder_id = ?",
        [filters.folderId]
      );
      const fTagIds = (ftRes[0]?.values ?? []).map((r) => Number(r[0]));
      const fiRes = db.exec(
        "SELECT item_id, pin_mode FROM similarity_folder_items WHERE folder_id = ? AND item_type = 'question'",
        [filters.folderId]
      );
      const includedSet = new Set<number>();
      const excludedSet = new Set<number>();
      for (const r of fiRes[0]?.values ?? []) {
        if (String(r[1]) === "exclude") excludedSet.add(Number(r[0]));
        else includedSet.add(Number(r[0]));
      }
      folderMatchedIds = new Set<number>();
      for (const q of all) {
        if (excludedSet.has(q.id)) continue;
        if (includedSet.has(q.id)) {
          folderMatchedIds.add(q.id);
          continue;
        }
        if (matchMode === "manual_only" || fTagIds.length === 0) continue;
        const qTagSet = new Set(q.tags.map((t) => t.id));
        const ok =
          matchMode === "all_tags"
            ? fTagIds.every((tid) => qTagSet.has(tid))
            : fTagIds.some((tid) => qTagSet.has(tid));
        if (ok) folderMatchedIds.add(q.id);
      }
    }
  }

  return all.filter((q) => {
    if (folderMatchedIds && !folderMatchedIds.has(q.id)) return false;
    if (filters.step !== "ALL" && q.step !== filters.step) return false;
    if (filters.tagIds.length > 0) {
      const qTagIds = new Set(q.tags.map((t) => t.id));
      if (!filters.tagIds.some((tid) => qTagIds.has(tid))) return false;
    }
    if (filters.status === "incorrect" && q.lastAttemptCorrect !== 0)
      return false;
    if (filters.status === "flagged" && !q.isFlagged) return false;
    if (filters.status === "unseen" && q.attemptCount > 0) return false;
    if (filters.errorReason !== "ALL" && q.errorReason !== filters.errorReason)
      return false;
    if (filters.search.trim()) {
      const s = filters.search.toLowerCase();
      const hay = `${q.title} ${q.stemEn} ${q.stemTranslated} ${q.notes} ${q.tags
        .map((t) => t.name)
        .join(" ")}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  });
}

export async function createBlock(
  name: string,
  mode: BlockMode,
  requestedCount: number,
  filters: BlockFilters,
  shuffle = true,
  options?: {
    studyPhase?: StudyPhase;
    sessionId?: number | null;
    explicitQuestionIds?: number[];
  }
): Promise<number> {
  const db = await getDb();
  let matched: Question[];
  if (options?.explicitQuestionIds && options.explicitQuestionIds.length > 0) {
    const idSet = new Set(options.explicitQuestionIds);
    const all = await getAllQuestions();
    matched = all.filter((q) => idSet.has(q.id));
  } else {
    matched = await filterQuestionsForBlock(filters);
  }
  if (matched.length === 0) {
    throw new Error("No questions match the selected filters.");
  }

  const pool = [...matched];
  if (shuffle) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  }

  const selected = pool.slice(0, Math.min(requestedCount, pool.length));
  const totalQuestions = selected.length;
  const timeLimitSec = totalQuestions * 90;
  const nowIso = new Date().toISOString();

  db.run(
    `INSERT INTO blocks (name, mode, status, total_questions, time_limit_sec, time_elapsed_sec, filters_json, folder_id, study_phase, session_id, created_at)
     VALUES (?, ?, 'in_progress', ?, ?, 0, ?, ?, ?, ?, ?)`,
    [
      name.trim() || `Block (${totalQuestions}Q)`,
      mode,
      totalQuestions,
      timeLimitSec,
      JSON.stringify(filters),
      filters.folderId ?? null,
      options?.studyPhase ?? "custom",
      options?.sessionId ?? null,
      nowIso,
    ]
  );

  const blockId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);

  selected.forEach((q, idx) => {
    db.run(
      `INSERT INTO block_items (block_id, question_id, position, is_flagged, hint_used, struck_options_json)
       VALUES (?, ?, ?, ?, 0, '[]')`,
      [blockId, q.id, idx + 1, q.isFlagged ? 1 : 0]
    );
  });

  await persistDb();
  return blockId;
}

export async function getAllBlocks(): Promise<Block[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT b.id, b.name, b.mode, b.status, b.total_questions, b.time_limit_sec,
            b.time_elapsed_sec, b.filters_json, b.created_at, b.completed_at,
            (SELECT COUNT(*) FROM block_items bi WHERE bi.block_id = b.id AND bi.is_correct = 1) as correct_count,
            (SELECT COUNT(*) FROM block_items bi WHERE bi.block_id = b.id AND bi.selected_option IS NOT NULL) as answered_count,
            b.folder_id, b.study_phase, b.session_id
     FROM blocks b
     ORDER BY b.created_at DESC, b.id DESC`
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    name: String(r[1]),
    mode: String(r[2]) as BlockMode,
    status: String(r[3]) as "in_progress" | "completed",
    totalQuestions: Number(r[4]),
    timeLimitSec: Number(r[5]),
    timeElapsedSec: Number(r[6]),
    filters: JSON.parse(String(r[7])) as BlockFilters,
    createdAt: String(r[8]),
    completedAt: r[9] ? String(r[9]) : null,
    correctCount: Number(r[10] ?? 0),
    answeredCount: Number(r[11] ?? 0),
    folderId: r[12] !== null && r[12] !== undefined ? Number(r[12]) : null,
    studyPhase: (String(r[13] || "custom") as StudyPhase),
    sessionId: r[14] !== null && r[14] !== undefined ? Number(r[14]) : null,
  }));
}

export async function getBlockWithItems(
  blockId: number
): Promise<{ block: Block; items: BlockItem[] } | null> {
  const db = await getDb();
  const blocks = await getAllBlocks();
  const block = blocks.find((b) => b.id === blockId);
  if (!block) return null;

  const itemRes = db.exec(
    `SELECT id, block_id, question_id, position, selected_option, is_correct,
            is_flagged, hint_used, struck_options_json, time_spent_sec, answered_at
     FROM block_items
     WHERE block_id = ?
     ORDER BY position ASC`,
    [blockId]
  );

  const items: BlockItem[] = [];
  for (const r of itemRes[0]?.values ?? []) {
    const q = await getQuestionById(Number(r[2]));
    if (!q) continue;
    items.push({
      id: Number(r[0]),
      blockId: Number(r[1]),
      questionId: Number(r[2]),
      position: Number(r[3]),
      selectedOption: r[4] ? String(r[4]) : null,
      isCorrect: r[5] !== null ? Number(r[5]) : null,
      isFlagged: Boolean(r[6]),
      hintUsed: Boolean(r[7]),
      struckOptions: JSON.parse(String(r[8] || "[]")) as string[],
      timeSpentSec: Number(r[9] ?? 0),
      answeredAt: r[10] ? String(r[10]) : null,
      question: q,
    });
  }

  return { block, items };
}

export async function submitBlockItemAnswer(
  blockItemId: number,
  selectedOption: string,
  correctOption: string,
  timeSpentSec?: number
): Promise<number> {
  const db = await getDb();
  const isCorrect = selectedOption === correctOption ? 1 : 0;
  const nowIso = new Date().toISOString();
  if (typeof timeSpentSec === "number" && Number.isFinite(timeSpentSec)) {
    db.run(
      `UPDATE block_items SET selected_option = ?, is_correct = ?, answered_at = ?, time_spent_sec = MAX(time_spent_sec, ?) WHERE id = ?`,
      [selectedOption, isCorrect, nowIso, Math.max(0, Math.round(timeSpentSec)), blockItemId]
    );
  } else {
    db.run(
      `UPDATE block_items SET selected_option = ?, is_correct = ?, answered_at = ? WHERE id = ?`,
      [selectedOption, isCorrect, nowIso, blockItemId]
    );
  }
  await persistDb();
  return isCorrect;
}

export async function updateBlockItemTimeSpent(
  blockItemId: number,
  timeSpentSec: number
): Promise<void> {
  const db = await getDb();
  db.run("UPDATE block_items SET time_spent_sec = ? WHERE id = ?", [
    Math.max(0, Math.round(timeSpentSec)),
    blockItemId,
  ]);
  await persistDb();
}

export async function markBlockItemHintUsed(blockItemId: number): Promise<void> {
  const db = await getDb();
  db.run("UPDATE block_items SET hint_used = 1 WHERE id = ?", [blockItemId]);
  await persistDb();
}

export async function toggleBlockItemFlag(
  blockItemId: number,
  questionId: number
): Promise<boolean> {
  const db = await getDb();
  const res = db.exec("SELECT is_flagged FROM block_items WHERE id = ?", [
    blockItemId,
  ]);
  const next = res[0]?.values[0]?.[0] ? 0 : 1;
  db.run("UPDATE block_items SET is_flagged = ? WHERE id = ?", [
    next,
    blockItemId,
  ]);
  db.run("UPDATE questions SET is_flagged = ? WHERE id = ?", [next, questionId]);
  await persistDb();
  return Boolean(next);
}

export async function updateBlockItemStrike(
  blockItemId: number,
  struckOptions: string[]
): Promise<void> {
  const db = await getDb();
  db.run("UPDATE block_items SET struck_options_json = ? WHERE id = ?", [
    JSON.stringify(struckOptions),
    blockItemId,
  ]);
  await persistDb();
}

export async function updateBlockTimeElapsed(
  blockId: number,
  timeElapsedSec: number
): Promise<void> {
  const db = await getDb();
  db.run("UPDATE blocks SET time_elapsed_sec = ? WHERE id = ?", [
    timeElapsedSec,
    blockId,
  ]);
  await persistDb();
}

export async function completeBlock(blockId: number): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  db.run(
    "UPDATE blocks SET status = 'completed', completed_at = ? WHERE id = ?",
    [nowIso, blockId]
  );
  await persistDb();
}

export async function deleteBlock(blockId: number): Promise<void> {
  const db = await getDb();
  db.run("DELETE FROM blocks WHERE id = ?", [blockId]);
  await persistDb();
}

export async function getChatMessages(
  questionId: number
): Promise<ChatMessage[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, question_id, role, content, created_at
     FROM chat_messages WHERE question_id = ? ORDER BY id ASC`,
    [questionId]
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    questionId: Number(r[1]),
    role: String(r[2]) as "user" | "assistant",
    content: String(r[3]),
    createdAt: String(r[4]),
  }));
}

export async function addChatMessage(
  questionId: number,
  role: "user" | "assistant",
  content: string
): Promise<ChatMessage> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  db.run(
    `INSERT INTO chat_messages (question_id, role, content, created_at) VALUES (?, ?, ?, ?)`,
    [questionId, role, content, nowIso]
  );
  const id = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  await persistDb();
  return { id, questionId, role, content, createdAt: nowIso };
}

function syncFlashcardTags(
  db: Database,
  flashcardId: number,
  tagIds?: number[]
): void {
  if (!tagIds) return;
  db.run("DELETE FROM flashcard_tags WHERE flashcard_id = ?", [flashcardId]);
  for (const tid of tagIds) {
    db.run(
      "INSERT OR IGNORE INTO flashcard_tags (flashcard_id, tag_id) VALUES (?, ?)",
      [flashcardId, tid]
    );
  }
}

export async function getAllFlashcards(): Promise<Flashcard[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT f.id, f.deck_id, d.name, f.question_id, q.title, f.source_excerpt, f.source_type,
            f.card_type, f.front, f.back, f.image_webp, f.fsrs_state_json,
            f.due_date, f.reps, f.lapses, f.created_at, f.image_url, f.image_citation,
            f.unlock_status, f.unlock_trigger, f.unlock_option_letter, f.unlocked_at, f.is_pinned
     FROM flashcards f
     LEFT JOIN decks d ON d.id = f.deck_id
     LEFT JOIN questions q ON q.id = f.question_id
     ORDER BY f.is_pinned DESC, f.due_date ASC, f.id DESC`
  );
  return (res[0]?.values ?? []).map((r) => {
    const cardId = Number(r[0]);
    const tagRes = db.exec(
      `SELECT t.id, t.name, t.category FROM tags t
       INNER JOIN flashcard_tags ft ON ft.tag_id = t.id
       WHERE ft.flashcard_id = ?
       ORDER BY t.category, t.name`,
      [cardId]
    );
    const cardTags: Tag[] = (tagRes[0]?.values ?? []).map((t) => ({
      id: Number(t[0]),
      name: String(t[1]),
      category: String(t[2]) as TagCategory,
    }));

    return {
      id: cardId,
      deckId: Number(r[1] ?? 1),
      deckName: r[2] ? String(r[2]) : "USMLE High-Yield",
      questionId: r[3] !== null ? Number(r[3]) : null,
      questionTitle: r[4] ? String(r[4]) : null,
      sourceExcerpt: String(r[5] ?? ""),
      sourceType: String(r[6]) as Flashcard["sourceType"],
      cardType: String(r[7]) as "basic" | "cloze",
      front: String(r[8]),
      back: String(r[9]),
      imageWebp: r[10] ? String(r[10]) : null,
      fsrsStateJson: String(r[11]),
      dueDate: String(r[12]),
      reps: Number(r[13]),
      lapses: Number(r[14]),
      createdAt: String(r[15]),
      imageUrl: String(r[16] ?? ""),
      imageCitation: String(r[17] ?? ""),
      unlockStatus: (String(r[18] || "unlocked") as FlashcardUnlockStatus),
      unlockTrigger: (String(r[19] || "immediate") as FlashcardReleaseMode),
      unlockOptionLetter: String(r[20] ?? ""),
      unlockedAt: String(r[21] ?? ""),
      isPinned: Boolean(r[22]),
      tags: cardTags,
    };
  });
}

export async function createFlashcard(input: {
  deckId?: number;
  questionId: number | null;
  sourceExcerpt: string;
  sourceType: Flashcard["sourceType"];
  cardType: "basic" | "cloze";
  front: string;
  back: string;
  imageWebp?: string | null;
  imageUrl?: string;
  imageCitation?: string;
  tagIds?: number[];
  unlockStatus?: FlashcardUnlockStatus;
  unlockTrigger?: FlashcardReleaseMode;
  unlockOptionLetter?: string;
  isPinned?: boolean;
}): Promise<Flashcard> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const fsrsState = createInitialFsrsState();
  const unlockTrigger = input.unlockTrigger ?? "immediate";
  const unlockStatus: FlashcardUnlockStatus =
    input.unlockStatus ??
    (input.questionId && unlockTrigger !== "immediate" ? "locked" : "unlocked");
  const unlockedAt = unlockStatus === "unlocked" ? nowIso : "";

  db.run(
    `INSERT INTO flashcards (
      deck_id, question_id, source_excerpt, source_type, card_type, front, back,
      image_webp, image_url, image_citation, fsrs_state_json, due_date, reps, lapses,
      unlock_status, unlock_trigger, unlock_option_letter, unlocked_at, is_pinned, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)`,
    [
      input.deckId ?? 1,
      input.questionId,
      input.sourceExcerpt,
      input.sourceType,
      input.cardType,
      input.front,
      input.back,
      input.imageWebp ?? null,
      (input.imageUrl ?? "").trim(),
      (input.imageCitation ?? "").trim(),
      fsrsState,
      nowIso,
      unlockStatus,
      unlockTrigger,
      (input.unlockOptionLetter ?? "").trim().toUpperCase(),
      unlockedAt,
      input.isPinned ? 1 : 0,
      nowIso,
    ]
  );
  const id = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  if (input.tagIds && input.tagIds.length > 0) {
    syncFlashcardTags(db, id, input.tagIds);
  }
  await persistDb();
  const all = await getAllFlashcards();
  return all.find((c) => c.id === id)!;
}

export async function updateFlashcard(input: {
  id: number;
  deckId: number;
  cardType: "basic" | "cloze";
  front: string;
  back: string;
  imageWebp?: string | null;
  imageUrl?: string;
  imageCitation?: string;
  tagIds?: number[];
}): Promise<void> {
  const db = await getDb();
  db.run(
    `UPDATE flashcards SET
      deck_id = ?, card_type = ?, front = ?, back = ?,
      image_webp = ?, image_url = ?, image_citation = ?
     WHERE id = ?`,
    [
      input.deckId,
      input.cardType,
      input.front.trim(),
      input.back.trim(),
      input.imageWebp ?? null,
      (input.imageUrl ?? "").trim(),
      (input.imageCitation ?? "").trim(),
      input.id,
    ]
  );
  if (input.tagIds !== undefined) {
    syncFlashcardTags(db, input.id, input.tagIds);
  }
  await persistDb();
}

export async function updateFlashcardSchedule(
  cardId: number,
  fsrsStateJson: string,
  dueDateIso: string,
  reps: number,
  lapses: number
): Promise<void> {
  const db = await getDb();
  db.run(
    `UPDATE flashcards SET fsrs_state_json = ?, due_date = ?, reps = ?, lapses = ? WHERE id = ?`,
    [fsrsStateJson, dueDateIso, reps, lapses, cardId]
  );
  await persistDb();
}

export async function deleteFlashcard(cardId: number): Promise<void> {
  const db = await getDb();
  db.run("DELETE FROM flashcards WHERE id = ?", [cardId]);
  await persistDb();
}

// Study Session Check-In / Check-Out & Stations (Button, QR Code, NFC Tag)
export async function getAllStudyStations(): Promise<StudyStation[]> {
  const db = await getDb();
  const res = db.exec(
    "SELECT id, code, label, default_activity, created_at FROM study_stations ORDER BY id ASC"
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    code: String(r[1]),
    label: String(r[2]),
    defaultActivity: (String(r[3] || "general") as StudyActivityView),
    createdAt: String(r[4]),
  }));
}

export async function saveStudyStation(input: {
  id?: number;
  code: string;
  label: string;
  defaultActivity?: StudyActivityView;
}): Promise<StudyStation[]> {
  const db = await getDb();
  const code = input.code.trim().toUpperCase().replace(/\s+/g, "-");
  const label = input.label.trim() || code;
  const activity = input.defaultActivity || "general";
  const nowIso = new Date().toISOString();

  if (!code) throw new Error("Station code cannot be empty.");

  if (input.id) {
    db.run(
      "UPDATE study_stations SET code = ?, label = ?, default_activity = ? WHERE id = ?",
      [code, label, activity, input.id]
    );
  } else {
    db.run(
      "INSERT OR REPLACE INTO study_stations (code, label, default_activity, created_at) VALUES (?, ?, ?, ?)",
      [code, label, activity, nowIso]
    );
  }
  await persistDb();
  return getAllStudyStations();
}

export async function deleteStudyStation(id: number): Promise<StudyStation[]> {
  const db = await getDb();
  db.run("DELETE FROM study_stations WHERE id = ?", [id]);
  await persistDb();
  return getAllStudyStations();
}

function mapStudySessionRow(r: unknown[]): StudySession {
  return {
    id: Number(r[0]),
    stationId: r[1] !== null && r[1] !== undefined ? Number(r[1]) : null,
    stationLabel: String(r[2] || "Study Session"),
    method: (String(r[3] || "button") as StudyCheckinMethod),
    activityView: (String(r[4] || "general") as StudyActivityView),
    startedAt: String(r[5]),
    endedAt: r[6] ? String(r[6]) : null,
    durationSec: Number(r[7] ?? 0),
    notes: String(r[8] ?? ""),
    createdAt: String(r[9]),
    folderId: r[10] !== null && r[10] !== undefined ? Number(r[10]) : null,
    blockId: r[11] !== null && r[11] !== undefined ? Number(r[11]) : null,
    goalQuestions: Number(r[12] ?? 0),
    plannedGoalCount: Number(r[12] ?? 0),
  };
}

export async function getActiveStudySession(): Promise<StudySession | null> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, station_id, station_label, method, activity_view, started_at, ended_at, duration_sec, notes, created_at,
            folder_id, block_id, goal_questions
     FROM study_sessions WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1`
  );
  const row = res[0]?.values[0];
  return row ? mapStudySessionRow(row) : null;
}

export async function getAllStudySessions(): Promise<StudySession[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, station_id, station_label, method, activity_view, started_at, ended_at, duration_sec, notes, created_at,
            folder_id, block_id, goal_questions
     FROM study_sessions ORDER BY started_at DESC, id DESC`
  );
  return (res[0]?.values ?? []).map(mapStudySessionRow);
}

export async function checkInStudySession(input: {
  stationId?: number | null;
  stationLabel: string;
  method: StudyCheckinMethod;
  activityView?: StudyActivityView;
  folderId?: number | null;
  blockId?: number | null;
  goalQuestions?: number;
  plannedGoalCount?: number;
  notes?: string;
}): Promise<StudySession> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  // Close any open session first so there is at most one active session
  const activeRes = db.exec(
    "SELECT id, started_at FROM study_sessions WHERE ended_at IS NULL"
  );
  for (const r of activeRes[0]?.values ?? []) {
    const openId = Number(r[0]);
    const startedMs = Date.parse(String(r[1]));
    const dur = Number.isNaN(startedMs)
      ? 0
      : Math.max(0, Math.round((Date.now() - startedMs) / 1000));
    db.run(
      "UPDATE study_sessions SET ended_at = ?, duration_sec = ? WHERE id = ?",
      [nowIso, dur, openId]
    );
  }

  db.run(
    `INSERT INTO study_sessions (station_id, station_label, method, activity_view, folder_id, block_id, goal_questions, started_at, ended_at, duration_sec, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)`,
    [
      input.stationId ?? null,
      input.stationLabel.trim() || "Study Desk",
      input.method,
      input.activityView || "general",
      input.folderId ?? null,
      input.blockId ?? null,
      input.goalQuestions ?? input.plannedGoalCount ?? 0,
      nowIso,
      (input.notes ?? "").trim(),
      nowIso,
    ]
  );

  const id = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  await persistDb();
  const all = await getAllStudySessions();
  return all.find((s) => s.id === id)!;
}

export async function checkOutStudySession(
  sessionId: number,
  notes?: string
): Promise<StudySession | null> {
  const db = await getDb();
  const res = db.exec(
    "SELECT started_at, notes FROM study_sessions WHERE id = ?",
    [sessionId]
  );
  const row = res[0]?.values[0];
  if (!row) return null;
  const startedMs = Date.parse(String(row[0]));
  const nowIso = new Date().toISOString();
  const durationSec = Number.isNaN(startedMs)
    ? 0
    : Math.max(1, Math.round((Date.now() - startedMs) / 1000));
  const mergedNotes =
    notes !== undefined ? notes.trim() : String(row[1] ?? "").trim();

  db.run(
    "UPDATE study_sessions SET ended_at = ?, duration_sec = ?, notes = ? WHERE id = ?",
    [nowIso, durationSec, mergedNotes, sessionId]
  );
  await persistDb();
  const all = await getAllStudySessions();
  return all.find((s) => s.id === sessionId) ?? null;
}

export async function toggleStudyCheckinByCode(
  rawCode: string,
  method: StudyCheckinMethod,
  fallbackActivity?: StudyActivityView
): Promise<{
  action: "checked_in" | "checked_out";
  session: StudySession | null;
}> {
  const active = await getActiveStudySession();
  if (active) {
    const closed = await checkOutStudySession(active.id);
    return { action: "checked_out", session: closed };
  }
  const cleanCode = rawCode.trim().toUpperCase();
  const stations = await getAllStudyStations();
  const matched = stations.find((s) => s.code.toUpperCase() === cleanCode);
  const created = await checkInStudySession({
    stationId: matched?.id ?? null,
    stationLabel: matched?.label ?? (rawCode.trim() || "Study Station"),
    method,
    activityView: matched?.defaultActivity ?? fallbackActivity ?? "general",
  });
  return { action: "checked_in", session: created };
}

export async function deleteStudySession(id: number): Promise<StudySession[]> {
  const db = await getDb();
  db.run("DELETE FROM study_sessions WHERE id = ?", [id]);
  await persistDb();
  return getAllStudySessions();
}

// Collaborative JSON Export & Import (GitHub / WhatsApp / Drive)
export async function buildColabBundle(options?: {
  includeQuestions?: boolean;
  includeFlashcards?: boolean;
  includePrompts?: boolean;
}): Promise<ColabShareBundle> {
  const opts = {
    includeQuestions: true,
    includeFlashcards: true,
    includePrompts: true,
    ...options,
  };
  const [questions, decks, flashcards, prompts, studyNotes, noteTemplates, allTags] =
    await Promise.all([
      opts.includeQuestions ? getAllQuestions() : Promise.resolve([]),
      opts.includeFlashcards ? getAllDecks() : Promise.resolve([]),
      opts.includeFlashcards ? getAllFlashcards() : Promise.resolve([]),
      opts.includePrompts ? getAllPrompts() : Promise.resolve([]),
      opts.includeQuestions ? getAllStudyNotes() : Promise.resolve([]),
      opts.includeQuestions ? getAllNoteTemplates() : Promise.resolve([]),
      getAllTags(),
    ]);

  return {
    schemaVersion: 1,
    app: "USLME-Colab-Q-bank",
    exportedAt: new Date().toISOString(),
    tagsCatalog: allTags.map((t) => ({ name: t.name, category: t.category })),
    questions: opts.includeQuestions
      ? questions.map((q) => ({
          title: q.title,
          clinicalSummary: q.clinicalSummary,
          step: q.step,
          stemEn: q.stemEn,
          stemTranslated: q.stemTranslated,
          translatedLang: q.translatedLang,
          labsText: q.labsText,
          options: q.options,
          correctOption: q.correctOption,
          hint: q.hint,
          explanation: q.explanation,
          notes: q.notes,
          sourceUrl: q.sourceUrl,
          clinicalImageWebp: q.clinicalImageWebp,
          imageUrl: q.imageUrl,
          imageCitation: q.imageCitation,
          rating: q.rating,
          difficultyFeedback: q.difficultyFeedback,
          reviewComment: q.reviewComment,
          lastReviewedBy: q.lastReviewedBy,
          lastReviewedAt: q.lastReviewedAt,
          tags: q.tags.map((t) => ({ name: t.name, category: t.category })),
        }))
      : undefined,
    studyNotes: opts.includeQuestions
      ? studyNotes.map((n) => ({
          questionTitle: n.questionTitle ?? null,
          referenceCode: n.referenceCode,
          title: n.title,
          content: n.content,
          step: n.step,
          tagsText: n.tagsText,
          tags: (n.tags ?? []).map((t) => ({ name: t.name, category: t.category })),
          imageWebp: n.imageWebp,
          imageUrl: n.imageUrl,
          imageCitation: n.imageCitation,
          images: n.images,
          attachments: n.attachments,
          coverImageIndex: n.coverImageIndex,
          audioClips: n.audioClips,
          isPinned: n.isPinned,
          isArchived: n.isArchived,
          createdLocation: n.createdLocation,
          attachmentLayout: n.attachmentLayout,
          createdAt: n.createdAt,
        }))
      : undefined,
    noteTemplates: opts.includeQuestions
      ? noteTemplates.map((t) => ({
          name: t.name,
          category: t.category,
          content: t.content,
          defaultTags: t.defaultTags,
        }))
      : undefined,
    decks: opts.includeFlashcards
      ? decks.map((d) => ({ name: d.name, description: d.description }))
      : undefined,
    flashcards: opts.includeFlashcards
      ? flashcards.map((f) => ({
          deckName: f.deckName || "USMLE High-Yield",
          questionTitle: f.questionTitle ?? null,
          sourceExcerpt: f.sourceExcerpt,
          sourceType: f.sourceType,
          cardType: f.cardType,
          front: f.front,
          back: f.back,
          imageWebp: f.imageWebp,
          imageUrl: f.imageUrl,
          imageCitation: f.imageCitation,
          tags: (f.tags ?? []).map((t) => ({ name: t.name, category: t.category })),
        }))
      : undefined,
    prompts: opts.includePrompts
      ? prompts.map((p) => ({
          title: p.title,
          promptText: p.promptText,
          mode: p.mode,
        }))
      : undefined,
  };
}

export async function importColabBundle(
  bundle: ColabShareBundle
): Promise<{
  importedQuestions: number;
  importedFlashcards: number;
  importedPrompts: number;
}> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  let importedQuestions = 0;
  let importedFlashcards = 0;
  let importedPrompts = 0;

  // Map existing questions by stemEn to avoid duplicates
  const existingQRes = db.exec("SELECT id, title, stem_en FROM questions");
  const stemToId = new Map<string, number>();
  const titleToId = new Map<string, number>();
  for (const r of existingQRes[0]?.values ?? []) {
    stemToId.set(String(r[2]).trim(), Number(r[0]));
    titleToId.set(String(r[1]).trim(), Number(r[0]));
  }

  for (const q of bundle.questions ?? []) {
    const key = (q.stemEn || "").trim();
    if (!key || stemToId.has(key)) continue;

    db.run(
      `INSERT INTO questions (
        title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
        options_json, correct_option, hint, explanation, notes, source_url,
        clinical_image_webp, image_url, image_citation, error_reason, is_flagged, rating, difficulty_feedback,
        review_comment, last_reviewed_by, last_reviewed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?, ?, ?, ?, ?, ?)`,
      [
        q.title,
        q.clinicalSummary || "",
        q.step || "Step 1",
        q.stemEn,
        q.stemTranslated || "",
        q.translatedLang || "pt-BR",
        q.labsText || "",
        JSON.stringify(q.options || []),
        q.correctOption || "A",
        q.hint || "",
        q.explanation || "",
        q.notes || "",
        q.sourceUrl || "",
        q.clinicalImageWebp ?? null,
        q.imageUrl || "",
        q.imageCitation || "",
        q.rating ?? 0,
        q.difficultyFeedback || "",
        q.reviewComment || "",
        q.lastReviewedBy || "",
        q.lastReviewedAt || "",
        nowIso,
      ]
    );
    const qId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
    stemToId.set(key, qId);
    titleToId.set(q.title, qId);
    importedQuestions++;

    for (const t of q.tags ?? []) {
      db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
        t.name,
        t.category || "custom",
      ]);
      const tRow = db.exec("SELECT id FROM tags WHERE name = ?", [t.name]);
      const tId = Number(tRow[0]?.values[0]?.[0]);
      if (tId) {
        db.run(
          "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)",
          [qId, tId]
        );
      }
    }
  }

  // Import independent tags catalog if provided
  for (const t of bundle.tagsCatalog ?? []) {
    if (!t.name?.trim()) continue;
    db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
      t.name.trim(),
      t.category || "custom",
    ]);
  }

  for (const n of bundle.studyNotes ?? []) {
    if (!n.content?.trim()) continue;
    const qId = n.questionTitle ? titleToId.get(n.questionTitle) ?? null : null;
    const existingNote = db.exec(
      "SELECT id FROM study_notes WHERE title = ? AND content = ?",
      [n.title || "Study Note", n.content]
    );
    if (!existingNote[0]?.values.length) {
      const imgs =
        n.images && n.images.length > 0
          ? n.images
          : n.imageWebp || n.imageUrl
          ? [
              {
                imageWebp: n.imageWebp ?? null,
                imageUrl: n.imageUrl || "",
                imageCitation: n.imageCitation || "",
              },
            ]
          : [];
      const coverIdx = Math.max(
        0,
        Math.min(Math.max(0, imgs.length - 1), n.coverImageIndex ?? 0)
      );
      db.run(
        `INSERT INTO study_notes (question_id, reference_code, title, content, step, tags_text, image_webp, image_url, image_citation, images_json, cover_image_index, audio_clips_json, is_pinned, is_archived, created_location, attachment_layout, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          qId,
          n.referenceCode || "",
          n.title || "Study Note",
          n.content,
          n.step || "General",
          n.tagsText || "",
          imgs[coverIdx]?.imageWebp ?? n.imageWebp ?? null,
          imgs[coverIdx]?.imageUrl ?? n.imageUrl ?? "",
          imgs[coverIdx]?.imageCitation ?? n.imageCitation ?? "",
          JSON.stringify(imgs),
          coverIdx,
          JSON.stringify(n.audioClips ?? []),
          n.isPinned ? 1 : 0,
          n.isArchived ? 1 : 0,
          n.createdLocation || "",
          n.attachmentLayout || "below",
          n.createdAt || nowIso,
          nowIso,
        ]
      );
      const insertedNoteId = Number(
        db.exec("SELECT last_insert_rowid()")[0].values[0][0]
      );
      const explicitIds: number[] = [];
      for (const t of n.tags ?? []) {
        db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
          t.name,
          t.category || "custom",
        ]);
        const tRow = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [
          t.name,
        ]);
        const tId = Number(tRow[0]?.values[0]?.[0] ?? 0);
        if (tId) explicitIds.push(tId);
      }
      syncNoteTags(db, insertedNoteId, n.tagsText || "", explicitIds);
    }
  }

  for (const tpl of bundle.noteTemplates ?? []) {
    if (!tpl.name?.trim()) continue;
    db.run(
      "INSERT OR IGNORE INTO note_templates (name, category, content, default_tags, created_at) VALUES (?, ?, ?, ?, ?)",
      [
        tpl.name.trim(),
        tpl.category || "Clinical",
        tpl.content || "",
        tpl.defaultTags || "",
        nowIso,
      ]
    );
  }

  // Ensure decks
  for (const d of bundle.decks ?? []) {
    db.run(
      "INSERT OR IGNORE INTO decks (name, description, created_at) VALUES (?, ?, ?)",
      [d.name, d.description || "", nowIso]
    );
  }
  const deckMap = new Map<string, number>();
  const deckRes = db.exec("SELECT id, name FROM decks");
  for (const r of deckRes[0]?.values ?? []) {
    deckMap.set(String(r[1]), Number(r[0]));
  }

  // Deduplicate flashcards by front text
  const existingCardsRes = db.exec("SELECT front FROM flashcards");
  const cardFronts = new Set<string>(
    (existingCardsRes[0]?.values ?? []).map((r) => String(r[0]).trim())
  );

  for (const fc of bundle.flashcards ?? []) {
    const frontClean = (fc.front || "").trim();
    if (!frontClean || cardFronts.has(frontClean)) continue;
    let deckId = deckMap.get(fc.deckName) ?? 1;
    if (fc.deckName && !deckMap.has(fc.deckName)) {
      db.run(
        "INSERT OR IGNORE INTO decks (name, description, created_at) VALUES (?, '', ?)",
        [fc.deckName, nowIso]
      );
      const dRes = db.exec("SELECT id FROM decks WHERE name = ?", [
        fc.deckName,
      ]);
      deckId = Number(dRes[0]?.values[0]?.[0] ?? 1);
      deckMap.set(fc.deckName, deckId);
    }

    const qId = fc.questionTitle ? titleToId.get(fc.questionTitle) ?? null : null;
    db.run(
      `INSERT INTO flashcards (
        deck_id, question_id, source_excerpt, source_type, card_type, front, back,
        image_webp, image_url, image_citation, fsrs_state_json, due_date, reps, lapses, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      [
        deckId,
        qId,
        fc.sourceExcerpt || "",
        fc.sourceType || "manual",
        fc.cardType || "basic",
        frontClean,
        fc.back || "",
        fc.imageWebp ?? null,
        fc.imageUrl || "",
        fc.imageCitation || "",
        createInitialFsrsState(),
        nowIso,
        nowIso,
      ]
    );
    const insertedCardId = Number(
      db.exec("SELECT last_insert_rowid()")[0].values[0][0]
    );
    for (const t of fc.tags ?? []) {
      db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
        t.name,
        t.category || "custom",
      ]);
      const tRow = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [
        t.name,
      ]);
      const tId = Number(tRow[0]?.values[0]?.[0] ?? 0);
      if (tId) {
        db.run(
          "INSERT OR IGNORE INTO flashcard_tags (flashcard_id, tag_id) VALUES (?, ?)",
          [insertedCardId, tId]
        );
      }
    }
    cardFronts.add(frontClean);
    importedFlashcards++;
  }

  // Deduplicate prompts by title
  const existingPromptsRes = db.exec("SELECT title FROM prompts");
  const promptTitles = new Set<string>(
    (existingPromptsRes[0]?.values ?? []).map((r) => String(r[0]).trim())
  );
  for (const p of bundle.prompts ?? []) {
    const t = (p.title || "").trim();
    if (!t || promptTitles.has(t)) continue;
    db.run(
      "INSERT INTO prompts (title, prompt_text, mode, is_default, created_at) VALUES (?, ?, ?, 0, ?)",
      [t, p.promptText, p.mode || "general", nowIso]
    );
    promptTitles.add(t);
    importedPrompts++;
  }

  await persistDb();
  return { importedQuestions, importedFlashcards, importedPrompts };
}

export async function importFlashcardsFromFile(
  file: File,
  targetDeckId: number
): Promise<number> {
  const text = await file.text();
  const trimmed = text.trim();

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as
      | ColabShareBundle
      | Array<{ front: string; back: string; cardType?: "basic" | "cloze" }>;
    if (!Array.isArray(parsed) && parsed.flashcards) {
      const decks = await getAllDecks();
      const targetDeckName =
        decks.find((d) => d.id === targetDeckId)?.name || "USMLE High-Yield";
      const res = await importColabBundle({
        ...parsed,
        questions: undefined,
        prompts: undefined,
        flashcards: parsed.flashcards.map((f) => ({
          ...f,
          deckName: targetDeckName,
        })),
      });
      return res.importedFlashcards;
    }
    if (Array.isArray(parsed)) {
      let count = 0;
      for (const item of parsed) {
        if (!item.front?.trim()) continue;
        await createFlashcard({
          deckId: targetDeckId,
          questionId: null,
          sourceExcerpt: "",
          sourceType: "manual",
          cardType:
            item.cardType === "cloze" || /\{\{c\d+::/.test(item.front)
              ? "cloze"
              : "basic",
          front: item.front.trim(),
          back: (item.back || "").trim(),
        });
        count++;
      }
      return count;
    }
  }

  // Parse CSV (Anki Front,Back,Tags or semicolon-separated)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && /^"?front"?[,;]/i.test(line)) continue;
    const cols: string[] = [];
    let cur = "";
    let inQuotes = false;
    const sep = line.includes("\t") ? "\t" : ",";
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '"') {
        if (inQuotes && line[c + 1] === '"') {
          cur += '"';
          c++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        cols.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    cols.push(cur);

    const front = (cols[0] || "").replace(/<br\s*\/?>/gi, "\n").trim();
    const back = (cols[1] || "").replace(/<br\s*\/?>/gi, "\n").trim();
    if (!front) continue;
    await createFlashcard({
      deckId: targetDeckId,
      questionId: null,
      sourceExcerpt: "",
      sourceType: "manual",
      cardType: /\{\{c\d+::/.test(front) ? "cloze" : "basic",
      front,
      back,
    });
    count++;
  }
  return count;
}

export async function getAnalyticsData(): Promise<AnalyticsData> {
  const db = await getDb();

  const totalQ = Number(
    db.exec("SELECT COUNT(*) FROM questions")[0]?.values[0]?.[0] ?? 0
  );
  const attemptsRow = db.exec(
    "SELECT COUNT(*), SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END), SUM(CASE WHEN hint_used = 1 THEN 1 ELSE 0 END) FROM block_items WHERE answered_at IS NOT NULL"
  )[0]?.values[0];
  const totalAttempts = Number(attemptsRow?.[0] ?? 0);
  const totalCorrect = Number(attemptsRow?.[1] ?? 0);
  const totalHintsUsed = Number(attemptsRow?.[2] ?? 0);
  const overallAccuracy =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const completedBlocks = Number(
    db.exec("SELECT COUNT(*) FROM blocks WHERE status = 'completed'")[0]
      ?.values[0]?.[0] ?? 0
  );

  const nowIso = new Date().toISOString();
  const dueFlashcards = Number(
    db.exec(
      "SELECT COUNT(*) FROM flashcards WHERE COALESCE(unlock_status, 'unlocked') = 'unlocked' AND due_date <= ?",
      [nowIso]
    )[0]?.values[0]?.[0] ?? 0
  );
  const totalFlashcards = Number(
    db.exec("SELECT COUNT(*) FROM flashcards")[0]?.values[0]?.[0] ?? 0
  );

  const tagRes = db.exec(`
    SELECT t.name, t.category,
           COUNT(bi.id) as total_attempts,
           SUM(CASE WHEN bi.is_correct = 1 THEN 1 ELSE 0 END) as correct_attempts
    FROM tags t
    INNER JOIN question_tags qt ON qt.tag_id = t.id
    INNER JOIN block_items bi ON bi.question_id = qt.question_id AND bi.answered_at IS NOT NULL
    GROUP BY t.id
    HAVING total_attempts > 0
    ORDER BY (CAST(correct_attempts AS REAL) / total_attempts) ASC, total_attempts DESC
  `);
  const byTag = (tagRes[0]?.values ?? []).map((r) => {
    const tot = Number(r[2]);
    const cor = Number(r[3] ?? 0);
    return {
      name: String(r[0]),
      category: String(r[1]),
      totalAttempts: tot,
      correctAttempts: cor,
      accuracy: tot > 0 ? Math.round((cor / tot) * 100) : 0,
    };
  });

  const blockRes = db.exec(`
    SELECT b.id, b.name, b.created_at, b.total_questions,
           COUNT(CASE WHEN bi.answered_at IS NOT NULL THEN 1 END) as answered,
           SUM(CASE WHEN bi.is_correct = 1 THEN 1 ELSE 0 END) as correct
    FROM blocks b
    LEFT JOIN block_items bi ON bi.block_id = b.id
    WHERE b.status = 'completed'
    GROUP BY b.id
    ORDER BY b.created_at ASC
  `);
  const blockTrend = (blockRes[0]?.values ?? []).map((r) => {
    const ans = Number(r[4] ?? 0);
    const cor = Number(r[5] ?? 0);
    return {
      id: Number(r[0]),
      name: String(r[1]),
      date: String(r[2]).slice(0, 10),
      totalQuestions: Number(r[3]),
      accuracy: ans > 0 ? Math.round((cor / ans) * 100) : 0,
    };
  });

  const errRes = db.exec(`
    SELECT error_reason, COUNT(*) as cnt
    FROM questions
    WHERE error_reason != '' AND error_reason IS NOT NULL
    GROUP BY error_reason
    ORDER BY cnt DESC
  `);
  const errorBreakdown = (errRes[0]?.values ?? []).map((r) => ({
    reason: String(r[0]),
    count: Number(r[1]),
  }));

  const stepRes = db.exec(`
    SELECT q.step,
           COUNT(DISTINCT q.id) as q_count,
           COUNT(bi.id) as attempts,
           SUM(CASE WHEN bi.is_correct = 1 THEN 1 ELSE 0 END) as correct
    FROM questions q
    LEFT JOIN block_items bi ON bi.question_id = q.id AND bi.answered_at IS NOT NULL
    GROUP BY q.step
  `);
  const byStep = (stepRes[0]?.values ?? []).map((r) => {
    const att = Number(r[2] ?? 0);
    const cor = Number(r[3] ?? 0);
    return {
      step: String(r[0]),
      questionCount: Number(r[1]),
      accuracy: att > 0 ? Math.round((cor / att) * 100) : null,
    };
  });

  const sessionAggRow = db.exec(`
    SELECT COUNT(*), COALESCE(SUM(duration_sec), 0)
    FROM study_sessions
    WHERE ended_at IS NOT NULL
  `)[0]?.values[0];
  const totalCheckinSessions = Number(sessionAggRow?.[0] ?? 0);
  const totalCheckinTimeSec = Number(sessionAggRow?.[1] ?? 0);

  const recentSessionRes = db.exec(`
    SELECT id, station_id, station_label, method, activity_view, started_at, ended_at, duration_sec, notes, created_at,
           folder_id, block_id, goal_questions
    FROM study_sessions
    ORDER BY started_at DESC, id DESC
    LIMIT 12
  `);
  const recentStudySessions = (recentSessionRes[0]?.values ?? []).map(
    mapStudySessionRow
  );

  return {
    totalQuestions: totalQ,
    totalAnsweredAttempts: totalAttempts,
    overallAccuracy,
    completedBlocks,
    dueFlashcards,
    totalFlashcards,
    totalHintsUsed,
    totalCheckinSessions,
    totalCheckinTimeSec,
    recentStudySessions,
    byTag,
    blockTrend,
    errorBreakdown,
    byStep,
  };
}

export async function getAnalyticsPeriodMetrics(options: {
  preset: AnalyticsPeriodPreset;
  startDate?: string;
  endDate?: string;
}): Promise<AnalyticsPeriodMetrics> {
  const db = await getDb();
  const now = new Date();
  let startMs = 0;
  let endMs = now.getTime();

  if (options.preset === "24h") {
    startMs = now.getTime() - 24 * 60 * 60 * 1000;
  } else if (options.preset === "7d") {
    startMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  } else if (options.preset === "30d") {
    startMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  } else if (options.preset === "6m") {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 6);
    startMs = d.getTime();
  } else if (options.preset === "1y") {
    const d = new Date(now);
    d.setFullYear(d.getFullYear() - 1);
    startMs = d.getTime();
  } else if (options.preset === "custom") {
    if (options.startDate) {
      startMs = new Date(`${options.startDate}T00:00:00`).getTime();
    }
    if (options.endDate) {
      endMs = new Date(`${options.endDate}T23:59:59.999`).getTime();
    }
  }

  const res = db.exec(`
    SELECT bi.is_correct, bi.time_spent_sec, bi.answered_at,
           b.time_elapsed_sec,
           (SELECT COUNT(*) FROM block_items bi2 WHERE bi2.block_id = b.id AND bi2.answered_at IS NOT NULL) as block_ans_cnt
    FROM block_items bi
    INNER JOIN blocks b ON b.id = bi.block_id
    WHERE bi.answered_at IS NOT NULL
  `);

  let solvedCount = 0;
  let correctCount = 0;
  let totalTimeSec = 0;

  for (const row of res[0]?.values ?? []) {
    const answeredAtStr = String(row[2] || "");
    const ts = Date.parse(answeredAtStr);
    if (Number.isNaN(ts)) continue;
    if (options.preset !== "all") {
      if (ts < startMs || ts > endMs) continue;
    }

    solvedCount += 1;
    if (Number(row[0] ?? 0) === 1) {
      correctCount += 1;
    }
    const itemTime = Number(row[1] ?? 0);
    if (itemTime > 0) {
      totalTimeSec += itemTime;
    } else {
      // Proportional fallback for legacy answered items saved before per-question tracking
      const blockElapsed = Number(row[3] ?? 0);
      const blockAnsweredCount = Math.max(1, Number(row[4] ?? 1));
      if (blockElapsed > 0) {
        totalTimeSec += Math.round(blockElapsed / blockAnsweredCount);
      }
    }
  }

  const sessRes = db.exec(`
    SELECT method, started_at, duration_sec
    FROM study_sessions
    WHERE ended_at IS NOT NULL
  `);
  let checkinSessionsCount = 0;
  let checkinTotalTimeSec = 0;
  const checkinByMethod = { button: 0, qr: 0, nfc: 0, url: 0 };

  for (const row of sessRes[0]?.values ?? []) {
    const startedTs = Date.parse(String(row[1] || ""));
    if (Number.isNaN(startedTs)) continue;
    if (options.preset !== "all") {
      if (startedTs < startMs || startedTs > endMs) continue;
    }
    const method = String(row[0] || "button") as StudyCheckinMethod;
    const dur = Math.max(0, Number(row[2] ?? 0));
    checkinSessionsCount += 1;
    checkinTotalTimeSec += dur;
    if (method in checkinByMethod) {
      checkinByMethod[method] += dur;
    } else {
      checkinByMethod.button += dur;
    }
  }

  return {
    preset: options.preset,
    startDate:
      options.startDate || (startMs ? new Date(startMs).toISOString().slice(0, 10) : ""),
    endDate: options.endDate || now.toISOString().slice(0, 10),
    solvedCount,
    correctCount,
    accuracy: solvedCount > 0 ? Math.round((correctCount / solvedCount) * 100) : 0,
    totalTimeSec,
    avgTimePerQuestionSec:
      solvedCount > 0 ? Math.round(totalTimeSec / solvedCount) : 0,
    checkinSessionsCount,
    checkinTotalTimeSec,
    checkinByMethod,
  };
}

export async function exportSqliteFile(): Promise<Blob> {
  const db = await getDb();
  const data = db.export();
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  return new Blob([buffer], { type: "application/x-sqlite3" });
}

export async function importSqliteBytes(bytes: Uint8Array): Promise<void> {
  const SQL = await initSqlJs({
    locateFile: () => "/sql-wasm.wasm",
    useOldExtensionFunctions: false,
  });
  const newDb = new SQL.Database(bytes);
  newDb.exec("SELECT count(*) FROM questions");
  createSchema(newDb);
  dbInstance = newDb;
  await persistDb();
}

export async function importSqliteFile(file: File): Promise<void> {
  const buf = await file.arrayBuffer();
  await importSqliteBytes(new Uint8Array(buf));
}

export async function resetDemoDatabase(): Promise<void> {
  const SQL = await initSqlJs({
    locateFile: () => "/sql-wasm.wasm",
    useOldExtensionFunctions: false,
  });
  const db = new SQL.Database();
  createSchema(db);
  seedDemoData(db);
  dbInstance = db;
  await persistDb();
}

export async function buildRestorePointSnapshot(options: {
  label?: string;
  trigger?: RestorePointPayload["trigger"];
  domains?: RestoreDomain[];
}): Promise<RestorePointPayload> {
  const domains: RestoreDomain[] =
    options.domains && options.domains.length > 0
      ? options.domains
      : ["questions", "flashcards", "notes", "config"];

  const incQuestions = domains.includes("questions");
  const incFlashcards = domains.includes("flashcards");
  const incNotes = domains.includes("notes");
  const incConfig = domains.includes("config");

  const [
    questions,
    decks,
    flashcards,
    studyNotes,
    noteTemplates,
    prompts,
    prefs,
    allTags,
    studyStations,
    studySessions,
  ] = await Promise.all([
    incQuestions ? getAllQuestions() : Promise.resolve([]),
    incFlashcards ? getAllDecks() : Promise.resolve([]),
    incFlashcards ? getAllFlashcards() : Promise.resolve([]),
    incNotes ? getAllStudyNotes() : Promise.resolve([]),
    incNotes ? getAllNoteTemplates() : Promise.resolve([]),
    incConfig ? getAllPrompts() : Promise.resolve([]),
    incConfig ? getPreferences() : Promise.resolve(null),
    getAllTags(),
    incConfig ? getAllStudyStations() : Promise.resolve([]),
    incConfig ? getAllStudySessions() : Promise.resolve([]),
  ]);

  const db = await getDb();

  // Read extended tables for Schema v3 snapshots
  const foldersRes = incConfig
    ? db.exec(
        `SELECT id, name, description, scope, phase, color_token, icon_name, cover_image_webp, cover_image_url, match_mode, sort_order, is_pinned
         FROM similarity_folders ORDER BY sort_order ASC, id ASC`
      )
    : [];
  const qIdToTitle = new Map(questions.map((q) => [q.id, q.title]));
  const noteIdToCode = new Map(
    studyNotes.map((n) => [n.id, n.referenceCode || n.title])
  );
  const cardIdToFront = new Map(flashcards.map((f) => [f.id, f.front]));

  const similarityFolders: RestorePointPayload["similarityFolders"] = incConfig
    ? (foldersRes[0]?.values ?? []).map((r) => {
        const fid = Number(r[0]);
        const ftRes = db.exec(
          `SELECT t.name FROM tags t INNER JOIN similarity_folder_tags sft ON sft.tag_id = t.id WHERE sft.folder_id = ?`,
          [fid]
        );
        const fiRes = db.exec(
          `SELECT item_type, item_id, pin_mode FROM similarity_folder_items WHERE folder_id = ?`,
          [fid]
        );
        const incQ: string[] = [];
        const excQ: string[] = [];
        const incN: string[] = [];
        const excN: string[] = [];
        for (const ir of fiRes[0]?.values ?? []) {
          const t = String(ir[0]);
          const iid = Number(ir[1]);
          const pm = String(ir[2]);
          if (t === "question") {
            const title = qIdToTitle.get(iid);
            if (title) (pm === "exclude" ? excQ : incQ).push(title);
          } else if (t === "note") {
            const key = noteIdToCode.get(iid);
            if (key) (pm === "exclude" ? excN : incN).push(key);
          }
        }
        return {
          name: String(r[1]),
          description: String(r[2] ?? ""),
          scope: String(r[3] || "both") as FolderScope,
          phase: String(r[4] || "consolidation") as StudyPhase,
          colorToken: String(r[5] || "sky") as FolderColorToken,
          iconName: String(r[6] || "Folder"),
          coverImageWebp: r[7] ? String(r[7]) : null,
          coverImageUrl: String(r[8] ?? ""),
          matchMode: String(r[9] || "any_tag") as FolderMatchMode,
          sortOrder: Number(r[10] ?? 0),
          isPinned: Boolean(r[11]),
          tagNames: (ftRes[0]?.values ?? []).map((tr) => String(tr[0])),
          includedQuestionTitles: incQ,
          excludedQuestionTitles: excQ,
          includedNoteCodes: incN,
          excludedNoteCodes: excN,
        };
      })
    : undefined;

  const rulesRes = incFlashcards
    ? db.exec(
        `SELECT r.question_id, r.release_mode, r.max_cards_to_release, r.option_card_map_json
         FROM question_flashcard_rules r`
      )
    : [];
  const questionFlashcardRules: RestorePointPayload["questionFlashcardRules"] =
    incFlashcards
      ? (rulesRes[0]?.values ?? [])
          .map((r) => {
            const qTitle = qIdToTitle.get(Number(r[0]));
            if (!qTitle) return null;
            const optCardIds = JSON.parse(String(r[3] || "{}")) as Record<
              string,
              number[]
            >;
            const optionCardFronts: Record<string, string[]> = {};
            for (const [letter, ids] of Object.entries(optCardIds)) {
              optionCardFronts[letter] = (ids || [])
                .map((cid) => cardIdToFront.get(cid) || "")
                .filter(Boolean);
            }
            return {
              questionTitle: qTitle,
              releaseMode: String(r[1] || "immediate") as FlashcardReleaseMode,
              maxCardsToRelease: Number(r[2] ?? 0),
              optionCardFronts,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : undefined;

  const savedViewsRes = incConfig
    ? db.exec(
        `SELECT entity_type, name, view_mode, group_by, sort_by, sort_dir, visible_columns_json, filters_json, is_default
         FROM saved_views ORDER BY id ASC`
      )
    : [];
  const savedViews: RestorePointPayload["savedViews"] = incConfig
    ? (savedViewsRes[0]?.values ?? []).map((r) => ({
        entityType: String(r[0]) as CollectionEntityType,
        name: String(r[1]),
        viewMode: String(r[2] || "cards") as CollectionViewMode,
        groupBy: String(r[3] || "none"),
        sortBy: String(r[4] || "updated_desc"),
        sortDir: (String(r[5] || "desc") === "asc" ? "asc" : "desc") as "asc" | "desc",
        visibleColumns: JSON.parse(String(r[6] || "[]")) as string[],
        filtersJson: String(r[7] || "{}"),
        isDefault: Boolean(r[8]),
      }))
    : undefined;

  const linksRes = incNotes
    ? db.exec(
        `SELECT source_type, source_id, target_type, target_id, relation_kind, context_label FROM content_links`
      )
    : [];
  const resolveEntityKey = (type: string, id: number): string | null => {
    if (type === "question") return qIdToTitle.get(id) ?? null;
    if (type === "note") return noteIdToCode.get(id) ?? null;
    if (type === "flashcard") return cardIdToFront.get(id) ?? null;
    return null;
  };
  const contentLinks: RestorePointPayload["contentLinks"] = incNotes
    ? (linksRes[0]?.values ?? [])
        .map((r) => {
          const st = String(r[0]) as ContentEntityType;
          const tt = String(r[2]) as ContentEntityType;
          const sk = resolveEntityKey(st, Number(r[1]));
          const tk = resolveEntityKey(tt, Number(r[3]));
          if (!sk || !tk) return null;
          return {
            sourceType: st,
            sourceKey: sk,
            targetType: tt,
            targetKey: tk,
            relationKind: String(r[4] || "citation") as "citation" | "unlock_source" | "related",
            contextLabel: String(r[5] ?? ""),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : undefined;

  const nowIso = new Date().toISOString();
  const id = `rp_${nowIso.replace(/[:.]/g, "-")}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  return {
    schemaVersion: 3,
    id,
    createdAt: nowIso,
    label: options.label?.trim() || `Restore Point ${nowIso.slice(0, 16).replace("T", " ")}`,
    trigger: options.trigger ?? "manual",
    domains,
    counts: {
      questions: questions.length,
      flashcards: flashcards.length,
      notes: studyNotes.length,
      prompts: prompts.length,
    },
    tagsCatalog: allTags.map((t) => ({ name: t.name, category: t.category })),
    questions: incQuestions
      ? questions.map((q) => ({
          title: q.title,
          clinicalSummary: q.clinicalSummary,
          step: q.step,
          stemEn: q.stemEn,
          stemTranslated: q.stemTranslated,
          translatedLang: q.translatedLang,
          labsText: q.labsText,
          options: q.options,
          correctOption: q.correctOption,
          hint: q.hint,
          explanation: q.explanation,
          notes: q.notes,
          sourceUrl: q.sourceUrl,
          clinicalImageWebp: q.clinicalImageWebp,
          imageUrl: q.imageUrl,
          imageCitation: q.imageCitation,
          rating: q.rating,
          difficultyFeedback: q.difficultyFeedback,
          reviewComment: q.reviewComment,
          lastReviewedBy: q.lastReviewedBy,
          lastReviewedAt: q.lastReviewedAt,
          isPinned: q.isPinned,
          tags: q.tags.map((t) => ({ name: t.name, category: t.category })),
        }))
      : undefined,
    studyNotes: incNotes
      ? studyNotes.map((n) => ({
          questionTitle: n.questionTitle ?? null,
          referenceCode: n.referenceCode,
          title: n.title,
          content: n.content,
          step: n.step,
          tagsText: n.tagsText,
          tags: (n.tags ?? []).map((t) => ({ name: t.name, category: t.category })),
          imageWebp: n.imageWebp,
          imageUrl: n.imageUrl,
          imageCitation: n.imageCitation,
          images: n.images,
          attachments: n.attachments,
          coverImageIndex: n.coverImageIndex,
          audioClips: n.audioClips,
          isPinned: n.isPinned,
          isArchived: n.isArchived,
          createdLocation: n.createdLocation,
          attachmentLayout: n.attachmentLayout,
          createdAt: n.createdAt,
        }))
      : undefined,
    noteTemplates: incNotes
      ? noteTemplates.map((t) => ({
          name: t.name,
          category: t.category,
          content: t.content,
          defaultTags: t.defaultTags,
        }))
      : undefined,
    decks: incFlashcards
      ? decks.map((d) => ({ name: d.name, description: d.description }))
      : undefined,
    flashcards: incFlashcards
      ? flashcards.map((f) => ({
          deckName: f.deckName || "USMLE High-Yield",
          questionTitle: f.questionTitle ?? null,
          sourceExcerpt: f.sourceExcerpt,
          sourceType: f.sourceType,
          cardType: f.cardType,
          front: f.front,
          back: f.back,
          imageWebp: f.imageWebp,
          imageUrl: f.imageUrl,
          imageCitation: f.imageCitation,
          fsrsStateJson: f.fsrsStateJson,
          dueDate: f.dueDate,
          reps: f.reps,
          lapses: f.lapses,
          unlockStatus: f.unlockStatus,
          unlockTrigger: f.unlockTrigger,
          unlockOptionLetter: f.unlockOptionLetter,
          unlockedAt: f.unlockedAt,
          isPinned: f.isPinned,
          tags: (f.tags ?? []).map((t) => ({ name: t.name, category: t.category })),
        }))
      : undefined,
    similarityFolders,
    questionFlashcardRules,
    contentLinks,
    savedViews,
    studyStations: incConfig
      ? studyStations.map((s) => ({
          code: s.code,
          label: s.label,
          defaultActivity: s.defaultActivity,
        }))
      : undefined,
    studySessions: incConfig
      ? studySessions.map((s) => ({
          stationLabel: s.stationLabel,
          method: s.method,
          activityView: s.activityView,
          startedAt: s.startedAt,
          endedAt: s.endedAt,
          durationSec: s.durationSec,
          notes: s.notes,
        }))
      : undefined,
    config:
      incConfig && prefs
        ? {
            preferences: {
              uiLang: prefs.uiLang,
              targetLang: prefs.targetLang,
              darkMode: prefs.darkMode,
              reviewerName: prefs.reviewerName || "",
              timezone: prefs.timezone || detectDeviceTimezone(),
              defaultNoteAttachmentLayout:
                prefs.defaultNoteAttachmentLayout || "below",
              aiProvider: prefs.aiProvider || "auto",
              aiAutoFallback: prefs.aiAutoFallback ?? true,
              aiFallbackOrder: prefs.aiFallbackOrder || [
                "gemini",
                "openai",
                "claude",
              ],
              aiAttachmentLangMode: prefs.aiAttachmentLangMode || "en",
              autosaveDrafts: prefs.autosaveDrafts ?? true,
              defaultFlashcardReleaseMode:
                prefs.defaultFlashcardReleaseMode || "immediate",
              activeStudyPhase: prefs.activeStudyPhase || "consolidation",
              viewPrefsQuestionsJson: prefs.viewPrefsQuestionsJson || "",
              viewPrefsFlashcardsJson: prefs.viewPrefsFlashcardsJson || "",
              viewPrefsNotesJson: prefs.viewPrefsNotesJson || "",
            },
            prompts: prompts.map((p) => ({
              title: p.title,
              promptText: p.promptText,
              mode: p.mode,
            })),
          }
        : undefined,
  };
}

export async function restoreFromSnapshot(
  snapshot: RestorePointPayload,
  domainsToRestore: RestoreDomain[]
): Promise<{ restored: RestoreDomain[] }> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const restored: RestoreDomain[] = [];

  // Restore independent tags catalog if present
  for (const t of snapshot.tagsCatalog ?? []) {
    if (!t.name?.trim()) continue;
    db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
      t.name.trim(),
      t.category || "custom",
    ]);
  }

  // 1. Restore Questions & Tags independently (preserves Study Notes, Flashcards, Config & Prompts)
  if (domainsToRestore.includes("questions") && snapshot.questions) {
    const existingRes = db.exec("SELECT id, stem_en, title FROM questions");
    const stemToExistingId = new Map<string, number>();
    const titleToExistingId = new Map<string, number>();
    const existingIds = new Set<number>();
    for (const row of existingRes[0]?.values ?? []) {
      const id = Number(row[0]);
      existingIds.add(id);
      stemToExistingId.set(String(row[1]).trim(), id);
      titleToExistingId.set(String(row[2]).trim(), id);
    }

    const keptIds = new Set<number>();

    for (const q of snapshot.questions) {
      const stemKey = (q.stemEn || "").trim();
      const matchedId =
        stemToExistingId.get(stemKey) ?? titleToExistingId.get((q.title || "").trim());

      let qId: number;
      if (matchedId) {
        qId = matchedId;
        db.run(
          `UPDATE questions SET
            title = ?, clinical_summary = ?, step = ?, stem_en = ?, stem_pt = ?,
            translated_lang = ?, labs_text = ?, options_json = ?, correct_option = ?,
            hint = ?, explanation = ?, notes = ?, source_url = ?, clinical_image_webp = ?,
            image_url = ?, image_citation = ?,
            rating = ?, difficulty_feedback = ?, review_comment = ?,
            last_reviewed_by = ?, last_reviewed_at = ?, is_pinned = COALESCE(?, is_pinned)
          WHERE id = ?`,
          [
            q.title,
            q.clinicalSummary || "",
            q.step || "Step 1",
            q.stemEn,
            q.stemTranslated || "",
            q.translatedLang || "pt-BR",
            q.labsText || "",
            JSON.stringify(q.options || []),
            q.correctOption || "A",
            q.hint || "",
            q.explanation || "",
            q.notes || "",
            q.sourceUrl || "",
            q.clinicalImageWebp ?? null,
            q.imageUrl || "",
            q.imageCitation || "",
            q.rating ?? 0,
            q.difficultyFeedback || "",
            q.reviewComment || "",
            q.lastReviewedBy || "",
            q.lastReviewedAt || "",
            q.isPinned === undefined ? null : q.isPinned ? 1 : 0,
            qId,
          ]
        );
        db.run("DELETE FROM question_tags WHERE question_id = ?", [qId]);
      } else {
        db.run(
          `INSERT INTO questions (
            title, clinical_summary, step, stem_en, stem_pt, translated_lang, labs_text,
            options_json, correct_option, hint, explanation, notes, source_url,
            clinical_image_webp, image_url, image_citation, error_reason, is_flagged, rating, difficulty_feedback,
            review_comment, last_reviewed_by, last_reviewed_at, is_pinned, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?, ?, ?, ?, ?, ?, ?)`,
          [
            q.title,
            q.clinicalSummary || "",
            q.step || "Step 1",
            q.stemEn,
            q.stemTranslated || "",
            q.translatedLang || "pt-BR",
            q.labsText || "",
            JSON.stringify(q.options || []),
            q.correctOption || "A",
            q.hint || "",
            q.explanation || "",
            q.notes || "",
            q.sourceUrl || "",
            q.clinicalImageWebp ?? null,
            q.imageUrl || "",
            q.imageCitation || "",
            q.rating ?? 0,
            q.difficultyFeedback || "",
            q.reviewComment || "",
            q.lastReviewedBy || "",
            q.lastReviewedAt || "",
            q.isPinned ? 1 : 0,
            nowIso,
          ]
        );
        qId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
      }

      keptIds.add(qId);

      for (const t of q.tags ?? []) {
        db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
          t.name,
          t.category || "custom",
        ]);
        const tRow = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [
          t.name,
        ]);
        const tId = Number(tRow[0]?.values[0]?.[0]);
        if (tId) {
          db.run(
            "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)",
            [qId, tId]
          );
        }
      }
    }

    // Remove questions not in snapshot without deleting study_notes or flashcards
    for (const oldId of existingIds) {
      if (!keptIds.has(oldId)) {
        db.run("UPDATE study_notes SET question_id = NULL WHERE question_id = ?", [oldId]);
        db.run("UPDATE flashcards SET question_id = NULL WHERE question_id = ?", [oldId]);
        db.run("DELETE FROM questions WHERE id = ?", [oldId]);
      }
    }

    restored.push("questions");
  }

  // Helper map of current question titles -> id for linking notes & flashcards
  const qTitleRes = db.exec("SELECT id, title FROM questions");
  const currentTitleToId = new Map<string, number>();
  for (const r of qTitleRes[0]?.values ?? []) {
    currentTitleToId.set(String(r[1]).trim(), Number(r[0]));
  }

  // 2. Restore Flashcards & Decks independently (including FSRS schedule & tags)
  if (domainsToRestore.includes("flashcards") && snapshot.flashcards) {
    db.run("DELETE FROM flashcards");
    db.run("DELETE FROM decks");
    db.run(
      "INSERT OR IGNORE INTO decks (id, name, description, created_at) VALUES (1, 'USMLE High-Yield', 'Default collaborative USMLE deck', ?)",
      [nowIso]
    );

    for (const d of snapshot.decks ?? []) {
      db.run(
        "INSERT OR IGNORE INTO decks (name, description, created_at) VALUES (?, ?, ?)",
        [d.name, d.description || "", nowIso]
      );
    }

    const deckMap = new Map<string, number>();
    const deckRes = db.exec("SELECT id, name FROM decks");
    for (const r of deckRes[0]?.values ?? []) {
      deckMap.set(String(r[1]), Number(r[0]));
    }

    for (const fc of snapshot.flashcards) {
      let deckId = deckMap.get(fc.deckName) ?? 1;
      if (fc.deckName && !deckMap.has(fc.deckName)) {
        db.run(
          "INSERT OR IGNORE INTO decks (name, description, created_at) VALUES (?, '', ?)",
          [fc.deckName, nowIso]
        );
        const dRes = db.exec("SELECT id FROM decks WHERE name = ?", [fc.deckName]);
        deckId = Number(dRes[0]?.values[0]?.[0] ?? 1);
        deckMap.set(fc.deckName, deckId);
      }

      const qId = fc.questionTitle
        ? currentTitleToId.get(fc.questionTitle.trim()) ?? null
        : null;

      db.run(
        `INSERT INTO flashcards (
          deck_id, question_id, source_excerpt, source_type, card_type, front, back,
          image_webp, image_url, image_citation, fsrs_state_json, due_date, reps, lapses,
          unlock_status, unlock_trigger, unlock_option_letter, unlocked_at, is_pinned, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          deckId,
          qId,
          fc.sourceExcerpt || "",
          fc.sourceType || "manual",
          fc.cardType || "basic",
          fc.front,
          fc.back || "",
          fc.imageWebp ?? null,
          fc.imageUrl || "",
          fc.imageCitation || "",
          fc.fsrsStateJson || createInitialFsrsState(),
          fc.dueDate || nowIso,
          fc.reps ?? 0,
          fc.lapses ?? 0,
          fc.unlockStatus || "unlocked",
          fc.unlockTrigger || "immediate",
          fc.unlockOptionLetter || "",
          fc.unlockedAt || nowIso,
          fc.isPinned ? 1 : 0,
          nowIso,
        ]
      );
      const insertedCardId = Number(
        db.exec("SELECT last_insert_rowid()")[0].values[0][0]
      );
      for (const t of fc.tags ?? []) {
        db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
          t.name,
          t.category || "custom",
        ]);
        const tRow = db.exec(
          "SELECT id FROM tags WHERE LOWER(name) = LOWER(?)",
          [t.name]
        );
        const tId = Number(tRow[0]?.values[0]?.[0] ?? 0);
        if (tId) {
          db.run(
            "INSERT OR IGNORE INTO flashcard_tags (flashcard_id, tag_id) VALUES (?, ?)",
            [insertedCardId, tId]
          );
        }
      }
    }
    restored.push("flashcards");
  }

  // 3. Restore Study Notes & Note Templates independently
  if (domainsToRestore.includes("notes") && snapshot.studyNotes) {
    db.run("DELETE FROM study_notes");
    for (const n of snapshot.studyNotes) {
      const qId = n.questionTitle
        ? currentTitleToId.get(n.questionTitle.trim()) ?? null
        : null;
      const imgs =
        n.images && n.images.length > 0
          ? n.images
          : n.imageWebp || n.imageUrl
          ? [
              {
                imageWebp: n.imageWebp ?? null,
                imageUrl: n.imageUrl || "",
                imageCitation: n.imageCitation || "",
              },
            ]
          : [];
      const coverIdx = Math.max(
        0,
        Math.min(Math.max(0, imgs.length - 1), n.coverImageIndex ?? 0)
      );
      db.run(
        `INSERT INTO study_notes (question_id, reference_code, title, content, step, tags_text, image_webp, image_url, image_citation, images_json, cover_image_index, audio_clips_json, is_pinned, is_archived, created_location, attachment_layout, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          qId,
          n.referenceCode || "",
          n.title || "Study Note",
          n.content,
          n.step || "General",
          n.tagsText || "",
          imgs[coverIdx]?.imageWebp ?? n.imageWebp ?? null,
          imgs[coverIdx]?.imageUrl ?? n.imageUrl ?? "",
          imgs[coverIdx]?.imageCitation ?? n.imageCitation ?? "",
          JSON.stringify(imgs),
          coverIdx,
          JSON.stringify(n.audioClips ?? []),
          n.isPinned ? 1 : 0,
          n.isArchived ? 1 : 0,
          n.createdLocation || "",
          n.attachmentLayout || "below",
          n.createdAt || nowIso,
          nowIso,
        ]
      );
      const insertedNoteId = Number(
        db.exec("SELECT last_insert_rowid()")[0].values[0][0]
      );
      // Restore attachments if present (v3/v4), else backfill from images
      const atts = n.attachments && n.attachments.length > 0 ? n.attachments : null;
      if (atts) {
        atts.forEach((a, idx) => {
          db.run(
            `INSERT INTO note_attachments (note_id, kind, title, description, source_citation, comments, media_webp, media_url, external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              insertedNoteId,
              a.kind || "image",
              a.title || "",
              a.description || "",
              a.sourceCitation || "",
              a.comments || "",
              a.mediaWebp ?? null,
              a.mediaUrl || "",
              a.externalProvider || "",
              a.timestampLabel || "",
              a.mimeType || "",
              a.isCover ? 1 : 0,
              idx,
              nowIso,
            ]
          );
        });
      } else {
        imgs.forEach((im, idx) => {
          db.run(
            `INSERT INTO note_attachments (note_id, kind, title, description, source_citation, comments, media_webp, media_url, external_provider, timestamp_label, mime_type, is_cover, sort_order, created_at)
             VALUES (?, 'image', ?, ?, ?, ?, ?, ?, '', '', 'image/webp', ?, ?, ?)`,
            [
              insertedNoteId,
              im.title || "",
              im.description || im.caption || "",
              im.sourceCitation || im.imageCitation || "",
              im.comments || "",
              im.imageWebp ?? null,
              im.imageUrl || "",
              idx === coverIdx ? 1 : 0,
              idx,
              nowIso,
            ]
          );
        });
      }
      const explicitIds: number[] = [];
      for (const t of n.tags ?? []) {
        db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
          t.name,
          t.category || "custom",
        ]);
        const tRow = db.exec(
          "SELECT id FROM tags WHERE LOWER(name) = LOWER(?)",
          [t.name]
        );
        const tId = Number(tRow[0]?.values[0]?.[0] ?? 0);
        if (tId) explicitIds.push(tId);
      }
      syncNoteTags(db, insertedNoteId, n.tagsText || "", explicitIds);
    }
    if (snapshot.noteTemplates && snapshot.noteTemplates.length > 0) {
      db.run("DELETE FROM note_templates");
      for (const tpl of snapshot.noteTemplates) {
        db.run(
          "INSERT OR IGNORE INTO note_templates (name, category, content, default_tags, created_at) VALUES (?, ?, ?, ?, ?)",
          [
            tpl.name,
            tpl.category || "Clinical",
            tpl.content || "",
            tpl.defaultTags || "",
            nowIso,
          ]
        );
      }
    }
    restored.push("notes");
  }

  // 4. Restore Preferences, Custom Prompts, Study Stations, Sessions, Similarity Folders & Saved Views
  if (domainsToRestore.includes("config") && snapshot.config) {
    const prefs = snapshot.config.preferences;
    if (prefs) {
      for (const [k, v] of Object.entries(prefs)) {
        if (v !== undefined) {
          db.run(
            "INSERT OR REPLACE INTO app_preferences (key, value) VALUES (?, ?)",
            [k, Array.isArray(v) ? v.join(",") : String(v)]
          );
        }
      }
    }
    if (snapshot.config.prompts) {
      db.run("DELETE FROM prompts");
      for (const p of snapshot.config.prompts) {
        db.run(
          "INSERT INTO prompts (title, prompt_text, mode, is_default, created_at) VALUES (?, ?, ?, 0, ?)",
          [p.title, p.promptText, p.mode || "general", nowIso]
        );
      }
    }
    if (snapshot.studyStations && snapshot.studyStations.length > 0) {
      for (const st of snapshot.studyStations) {
        db.run(
          "INSERT OR IGNORE INTO study_stations (code, label, default_activity, created_at) VALUES (?, ?, ?, ?)",
          [st.code, st.label, st.defaultActivity || "general", nowIso]
        );
      }
    }
    if (snapshot.studySessions && snapshot.studySessions.length > 0) {
      for (const sess of snapshot.studySessions) {
        const dup = db.exec(
          "SELECT id FROM study_sessions WHERE started_at = ? AND station_label = ?",
          [sess.startedAt, sess.stationLabel]
        );
        if (!dup[0]?.values.length) {
          db.run(
            `INSERT INTO study_sessions (station_id, station_label, method, activity_view, started_at, ended_at, duration_sec, notes, created_at)
             VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              sess.stationLabel,
              sess.method || "button",
              sess.activityView || "general",
              sess.startedAt,
              sess.endedAt,
              sess.durationSec ?? 0,
              sess.notes || "",
              nowIso,
            ]
          );
        }
      }
    }
    if (snapshot.similarityFolders) {
      db.run("DELETE FROM similarity_folders");
      const nCodeRes = db.exec("SELECT id, reference_code, title FROM study_notes");
      const nKeyMap = new Map<string, number>();
      for (const r of nCodeRes[0]?.values ?? []) {
        const nid = Number(r[0]);
        if (r[1]) nKeyMap.set(String(r[1]), nid);
        if (r[2]) nKeyMap.set(String(r[2]), nid);
      }
      for (const sf of snapshot.similarityFolders) {
        db.run(
          `INSERT INTO similarity_folders (name, description, scope, phase, color_token, icon_name, cover_image_webp, cover_image_url, match_mode, sort_order, is_pinned, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sf.name,
            sf.description || "",
            sf.scope || "both",
            sf.phase || "consolidation",
            sf.colorToken || "sky",
            sf.iconName || "Folder",
            sf.coverImageWebp ?? null,
            sf.coverImageUrl || "",
            sf.matchMode || "any_tag",
            sf.sortOrder ?? 0,
            sf.isPinned ? 1 : 0,
            nowIso,
            nowIso,
          ]
        );
        const fid = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
        for (const tName of sf.tagNames ?? []) {
          db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, 'custom')", [tName]);
          const tr = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [tName]);
          const tid = Number(tr[0]?.values[0]?.[0] ?? 0);
          if (tid) {
            db.run("INSERT OR IGNORE INTO similarity_folder_tags (folder_id, tag_id) VALUES (?, ?)", [fid, tid]);
          }
        }
        for (const qt of sf.includedQuestionTitles ?? []) {
          const qid = currentTitleToId.get(qt.trim());
          if (qid) db.run("INSERT OR IGNORE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at) VALUES (?, 'question', ?, 'include', ?)", [fid, qid, nowIso]);
        }
        for (const qt of sf.excludedQuestionTitles ?? []) {
          const qid = currentTitleToId.get(qt.trim());
          if (qid) db.run("INSERT OR IGNORE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at) VALUES (?, 'question', ?, 'exclude', ?)", [fid, qid, nowIso]);
        }
        for (const nc of sf.includedNoteCodes ?? []) {
          const nid = nKeyMap.get(nc.trim());
          if (nid) db.run("INSERT OR IGNORE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at) VALUES (?, 'note', ?, 'include', ?)", [fid, nid, nowIso]);
        }
        for (const nc of sf.excludedNoteCodes ?? []) {
          const nid = nKeyMap.get(nc.trim());
          if (nid) db.run("INSERT OR IGNORE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at) VALUES (?, 'note', ?, 'exclude', ?)", [fid, nid, nowIso]);
        }
      }
    }
    if (snapshot.savedViews) {
      db.run("DELETE FROM saved_views");
      for (const sv of snapshot.savedViews) {
        db.run(
          `INSERT INTO saved_views (entity_type, name, view_mode, group_by, sort_by, sort_dir, visible_columns_json, filters_json, is_default, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sv.entityType,
            sv.name,
            sv.viewMode || "cards",
            sv.groupBy || "none",
            sv.sortBy || "updated_desc",
            sv.sortDir || "desc",
            JSON.stringify(sv.visibleColumns || []),
            sv.filtersJson || "{}",
            sv.isDefault ? 1 : 0,
            nowIso,
            nowIso,
          ]
        );
      }
    }
    restored.push("config");
  }

  // 5. Restore Question <-> Flashcard Unlock Rules (when flashcards or config restored)
  if (
    (domainsToRestore.includes("flashcards") || domainsToRestore.includes("config")) &&
    snapshot.questionFlashcardRules
  ) {
    db.run("DELETE FROM question_flashcard_rules");
    const fcFrontRes = db.exec("SELECT id, front FROM flashcards");
    const frontToCardId = new Map<string, number>();
    for (const r of fcFrontRes[0]?.values ?? []) {
      frontToCardId.set(String(r[1]).trim(), Number(r[0]));
    }
    for (const rule of snapshot.questionFlashcardRules) {
      const qId = currentTitleToId.get((rule.questionTitle || "").trim());
      if (!qId) continue;
      const optionCardMap: Record<string, number[]> = {};
      for (const [letter, fronts] of Object.entries(rule.optionCardFronts ?? {})) {
        optionCardMap[letter] = (fronts || [])
          .map((fr) => frontToCardId.get(fr.trim()) || 0)
          .filter((cid) => cid > 0);
      }
      db.run(
        `INSERT OR REPLACE INTO question_flashcard_rules (question_id, release_mode, max_cards_to_release, option_card_map_json, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          qId,
          rule.releaseMode || "immediate",
          rule.maxCardsToRelease ?? 0,
          JSON.stringify(optionCardMap),
          nowIso,
        ]
      );
    }
  }

  // 6. Restore Bi-directional Content Links
  if (
    (domainsToRestore.includes("notes") || domainsToRestore.includes("questions")) &&
    snapshot.contentLinks
  ) {
    db.run("DELETE FROM content_links");
    const nRes = db.exec("SELECT id, reference_code, title FROM study_notes");
    const noteKeyToId = new Map<string, number>();
    for (const r of nRes[0]?.values ?? []) {
      const nid = Number(r[0]);
      if (r[1]) noteKeyToId.set(String(r[1]).trim(), nid);
      if (r[2]) noteKeyToId.set(String(r[2]).trim(), nid);
    }
    const fRes = db.exec("SELECT id, front FROM flashcards");
    const cardFrontToId = new Map<string, number>();
    for (const r of fRes[0]?.values ?? []) {
      cardFrontToId.set(String(r[1]).trim(), Number(r[0]));
    }
    const resolveTargetId = (type: string, key: string): number | null => {
      if (type === "question") return currentTitleToId.get(key.trim()) ?? null;
      if (type === "note") return noteKeyToId.get(key.trim()) ?? null;
      if (type === "flashcard") return cardFrontToId.get(key.trim()) ?? null;
      return null;
    };
    for (const cl of snapshot.contentLinks) {
      const sid = resolveTargetId(cl.sourceType, cl.sourceKey);
      const tid = resolveTargetId(cl.targetType, cl.targetKey);
      if (!sid || !tid) continue;
      db.run(
        `INSERT OR IGNORE INTO content_links (source_type, source_id, target_type, target_id, relation_kind, context_label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          cl.sourceType,
          sid,
          cl.targetType,
          tid,
          cl.relationKind || "citation",
          cl.contextLabel || "",
          nowIso,
        ]
      );
    }
  }

  await persistDb();
  return { restored };
}
