import {
  getAllQuestions,
  getAllStudyNotes,
  getAllTags,
  getDb,
  getPreferences,
  persistDb,
  savePreferences,
  setSuspendDbMutationNotify,
} from "./sqlite";
import type {
  CollectionEntityType,
  CollectionViewMode,
  CollectionViewPrefs,
  ContentEntityType,
  ContentLink,
  DraftEntityType,
  DraftRecord,
  DraftStatus,
  Flashcard,
  FlashcardReleaseMode,
  FolderColorToken,
  FolderMatchMode,
  FolderScope,
  Question,
  QuestionFlashcardRule,
  SavedView,
  StudyNote,
  StudyPhase,
  Tag,
  TagCategory,
  SimilarityFolder,
} from "../types/qbank";

// ==========================================
// 1. Universal Multi-Drafts (Local-only IndexedDB persistence without triggering Drive AutoSync)
// ==========================================

async function persistLocalOnly(): Promise<void> {
  setSuspendDbMutationNotify(true);
  try {
    await persistDb();
  } finally {
    setSuspendDbMutationNotify(false);
  }
}

function mapDraftRow(r: unknown[]): DraftRecord {
  return {
    id: Number(r[0]),
    entityType: String(r[1]) as DraftEntityType,
    targetId: r[2] !== null && r[2] !== undefined ? Number(r[2]) : null,
    titlePreview: String(r[3] ?? ""),
    payloadJson: String(r[4] ?? "{}"),
    status: String(r[5] || "active") as DraftStatus,
    createdAt: String(r[6] ?? ""),
    updatedAt: String(r[7] ?? ""),
  };
}

export async function listDrafts(
  entityType?: DraftEntityType,
  status?: DraftStatus | "all"
): Promise<DraftRecord[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (entityType) {
    clauses.push("entity_type = ?");
    params.push(entityType);
  }
  if (status && status !== "all") {
    clauses.push("status = ?");
    params.push(status);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const res = db.exec(
    `SELECT id, entity_type, target_id, title_preview, payload_json, status, created_at, updated_at
     FROM drafts ${where}
     ORDER BY updated_at DESC, id DESC`,
    params
  );
  return (res[0]?.values ?? []).map(mapDraftRow);
}

export async function countActiveDrafts(): Promise<number> {
  const db = await getDb();
  const res = db.exec("SELECT COUNT(*) FROM drafts WHERE status = 'active'");
  return Number(res[0]?.values[0]?.[0] ?? 0);
}

export async function getDraftById(id: number): Promise<DraftRecord | null> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, entity_type, target_id, title_preview, payload_json, status, created_at, updated_at
     FROM drafts WHERE id = ?`,
    [id]
  );
  const row = res[0]?.values[0];
  return row ? mapDraftRow(row) : null;
}

export async function upsertDraft(input: {
  id?: number | null;
  entityType: DraftEntityType;
  targetId?: number | null;
  titlePreview: string;
  payloadJson: string;
  status?: DraftStatus;
}): Promise<DraftRecord> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const cleanPreview = input.titlePreview.trim().slice(0, 140) || "Sem título";
  const status: DraftStatus = input.status ?? "active";

  let draftId = input.id ?? null;

  // If no explicit draftId but targetId is present (editing existing item or comment), reuse active draft for same target
  if (!draftId && input.targetId !== undefined && input.targetId !== null) {
    const existing = db.exec(
      `SELECT id FROM drafts WHERE entity_type = ? AND target_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1`,
      [input.entityType, input.targetId]
    );
    if (existing[0]?.values[0]?.[0]) {
      draftId = Number(existing[0].values[0][0]);
    }
  }

  if (draftId) {
    db.run(
      `UPDATE drafts SET target_id = ?, title_preview = ?, payload_json = ?, status = ?, updated_at = ? WHERE id = ?`,
      [
        input.targetId ?? null,
        cleanPreview,
        input.payloadJson,
        status,
        nowIso,
        draftId,
      ]
    );
  } else {
    db.run(
      `INSERT INTO drafts (entity_type, target_id, title_preview, payload_json, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.entityType,
        input.targetId ?? null,
        cleanPreview,
        input.payloadJson,
        status,
        nowIso,
        nowIso,
      ]
    );
    draftId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  }

  await persistLocalOnly();
  const saved = await getDraftById(draftId);
  if (!saved) throw new Error("Failed to save draft.");
  return saved;
}

export async function setDraftStatus(
  id: number,
  status: DraftStatus
): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  db.run("UPDATE drafts SET status = ?, updated_at = ? WHERE id = ?", [
    status,
    nowIso,
    id,
  ]);
  await persistLocalOnly();
}

export async function deleteDraft(id: number): Promise<void> {
  const db = await getDb();
  db.run("DELETE FROM drafts WHERE id = ?", [id]);
  await persistLocalOnly();
}

export async function deleteDraftForTarget(
  entityType: DraftEntityType,
  targetId: number | null,
  explicitDraftId?: number | null
): Promise<void> {
  const db = await getDb();
  if (explicitDraftId) {
    db.run("DELETE FROM drafts WHERE id = ?", [explicitDraftId]);
  } else if (targetId !== null) {
    db.run("DELETE FROM drafts WHERE entity_type = ? AND target_id = ?", [
      entityType,
      targetId,
    ]);
  }
  await persistLocalOnly();
}

export async function purgeArchivedDrafts(): Promise<number> {
  const db = await getDb();
  const cntRes = db.exec("SELECT COUNT(*) FROM drafts WHERE status = 'archived'");
  const cnt = Number(cntRes[0]?.values[0]?.[0] ?? 0);
  db.run("DELETE FROM drafts WHERE status = 'archived'");
  await persistLocalOnly();
  return cnt;
}

// ==========================================
// 2. Similarity Folders (Grupos de Similaridade)
// ==========================================

export async function getAllSimilarityFolders(): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, name, description, scope, phase, color_token, icon_name,
            cover_image_webp, cover_image_url, match_mode, sort_order, is_pinned,
            created_at, updated_at
     FROM similarity_folders
     ORDER BY is_pinned DESC, sort_order ASC, id ASC`
  );

  return (res[0]?.values ?? []).map((r) => {
    const folderId = Number(r[0]);
    const tRes = db.exec(
      `SELECT t.id, t.name, t.category FROM tags t
       INNER JOIN similarity_folder_tags sft ON sft.tag_id = t.id
       WHERE sft.folder_id = ?
       ORDER BY t.category, t.name`,
      [folderId]
    );
    const tags: Tag[] = (tRes[0]?.values ?? []).map((tr) => ({
      id: Number(tr[0]),
      name: String(tr[1]),
      category: String(tr[2]) as TagCategory,
    }));

    const iRes = db.exec(
      `SELECT item_type, item_id, pin_mode FROM similarity_folder_items WHERE folder_id = ?`,
      [folderId]
    );
    const includedQuestionIds: number[] = [];
    const excludedQuestionIds: number[] = [];
    const includedNoteIds: number[] = [];
    const excludedNoteIds: number[] = [];
    for (const ir of iRes[0]?.values ?? []) {
      const itype = String(ir[0]);
      const iid = Number(ir[1]);
      const pm = String(ir[2]);
      if (itype === "question") {
        (pm === "exclude" ? excludedQuestionIds : includedQuestionIds).push(iid);
      } else if (itype === "note") {
        (pm === "exclude" ? excludedNoteIds : includedNoteIds).push(iid);
      }
    }

    return {
      id: folderId,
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
      tagIds: tags.map((t) => t.id),
      tags,
      includedQuestionIds,
      excludedQuestionIds,
      includedNoteIds,
      excludedNoteIds,
      createdAt: String(r[12] ?? ""),
      updatedAt: String(r[13] ?? ""),
    };
  });
}

export async function saveSimilarityFolder(input: {
  id?: number;
  name: string;
  description?: string;
  scope?: FolderScope;
  phase?: StudyPhase;
  colorToken?: FolderColorToken;
  iconName?: string;
  coverImageWebp?: string | null;
  coverImageUrl?: string;
  matchMode?: FolderMatchMode;
  sortOrder?: number;
  isPinned?: boolean;
  tagIds?: number[];
}): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const cleanName = input.name.trim();
  if (!cleanName) throw new Error("Folder name cannot be empty.");

  let folderId = input.id;
  if (folderId) {
    db.run(
      `UPDATE similarity_folders SET
        name = ?, description = ?, scope = ?, phase = ?, color_token = ?, icon_name = ?,
        cover_image_webp = ?, cover_image_url = ?, match_mode = ?, sort_order = ?,
        is_pinned = COALESCE(?, is_pinned), updated_at = ?
       WHERE id = ?`,
      [
        cleanName,
        (input.description ?? "").trim(),
        input.scope ?? "both",
        input.phase ?? "consolidation",
        input.colorToken ?? "sky",
        input.iconName ?? "Folder",
        input.coverImageWebp ?? null,
        (input.coverImageUrl ?? "").trim(),
        input.matchMode ?? "any_tag",
        input.sortOrder ?? 0,
        input.isPinned === undefined ? null : input.isPinned ? 1 : 0,
        nowIso,
        folderId,
      ]
    );
  } else {
    db.run(
      `INSERT INTO similarity_folders (
        name, description, scope, phase, color_token, icon_name,
        cover_image_webp, cover_image_url, match_mode, sort_order, is_pinned,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanName,
        (input.description ?? "").trim(),
        input.scope ?? "both",
        input.phase ?? "consolidation",
        input.colorToken ?? "sky",
        input.iconName ?? "Folder",
        input.coverImageWebp ?? null,
        (input.coverImageUrl ?? "").trim(),
        input.matchMode ?? "any_tag",
        input.sortOrder ?? 0,
        input.isPinned ? 1 : 0,
        nowIso,
        nowIso,
      ]
    );
    folderId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
  }

  if (input.tagIds !== undefined) {
    db.run("DELETE FROM similarity_folder_tags WHERE folder_id = ?", [folderId]);
    for (const tid of input.tagIds) {
      db.run(
        "INSERT OR IGNORE INTO similarity_folder_tags (folder_id, tag_id) VALUES (?, ?)",
        [folderId, tid]
      );
    }
  }

  await persistDb();
  return getAllSimilarityFolders();
}

export async function deleteSimilarityFolder(
  id: number
): Promise<SimilarityFolder[]> {
  const db = await getDb();
  db.run("DELETE FROM similarity_folders WHERE id = ?", [id]);
  await persistDb();
  return getAllSimilarityFolders();
}

export async function toggleFolderItemPin(
  folderId: number,
  itemType: "question" | "note",
  itemId: number,
  pinMode: "include" | "exclude" | "clear"
): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  db.run(
    "DELETE FROM similarity_folder_items WHERE folder_id = ? AND item_type = ? AND item_id = ?",
    [folderId, itemType, itemId]
  );
  if (pinMode !== "clear") {
    db.run(
      `INSERT INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [folderId, itemType, itemId, pinMode, nowIso]
    );
  }
  await persistDb();
  return getAllSimilarityFolders();
}

export async function assignQuestionsToFolder(
  folderId: number,
  questionIds: number[]
): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const qid of questionIds) {
    db.run(
      `INSERT OR REPLACE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at)
       VALUES (?, 'question', ?, 'include', ?)`,
      [folderId, qid, nowIso]
    );
  }
  await persistDb();
  return getAllSimilarityFolders();
}

export async function assignNotesToFolder(
  folderId: number,
  noteIds: number[]
): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const nid of noteIds) {
    db.run(
      `INSERT OR REPLACE INTO similarity_folder_items (folder_id, item_type, item_id, pin_mode, created_at)
       VALUES (?, 'note', ?, 'include', ?)`,
      [folderId, nid, nowIso]
    );
  }
  await persistDb();
  return getAllSimilarityFolders();
}

/**
 * Pure helper to resolve which Questions & Study Notes belong to a Similarity Folder
 * (Tag rule + manual includes - manual excludes).
 */
export function resolveFolderMatches(
  folder: SimilarityFolder,
  questions: Question[],
  notes: StudyNote[]
): { questionIds: Set<number>; noteIds: Set<number> } {
  const qInc = new Set(folder.includedQuestionIds);
  const qExc = new Set(folder.excludedQuestionIds);
  const nInc = new Set(folder.includedNoteIds);
  const nExc = new Set(folder.excludedNoteIds);
  const fTags = folder.tagIds ?? folder.tags.map((t) => t.id);

  const questionIds = new Set<number>();
  if (folder.scope === "both" || folder.scope === "questions") {
    for (const q of questions) {
      if (qExc.has(q.id)) continue;
      if (qInc.has(q.id)) {
        questionIds.add(q.id);
        continue;
      }
      if (folder.matchMode === "manual_only" || fTags.length === 0) continue;
      const qTagSet = new Set(q.tags.map((t) => t.id));
      const ok =
        folder.matchMode === "all_tags"
          ? fTags.every((tid) => qTagSet.has(tid))
          : fTags.some((tid) => qTagSet.has(tid));
      if (ok) questionIds.add(q.id);
    }
  }

  const noteIds = new Set<number>();
  if (folder.scope === "both" || folder.scope === "notes") {
    for (const n of notes) {
      if (nExc.has(n.id)) continue;
      if (nInc.has(n.id)) {
        noteIds.add(n.id);
        continue;
      }
      if (folder.matchMode === "manual_only" || fTags.length === 0) continue;
      const nTagIds = new Set((n.tags ?? []).map((t) => t.id));
      const ok =
        folder.matchMode === "all_tags"
          ? fTags.every((tid) => nTagIds.has(tid))
          : fTags.some((tid) => nTagIds.has(tid));
      if (ok) noteIds.add(n.id);
    }
  }

  return { questionIds, noteIds };
}

export async function seedUsmleSimilarityPresets(): Promise<SimilarityFolder[]> {
  const db = await getDb();
  const tags = await getAllTags();
  const existing = await getAllSimilarityFolders();
  const existingNames = new Set(existing.map((f) => f.name.toLowerCase()));

  const ensureTagIds = (names: string[], category: TagCategory = "system"): number[] => {
    const ids: number[] = [];
    for (const name of names) {
      const found = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (found) {
        ids.push(found.id);
      } else {
        db.run("INSERT OR IGNORE INTO tags (name, category) VALUES (?, ?)", [
          name,
          category,
        ]);
        const r = db.exec("SELECT id FROM tags WHERE LOWER(name) = LOWER(?)", [
          name,
        ]);
        const id = Number(r[0]?.values[0]?.[0] ?? 0);
        if (id) ids.push(id);
      }
    }
    return ids;
  };

  const presets: Array<{
    name: string;
    description: string;
    colorToken: FolderColorToken;
    iconName: string;
    phase: StudyPhase;
    tagNames: string[];
    category: TagCategory;
  }> = [
    {
      name: "Cardio + Renal + Pulmonar",
      description:
        "Eixo hemodinâmico & troca gasosa (PA, volemia, equilíbrio ácido-base e insuficiência cardíaca).",
      colorToken: "rose",
      iconName: "HeartPulse",
      phase: "consolidation",
      tagNames: [
        "Cardiovascular System",
        "Renal, Urinary Systems & Electrolytes",
        "Pulmonary & Critical Care",
      ],
      category: "system",
    },
    {
      name: "Neuro + Reumato/Ortopedia + Psiquiatria",
      description:
        "Eixo neurocomportamental, lesões medulares, plexos, junção neuromuscular e psicofarmacologia.",
      colorToken: "indigo",
      iconName: "Brain",
      phase: "consolidation",
      tagNames: [
        "Nervous System",
        "Rheumatology/Orthopedics & Sports",
        "Psychiatric/Behavioral & Substance Use Disorder",
      ],
      category: "system",
    },
    {
      name: "Endócrino + Gastro + Reprodutivo",
      description:
        "Eixo metabólico-hormonal, eixos hipotálamo-hipofisários, fígado/vias biliares e gineco-obstetrícia.",
      colorToken: "amber",
      iconName: "Activity",
      phase: "consolidation",
      tagNames: [
        "Endocrine, Diabetes & Metabolism",
        "Gastrointestinal & Nutrition",
        "Female Reproductive System & Breast",
      ],
      category: "system",
    },
    {
      name: "Microbiologia & Imunologia — Revisão Cíclica",
      description:
        "Ciclo contínuo de revisão de patógenos, mecanismos de resistência e imunologia.",
      colorToken: "emerald",
      iconName: "Microscope",
      phase: "dedicated",
      tagNames: ["Microbiology", "Immunology"],
      category: "discipline",
    },
  ];

  let sortIdx = existing.length;
  for (const p of presets) {
    if (existingNames.has(p.name.toLowerCase())) continue;
    const tagIds = ensureTagIds(p.tagNames, p.category);
    await saveSimilarityFolder({
      name: p.name,
      description: p.description,
      scope: "both",
      phase: p.phase,
      colorToken: p.colorToken,
      iconName: p.iconName,
      matchMode: "any_tag",
      sortOrder: sortIdx++,
      tagIds,
    });
  }

  return getAllSimilarityFolders();
}

// ==========================================
// 3. Question <-> Flashcard Conditional FSRS Unlock Rules
// ==========================================

export async function getAllQuestionFlashcardRules(): Promise<
  QuestionFlashcardRule[]
> {
  const db = await getDb();
  const res = db.exec(
    `SELECT question_id, release_mode, max_cards_to_release, option_card_map_json, updated_at
     FROM question_flashcard_rules`
  );
  return (res[0]?.values ?? []).map((r) => ({
    questionId: Number(r[0]),
    releaseMode: String(r[1] || "immediate") as FlashcardReleaseMode,
    maxCardsToRelease: Number(r[2] ?? 0),
    optionCardMap: JSON.parse(String(r[3] || "{}")) as Record<
      string,
      number[]
    >,
    updatedAt: String(r[4] ?? ""),
  }));
}

export async function getQuestionFlashcardRule(
  questionId: number
): Promise<QuestionFlashcardRule | null> {
  const db = await getDb();
  const res = db.exec(
    `SELECT question_id, release_mode, max_cards_to_release, option_card_map_json, updated_at
     FROM question_flashcard_rules WHERE question_id = ?`,
    [questionId]
  );
  const r = res[0]?.values[0];
  if (!r) return null;
  return {
    questionId: Number(r[0]),
    releaseMode: String(r[1] || "immediate") as FlashcardReleaseMode,
    maxCardsToRelease: Number(r[2] ?? 0),
    optionCardMap: JSON.parse(String(r[3] || "{}")) as Record<
      string,
      number[]
    >,
    updatedAt: String(r[4] ?? ""),
  };
}

export async function saveQuestionFlashcardRule(input: {
  questionId: number;
  releaseMode: FlashcardReleaseMode;
  maxCardsToRelease?: number;
  optionCardMap?: Record<string, number[]>;
  applyToExistingCards?: boolean;
}): Promise<QuestionFlashcardRule> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const mode = input.releaseMode;
  const maxCards = Math.max(0, Math.round(input.maxCardsToRelease ?? 0));
  const map = input.optionCardMap ?? {};

  db.run(
    `INSERT OR REPLACE INTO question_flashcard_rules
      (question_id, release_mode, max_cards_to_release, option_card_map_json, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [input.questionId, mode, maxCards, JSON.stringify(map), nowIso]
  );

  // Sync unlock_trigger and initial lock state on cards linked to this question if requested
  if (input.applyToExistingCards !== false) {
    if (mode === "immediate") {
      db.run(
        `UPDATE flashcards
         SET unlock_trigger = 'immediate',
             unlock_status = 'unlocked',
             unlocked_at = COALESCE(NULLIF(unlocked_at, ''), ?)
         WHERE question_id = ?`,
        [nowIso, input.questionId]
      );
    } else {
      // Only lock cards that haven't been reviewed yet (reps = 0) and aren't unlocked unless changed
      db.run(
        `UPDATE flashcards
         SET unlock_trigger = ?,
             unlock_status = CASE WHEN reps > 0 THEN 'unlocked' ELSE 'locked' END
         WHERE question_id = ?`,
        [mode, input.questionId]
      );

      // Update per-option letters when by_option
      if (mode === "by_option") {
        for (const [letter, cardIds] of Object.entries(map)) {
          for (const cid of cardIds || []) {
            db.run(
              `UPDATE flashcards SET unlock_option_letter = ? WHERE id = ? AND question_id = ?`,
              [letter.toUpperCase(), cid, input.questionId]
            );
          }
        }
      }
    }
  }

  await persistDb();
  return (await getQuestionFlashcardRule(input.questionId))!;
}

/**
 * Called automatically when the user submits an answer to a question in ExamSimulatorView.
 * Unlocks eligible locked flashcards bound to that question according to its release rule
 * (and card-level unlock_trigger / unlock_option_letter).
 */
export async function applyQuestionSolveFlashcardUnlock(
  questionId: number,
  selectedOption: string,
  isCorrect: boolean
): Promise<Flashcard[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const rule = await getQuestionFlashcardRule(questionId);

  const lockedRes = db.exec(
    `SELECT id, unlock_trigger, unlock_option_letter
     FROM flashcards
     WHERE question_id = ? AND COALESCE(unlock_status, 'unlocked') = 'locked'
     ORDER BY id ASC`,
    [questionId]
  );
  const lockedRows = lockedRes[0]?.values ?? [];
  if (lockedRows.length === 0) return [];

  const unlockedIds: number[] = [];
  const chosen = selectedOption.trim().toUpperCase();
  const effectiveMode: FlashcardReleaseMode = rule?.releaseMode ?? "on_solve_all";
  const maxLimit = rule?.maxCardsToRelease ?? 0;

  for (const row of lockedRows) {
    const cardId = Number(row[0]);
    const cardTrigger = String(
      row[1] || effectiveMode
    ) as FlashcardReleaseMode;
    const cardOpt = String(row[2] || "").trim().toUpperCase();
    const modeToEval =
      rule && rule.releaseMode !== "immediate" ? rule.releaseMode : cardTrigger;

    if (modeToEval === "immediate" || modeToEval === "on_solve_all") {
      unlockedIds.push(cardId);
    } else if (modeToEval === "on_solve_limit") {
      if (maxLimit <= 0 || unlockedIds.length < maxLimit) {
        unlockedIds.push(cardId);
      }
    } else if (modeToEval === "on_incorrect") {
      if (!isCorrect) {
        unlockedIds.push(cardId);
      }
    } else if (modeToEval === "by_option") {
      const mapped = rule?.optionCardMap?.[chosen] ?? [];
      if (
        mapped.includes(cardId) ||
        (cardOpt && cardOpt === chosen) ||
        (!cardOpt && mapped.length === 0 && !isCorrect)
      ) {
        unlockedIds.push(cardId);
      }
    }
  }

  if (unlockedIds.length === 0) return [];

  for (const cid of unlockedIds) {
    db.run(
      `UPDATE flashcards
       SET unlock_status = 'unlocked', unlocked_at = ?, due_date = ?
       WHERE id = ?`,
      [nowIso, nowIso, cid]
    );
  }

  await persistDb();

  const allRes = db.exec(
    `SELECT f.id, f.deck_id, d.name, f.question_id, q.title, f.source_excerpt, f.source_type,
            f.card_type, f.front, f.back, f.image_webp, f.fsrs_state_json,
            f.due_date, f.reps, f.lapses, f.created_at, f.image_url, f.image_citation,
            f.unlock_status, f.unlock_trigger, f.unlock_option_letter, f.unlocked_at, f.is_pinned
     FROM flashcards f
     LEFT JOIN decks d ON d.id = f.deck_id
     LEFT JOIN questions q ON q.id = f.question_id
     WHERE f.id IN (${unlockedIds.map(() => "?").join(",")})`,
    unlockedIds
  );
  return (allRes[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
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
    unlockStatus: String(r[18] || "unlocked") as Flashcard["unlockStatus"],
    unlockTrigger: String(r[19] || "immediate") as FlashcardReleaseMode,
    unlockOptionLetter: String(r[20] ?? ""),
    unlockedAt: String(r[21] ?? ""),
    isPinned: Boolean(r[22]),
  }));
}

export async function manuallyUnlockFlashcards(cardIds: number[]): Promise<void> {
  if (cardIds.length === 0) return;
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const id of cardIds) {
    db.run(
      `UPDATE flashcards SET unlock_status = 'unlocked', unlocked_at = ?, due_date = ? WHERE id = ?`,
      [nowIso, nowIso, id]
    );
  }
  await persistDb();
}

export async function setFlashcardsLockState(
  cardIds: number[],
  locked: boolean,
  trigger?: FlashcardReleaseMode
): Promise<void> {
  if (cardIds.length === 0) return;
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const id of cardIds) {
    db.run(
      `UPDATE flashcards
       SET unlock_status = ?,
           unlock_trigger = COALESCE(?, unlock_trigger),
           unlocked_at = CASE WHEN ? = 'unlocked' THEN ? ELSE '' END
       WHERE id = ?`,
      [
        locked ? "locked" : "unlocked",
        trigger ?? null,
        locked ? "locked" : "unlocked",
        nowIso,
        id,
      ]
    );
  }
  await persistDb();
}

// ==========================================
// 4. Bi-Directional Content Cross-Links
// ==========================================

export async function getAllContentLinks(): Promise<ContentLink[]> {
  const db = await getDb();
  const res = db.exec(
    `SELECT id, source_type, source_id, target_type, target_id, relation_kind, context_label, created_at
     FROM content_links ORDER BY id DESC`
  );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    sourceType: String(r[1]) as ContentEntityType,
    sourceId: Number(r[2]),
    targetType: String(r[3]) as ContentEntityType,
    targetId: Number(r[4]),
    relationKind: String(r[5] || "citation") as ContentLink["relationKind"],
    contextLabel: String(r[6] ?? ""),
    createdAt: String(r[7] ?? ""),
  }));
}

export async function getLinksForEntity(
  entityType: ContentEntityType,
  entityId: number
): Promise<{ outgoing: ContentLink[]; backlinks: ContentLink[] }> {
  const all = await getAllContentLinks();
  return {
    outgoing: all.filter(
      (l) => l.sourceType === entityType && l.sourceId === entityId
    ),
    backlinks: all.filter(
      (l) => l.targetType === entityType && l.targetId === entityId
    ),
  };
}

export async function addContentLink(input: {
  sourceType: ContentEntityType;
  sourceId: number;
  targetType: ContentEntityType;
  targetId: number;
  relationKind?: ContentLink["relationKind"];
  contextLabel?: string;
}): Promise<ContentLink[]> {
  if (
    input.sourceType === input.targetType &&
    input.sourceId === input.targetId
  ) {
    return getAllContentLinks();
  }
  const db = await getDb();
  const nowIso = new Date().toISOString();
  db.run(
    `INSERT OR IGNORE INTO content_links
      (source_type, source_id, target_type, target_id, relation_kind, context_label, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.sourceType,
      input.sourceId,
      input.targetType,
      input.targetId,
      input.relationKind ?? "citation",
      (input.contextLabel ?? "").trim(),
      nowIso,
    ]
  );
  await persistDb();
  return getAllContentLinks();
}

export async function removeContentLink(id: number): Promise<ContentLink[]> {
  const db = await getDb();
  db.run("DELETE FROM content_links WHERE id = ?", [id]);
  await persistDb();
  return getAllContentLinks();
}

// ==========================================
// 5. Saved Views, View Prefs & Bulk Organization
// ==========================================

export function getDefaultViewPrefs(
  entityType: CollectionEntityType
): CollectionViewPrefs {
  if (entityType === "question") {
    return {
      viewMode: "cards",
      groupBy: "none",
      sortBy: "created_desc",
      sortDir: "desc",
      visibleColumns: ["step", "tags", "attempts", "status", "errorReason", "rating"],
      pinnedFirst: true,
      collapsedGroups: [],
    };
  }
  if (entityType === "flashcard") {
    return {
      viewMode: "cards",
      groupBy: "none",
      sortBy: "due_asc",
      sortDir: "asc",
      visibleColumns: ["deck", "cardType", "question", "unlockStatus", "dueDate", "reps"],
      pinnedFirst: true,
      collapsedGroups: [],
    };
  }
  return {
    viewMode: "cards",
    groupBy: "none",
    sortBy: "updated_desc",
    sortDir: "desc",
    visibleColumns: ["referenceCode", "step", "tags", "attachments", "question", "updatedAt"],
    pinnedFirst: true,
    collapsedGroups: [],
  };
}

export async function loadCollectionViewPrefs(
  entityType: CollectionEntityType
): Promise<CollectionViewPrefs> {
  const prefs = await getPreferences();
  const raw =
    entityType === "question"
      ? prefs.viewPrefsQuestionsJson
      : entityType === "flashcard"
      ? prefs.viewPrefsFlashcardsJson
      : prefs.viewPrefsNotesJson;
  const fallback = getDefaultViewPrefs(entityType);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<CollectionViewPrefs>;
    return {
      viewMode: (parsed.viewMode as CollectionViewMode) || fallback.viewMode,
      groupBy: parsed.groupBy || fallback.groupBy,
      sortBy: parsed.sortBy || fallback.sortBy,
      sortDir: parsed.sortDir === "asc" ? "asc" : "desc",
      visibleColumns: Array.isArray(parsed.visibleColumns) && parsed.visibleColumns.length > 0
        ? parsed.visibleColumns
        : fallback.visibleColumns,
      pinnedFirst: parsed.pinnedFirst ?? true,
      collapsedGroups: Array.isArray(parsed.collapsedGroups)
        ? parsed.collapsedGroups
        : [],
    };
  } catch {
    return fallback;
  }
}

export async function saveCollectionViewPrefs(
  entityType: CollectionEntityType,
  prefs: CollectionViewPrefs
): Promise<void> {
  const json = JSON.stringify(prefs);
  if (entityType === "question") {
    await savePreferences({ viewPrefsQuestionsJson: json });
  } else if (entityType === "flashcard") {
    await savePreferences({ viewPrefsFlashcardsJson: json });
  } else {
    await savePreferences({ viewPrefsNotesJson: json });
  }
}

export async function getSavedViews(
  entityType?: CollectionEntityType
): Promise<SavedView[]> {
  const db = await getDb();
  const res = entityType
    ? db.exec(
        `SELECT id, entity_type, name, view_mode, group_by, sort_by, sort_dir, visible_columns_json, filters_json, is_default, created_at, updated_at
         FROM saved_views WHERE entity_type = ? ORDER BY is_default DESC, name ASC`,
        [entityType]
      )
    : db.exec(
        `SELECT id, entity_type, name, view_mode, group_by, sort_by, sort_dir, visible_columns_json, filters_json, is_default, created_at, updated_at
         FROM saved_views ORDER BY entity_type ASC, is_default DESC, name ASC`
      );
  return (res[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    entityType: String(r[1]) as CollectionEntityType,
    name: String(r[2]),
    viewMode: String(r[3] || "cards") as CollectionViewMode,
    groupBy: String(r[4] || "none"),
    sortBy: String(r[5] || "updated_desc"),
    sortDir: (String(r[6] || "desc") === "asc" ? "asc" : "desc") as "asc" | "desc",
    visibleColumns: JSON.parse(String(r[7] || "[]")) as string[],
    filtersJson: String(r[8] || "{}"),
    isDefault: Boolean(r[9]),
    createdAt: String(r[10] ?? ""),
    updatedAt: String(r[11] ?? ""),
  }));
}

export async function saveSavedView(input: {
  id?: number;
  entityType: CollectionEntityType;
  name: string;
  viewMode: CollectionViewMode;
  groupBy: string;
  sortBy: string;
  sortDir: "asc" | "desc";
  visibleColumns: string[];
  filtersJson?: string;
  isDefault?: boolean;
}): Promise<SavedView[]> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const name = input.name.trim();
  if (!name) throw new Error("View name cannot be empty.");

  if (input.isDefault) {
    db.run("UPDATE saved_views SET is_default = 0 WHERE entity_type = ?", [
      input.entityType,
    ]);
  }

  db.run(
    `INSERT OR REPLACE INTO saved_views
      (id, entity_type, name, view_mode, group_by, sort_by, sort_dir, visible_columns_json, filters_json, is_default, created_at, updated_at)
     VALUES (
      COALESCE(?, (SELECT id FROM saved_views WHERE entity_type = ? AND LOWER(name) = LOWER(?))),
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
     )`,
    [
      input.id ?? null,
      input.entityType,
      name,
      input.entityType,
      name,
      input.viewMode,
      input.groupBy,
      input.sortBy,
      input.sortDir,
      JSON.stringify(input.visibleColumns),
      input.filtersJson ?? "{}",
      input.isDefault ? 1 : 0,
      nowIso,
      nowIso,
    ]
  );

  await persistDb();
  return getSavedViews(input.entityType);
}

export async function deleteSavedView(
  id: number,
  entityType?: CollectionEntityType
): Promise<SavedView[]> {
  const db = await getDb();
  db.run("DELETE FROM saved_views WHERE id = ?", [id]);
  await persistDb();
  return getSavedViews(entityType);
}

export async function toggleEntityPinned(
  entityType: CollectionEntityType,
  id: number
): Promise<boolean> {
  const db = await getDb();
  const table =
    entityType === "question"
      ? "questions"
      : entityType === "flashcard"
      ? "flashcards"
      : "study_notes";
  const res = db.exec(`SELECT is_pinned FROM ${table} WHERE id = ?`, [id]);
  const next = res[0]?.values[0]?.[0] ? 0 : 1;
  db.run(`UPDATE ${table} SET is_pinned = ? WHERE id = ?`, [next, id]);
  await persistDb();
  return Boolean(next);
}

export async function bulkAssignTagToEntities(
  entityType: CollectionEntityType,
  ids: number[],
  tagId: number
): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  if (entityType === "question") {
    for (const id of ids) {
      db.run(
        "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)",
        [id, tagId]
      );
    }
  } else if (entityType === "flashcard") {
    for (const id of ids) {
      db.run(
        "INSERT OR IGNORE INTO flashcard_tags (flashcard_id, tag_id) VALUES (?, ?)",
        [id, tagId]
      );
    }
  } else {
    const tagRes = db.exec("SELECT name FROM tags WHERE id = ?", [tagId]);
    const tagName = tagRes[0]?.values[0]?.[0]
      ? String(tagRes[0].values[0][0])
      : "";
    for (const id of ids) {
      db.run(
        "INSERT OR IGNORE INTO study_note_tags (note_id, tag_id) VALUES (?, ?)",
        [id, tagId]
      );
      if (tagName) {
        const cur = db.exec("SELECT tags_text FROM study_notes WHERE id = ?", [
          id,
        ]);
        const curText = String(cur[0]?.values[0]?.[0] ?? "");
        const parts = curText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (!parts.some((p) => p.toLowerCase() === tagName.toLowerCase())) {
          parts.push(tagName);
          db.run("UPDATE study_notes SET tags_text = ? WHERE id = ?", [
            parts.join(", "),
            id,
          ]);
        }
      }
    }
  }
  await persistDb();
}

export async function bulkDeleteEntities(
  entityType: CollectionEntityType,
  ids: number[]
): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const table =
    entityType === "question"
      ? "questions"
      : entityType === "flashcard"
      ? "flashcards"
      : "study_notes";
  for (const id of ids) {
    db.run(`DELETE FROM ${table} WHERE id = ?`, [id]);
  }
  await persistDb();
}

export async function bulkSetNotesArchived(
  noteIds: number[],
  archived: boolean
): Promise<void> {
  if (noteIds.length === 0) return;
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const id of noteIds) {
    db.run(
      "UPDATE study_notes SET is_archived = ?, updated_at = ? WHERE id = ?",
      [archived ? 1 : 0, nowIso, id]
    );
  }
  await persistDb();
}

export async function bulkMoveFlashcardsToDeck(
  cardIds: number[],
  deckId: number
): Promise<void> {
  if (cardIds.length === 0) return;
  const db = await getDb();
  for (const id of cardIds) {
    db.run("UPDATE flashcards SET deck_id = ? WHERE id = ?", [deckId, id]);
  }
  await persistDb();
}

export async function getFolderStatisticsMap(
  folders: SimilarityFolder[]
): Promise<
  Record<
    number,
    { questionCount: number; noteCount: number; accuracyPct: number | null }
  >
> {
  const [questions, notes] = await Promise.all([
    getAllQuestions(),
    getAllStudyNotes(),
  ]);
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const stats: Record<
    number,
    { questionCount: number; noteCount: number; accuracyPct: number | null }
  > = {};

  for (const f of folders) {
    const matched = resolveFolderMatches(f, questions, notes);
    let attempts = 0;
    let correct = 0;
    for (const qid of matched.questionIds) {
      const q = qMap.get(qid);
      if (q && q.lastAttemptCorrect !== null) {
        attempts += 1;
        if (q.lastAttemptCorrect === 1) correct += 1;
      }
    }
    stats[f.id] = {
      questionCount: matched.questionIds.size,
      noteCount: matched.noteIds.size,
      accuracyPct: attempts > 0 ? Math.round((correct / attempts) * 100) : null,
    };
  }
  return stats;
}
