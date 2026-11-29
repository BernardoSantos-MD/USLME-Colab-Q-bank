export type USMLEStep = "Step 1" | "Step 2 CK" | "Step 3";

export type UILanguage = "en" | "pt-BR" | "es";

export type TargetTranslationLanguage =
  | "pt-BR"
  | "es"
  | "fr"
  | "de"
  | "it"
  | "ja"
  | "zh-CN"
  | "ar";

export type StudyPhase = "consolidation" | "dedicated" | "custom";

export type FlashcardReleaseMode =
  | "immediate"
  | "on_solve_all"
  | "on_solve_limit"
  | "on_incorrect"
  | "by_option";

export type FlashcardUnlockStatus = "unlocked" | "locked";

export type CollectionViewMode =
  | "list"
  | "cards"
  | "grid"
  | "table_responsive"
  | "table_compact";

export type CollectionEntityType = "question" | "flashcard" | "note";

export interface CollectionViewPrefs {
  viewMode: CollectionViewMode;
  groupBy: string;
  sortBy: string;
  sortDir: "asc" | "desc";
  visibleColumns: string[];
  pinnedFirst?: boolean;
  collapsedGroups?: string[];
}

export interface SavedView {
  id: number;
  entityType: CollectionEntityType;
  name: string;
  viewMode: CollectionViewMode;
  groupBy: string;
  sortBy: string;
  sortDir: "asc" | "desc";
  visibleColumns: string[];
  filtersJson: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NoteAttachmentLayout =
  | "below"
  | "grid"
  | "list_right"
  | "list_left";

export type AIProviderId = "gemini" | "openai" | "claude";
export type AIProviderPreference = "auto" | AIProviderId;
export type AIAttachmentLangMode = "en" | "target";

export interface AIProviderCapabilityStatus {
  id: AIProviderId;
  label: string;
  configured: boolean;
  defaultModel: string;
  capabilities: {
    text: boolean;
    vision: boolean;
    json: boolean;
    audio: boolean;
  };
}

export interface UserPreferences {
  uiLang: UILanguage;
  targetLang: TargetTranslationLanguage;
  darkMode: boolean;
  accessMode: "unset" | "google" | "anonymous";
  reviewerName?: string;
  timezone?: string;
  defaultNoteAttachmentLayout?: NoteAttachmentLayout;
  aiProvider?: AIProviderPreference;
  aiAutoFallback?: boolean;
  aiFallbackOrder?: AIProviderId[];
  aiAttachmentLangMode?: AIAttachmentLangMode;
  autosaveDrafts?: boolean;
  defaultFlashcardReleaseMode?: FlashcardReleaseMode;
  activeStudyPhase?: StudyPhase;
  viewPrefsQuestionsJson?: string;
  viewPrefsFlashcardsJson?: string;
  viewPrefsNotesJson?: string;
}

export type PromptMode =
  | "concepts"
  | "socratic"
  | "distractors"
  | "differentials"
  | "general";

export interface CustomPrompt {
  id: number;
  title: string;
  promptText: string;
  mode: PromptMode;
  isDefault: boolean;
  createdAt: string;
}

export interface FlashcardDeck {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  cardCount?: number;
  dueCount?: number;
}

export interface QuestionOption {
  letter: string;
  text: string;
  explanation?: string;
}

export type DifficultyFeedback = "" | "too_easy" | "about_right" | "too_difficult";

export type ErrorReason =
  | ""
  | "Falta de conhecimento"
  | "Leitura apressada"
  | "Barreira do idioma"
  | "Troca na última hora"
  | "Interpretação da pergunta";

export type TagCategory = "system" | "discipline" | "custom";

export interface Tag {
  id: number;
  name: string;
  category: TagCategory;
}

export interface TagWithUsage extends Tag {
  questionCount: number;
  flashcardCount: number;
  noteCount: number;
}

export interface Question {
  id: number;
  title: string;
  clinicalSummary: string;
  step: USMLEStep;
  stemEn: string;
  stemTranslated: string; // Stored translation in user's configured target language
  translatedLang: string; // Language code of stored translation (e.g. "pt-BR", "es")
  labsText: string;
  options: QuestionOption[];
  correctOption: string;
  hint: string; // Non-spoiler hint for the student
  explanation: string;
  notes: string;
  sourceUrl: string;
  clinicalImageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
  errorReason: ErrorReason;
  isFlagged: boolean;
  isPinned?: boolean;
  rating: number; // 0 (unrated) to 5 stars
  difficultyFeedback: DifficultyFeedback;
  reviewComment: string;
  lastReviewedBy: string;
  lastReviewedAt: string;
  tags: Tag[];
  createdAt: string;
  lastAttemptCorrect: number | null;
  attemptCount: number;
  hintUsedCount: number;
}

export interface NoteImageAttachment {
  imageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
  caption?: string;
  title?: string;
  description?: string;
  sourceCitation?: string;
  comments?: string;
}

export type NoteAttachmentKind = "image" | "video" | "document";

export type NoteAttachmentProvider =
  | "youtube"
  | "vimeo"
  | "pdf"
  | "drive"
  | "google_drive"
  | "other"
  | "";

export interface NoteAttachment {
  id?: number;
  noteId?: number;
  kind: NoteAttachmentKind;
  title: string;
  description: string;
  sourceCitation: string;
  comments?: string;
  mediaWebp: string | null;
  mediaUrl: string;
  externalProvider: NoteAttachmentProvider;
  timestampLabel: string;
  mimeType: string;
  isCover: boolean;
  sortOrder: number;
  createdAt?: string;
}

export type ContentEntityType = "question" | "flashcard" | "note";

export interface ContentLink {
  id: number;
  sourceType: ContentEntityType;
  sourceId: number;
  targetType: ContentEntityType;
  targetId: number;
  relationKind: "citation" | "unlock_source" | "related";
  contextLabel: string;
  createdAt: string;
  targetTitle?: string;
  targetSubtitle?: string;
}

export type DraftEntityType = "question" | "flashcard" | "note" | "comment";
export type DraftStatus = "active" | "archived";

export interface DraftRecord {
  id: number;
  entityType: DraftEntityType;
  targetId: number | null;
  titlePreview: string;
  payloadJson: string;
  status: DraftStatus;
  autosavedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type FolderScope = "both" | "questions" | "notes";
export type FolderColorToken =
  | "sky"
  | "emerald"
  | "amber"
  | "indigo"
  | "violet"
  | "rose"
  | "slate";
export type FolderMatchMode = "any_tag" | "all_tags" | "manual_only";

export interface SimilarityFolder {
  id: number;
  name: string;
  description: string;
  scope: FolderScope;
  phase: StudyPhase;
  colorToken: FolderColorToken;
  iconName: string;
  coverImageWebp: string | null;
  coverImageUrl: string;
  matchMode: FolderMatchMode;
  sortOrder: number;
  isPinned: boolean;
  tags: Tag[];
  tagIds?: number[];
  includedQuestionIds: number[];
  excludedQuestionIds: number[];
  includedNoteIds: number[];
  excludedNoteIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionFlashcardRule {
  questionId: number;
  releaseMode: FlashcardReleaseMode;
  maxCardsToRelease: number;
  selectedFlashcardIds?: number[];
  optionCardMap: Record<string, number[]>;
  updatedAt: string;
}

export interface NoteAudioClip {
  id: string;
  createdAt: string;
  durationSec: number;
  mimeType: string;
  transcript?: string;
}

export interface NoteTemplate {
  id: number;
  name: string;
  category: string;
  content: string;
  defaultTags: string;
  createdAt: string;
}

export interface StudyNote {
  id: number;
  questionId: number | null;
  questionTitle?: string | null;
  referenceCode: string;
  title: string;
  content: string;
  step: USMLEStep | "General";
  tagsText: string;
  imageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
  images: NoteImageAttachment[];
  attachments?: NoteAttachment[];
  links?: ContentLink[];
  coverImageIndex: number;
  audioClips: NoteAudioClip[];
  tags?: Tag[];
  isPinned?: boolean;
  isArchived?: boolean;
  createdLocation?: string;
  attachmentLayout?: NoteAttachmentLayout;
  createdAt: string;
  updatedAt: string;
}

export type BlockMode = "tutor" | "timed";
export type BlockStatus = "in_progress" | "completed";

export interface BlockFilters {
  step: "ALL" | USMLEStep;
  tagIds: number[];
  status: "all" | "incorrect" | "flagged" | "unseen";
  errorReason: "ALL" | ErrorReason;
  search: string;
  folderId?: number | null;
}

export interface Block {
  id: number;
  name: string;
  mode: BlockMode;
  status: BlockStatus;
  totalQuestions: number;
  timeLimitSec: number;
  timeElapsedSec: number;
  filters: BlockFilters;
  folderId?: number | null;
  studyPhase?: StudyPhase;
  sessionId?: number | null;
  createdAt: string;
  completedAt: string | null;
  correctCount?: number;
  answeredCount?: number;
}

export interface BlockItem {
  id: number;
  blockId: number;
  questionId: number;
  position: number;
  selectedOption: string | null;
  isCorrect: number | null;
  isFlagged: boolean;
  hintUsed: boolean;
  struckOptions: string[];
  timeSpentSec: number;
  answeredAt: string | null;
  question: Question;
}

export interface ChatMessage {
  id: number;
  questionId: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface Flashcard {
  id: number;
  deckId: number;
  deckName?: string;
  questionId: number | null;
  questionTitle?: string | null;
  sourceExcerpt: string;
  sourceType: "question" | "chat" | "notes" | "image" | "manual";
  cardType: "basic" | "cloze";
  front: string;
  back: string;
  imageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
  fsrsStateJson: string;
  dueDate: string;
  reps: number;
  lapses: number;
  unlockStatus?: FlashcardUnlockStatus;
  unlockTrigger?: FlashcardReleaseMode;
  unlockOptionLetter?: string;
  unlockedAt?: string;
  isPinned?: boolean;
  tags?: Tag[];
  createdAt: string;
}

export type StudyCheckinMethod = "button" | "qr" | "nfc" | "url";

export type StudyActivityView =
  | "general"
  | "bank"
  | "blocks"
  | "simulator"
  | "flashcards"
  | "notes";

export interface StudyStation {
  id: number;
  code: string;
  label: string;
  defaultActivity: StudyActivityView;
  createdAt: string;
}

export interface StudySession {
  id: number;
  stationId: number | null;
  stationLabel: string;
  method: StudyCheckinMethod;
  activityView: StudyActivityView;
  folderId?: number | null;
  blockId?: number | null;
  goalQuestions?: number;
  plannedGoalCount?: number;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  notes: string;
  createdAt: string;
}

export type AnalyticsPeriodPreset =
  | "24h"
  | "7d"
  | "30d"
  | "6m"
  | "1y"
  | "all"
  | "custom";

export interface AnalyticsPeriodMetrics {
  preset: AnalyticsPeriodPreset;
  startDate: string;
  endDate: string;
  solvedCount: number;
  correctCount: number;
  accuracy: number;
  totalTimeSec: number;
  avgTimePerQuestionSec: number;
  checkinSessionsCount: number;
  checkinTotalTimeSec: number;
  checkinByMethod: {
    button: number;
    qr: number;
    nfc: number;
    url: number;
  };
}

export interface AnalyticsData {
  totalQuestions: number;
  totalAnsweredAttempts: number;
  overallAccuracy: number;
  completedBlocks: number;
  dueFlashcards: number;
  totalFlashcards: number;
  totalHintsUsed: number;
  totalCheckinSessions: number;
  totalCheckinTimeSec: number;
  recentStudySessions: StudySession[];
  byTag: {
    name: string;
    category: string;
    totalAttempts: number;
    correctAttempts: number;
    accuracy: number;
  }[];
  blockTrend: {
    id: number;
    name: string;
    date: string;
    accuracy: number;
    totalQuestions: number;
  }[];
  errorBreakdown: {
    reason: string;
    count: number;
  }[];
  byStep: {
    step: string;
    questionCount: number;
    accuracy: number | null;
  }[];
}

export interface ColabShareBundle {
  schemaVersion: 1;
  app: "USLME-Colab-Q-bank";
  exportedAt: string;
  questions?: Array<{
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
    rating?: number;
    difficultyFeedback?: DifficultyFeedback;
    reviewComment?: string;
    lastReviewedBy?: string;
    lastReviewedAt?: string;
    isPinned?: boolean;
    tags: { name: string; category: TagCategory }[];
  }>;
  tagsCatalog?: Array<{ name: string; category: TagCategory }>;
  studyNotes?: Array<{
    questionTitle: string | null;
    referenceCode?: string;
    title: string;
    content: string;
    step: string;
    tagsText: string;
    tags?: { name: string; category: TagCategory }[];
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
    createdAt?: string;
  }>;
  noteTemplates?: Array<{
    name: string;
    category: string;
    content: string;
    defaultTags: string;
  }>;
  decks?: Array<{
    name: string;
    description: string;
  }>;
  flashcards?: Array<{
    deckName: string;
    questionTitle: string | null;
    sourceExcerpt: string;
    sourceType: Flashcard["sourceType"];
    cardType: "basic" | "cloze";
    front: string;
    back: string;
    imageWebp: string | null;
    imageUrl?: string;
    imageCitation?: string;
    unlockStatus?: FlashcardUnlockStatus;
    unlockTrigger?: FlashcardReleaseMode;
    unlockOptionLetter?: string;
    unlockedAt?: string;
    isPinned?: boolean;
    tags?: { name: string; category: TagCategory }[];
  }>;
  prompts?: Array<{
    title: string;
    promptText: string;
    mode: PromptMode;
  }>;
}

export type RestoreDomain = "questions" | "flashcards" | "notes" | "config";

export interface RestorePointPayload {
  schemaVersion: 2 | 3;
  id: string;
  createdAt: string;
  label: string;
  trigger: "manual" | "auto_daily" | "pre_restore";
  domains: RestoreDomain[];
  counts: {
    questions: number;
    flashcards: number;
    notes: number;
    prompts: number;
  };
  questions?: ColabShareBundle["questions"];
  studyNotes?: ColabShareBundle["studyNotes"];
  noteTemplates?: ColabShareBundle["noteTemplates"];
  decks?: ColabShareBundle["decks"];
  flashcards?: Array<{
    deckName: string;
    questionTitle: string | null;
    sourceExcerpt: string;
    sourceType: Flashcard["sourceType"];
    cardType: "basic" | "cloze";
    front: string;
    back: string;
    imageWebp: string | null;
    imageUrl?: string;
    imageCitation?: string;
    fsrsStateJson?: string;
    dueDate?: string;
    reps?: number;
    lapses?: number;
    unlockStatus?: FlashcardUnlockStatus;
    unlockTrigger?: FlashcardReleaseMode;
    unlockOptionLetter?: string;
    unlockedAt?: string;
    isPinned?: boolean;
    tags?: { name: string; category: TagCategory }[];
  }>;
  tagsCatalog?: Array<{ name: string; category: TagCategory }>;
  similarityFolders?: Array<{
    name: string;
    description: string;
    scope: FolderScope;
    phase: StudyPhase;
    colorToken: FolderColorToken;
    iconName: string;
    coverImageWebp: string | null;
    coverImageUrl: string;
    matchMode: FolderMatchMode;
    sortOrder: number;
    isPinned: boolean;
    tagNames: string[];
    includedQuestionTitles: string[];
    excludedQuestionTitles: string[];
    includedNoteCodes: string[];
    excludedNoteCodes: string[];
  }>;
  questionFlashcardRules?: Array<{
    questionTitle: string;
    releaseMode: FlashcardReleaseMode;
    maxCardsToRelease: number;
    optionCardFronts: Record<string, string[]>;
  }>;
  contentLinks?: Array<{
    sourceType: ContentEntityType;
    sourceKey: string;
    targetType: ContentEntityType;
    targetKey: string;
    relationKind: "citation" | "unlock_source" | "related";
    contextLabel: string;
  }>;
  savedViews?: Array<{
    entityType: CollectionEntityType;
    name: string;
    viewMode: CollectionViewMode;
    groupBy: string;
    sortBy: string;
    sortDir: "asc" | "desc";
    visibleColumns: string[];
    filtersJson: string;
    isDefault: boolean;
  }>;
  studyStations?: Array<{
    code: string;
    label: string;
    defaultActivity: StudyActivityView;
  }>;
  studySessions?: Array<{
    stationLabel: string;
    method: StudyCheckinMethod;
    activityView: StudyActivityView;
    startedAt: string;
    endedAt: string | null;
    durationSec: number;
    notes: string;
  }>;
  config?: {
    preferences: Pick<
      UserPreferences,
      | "uiLang"
      | "targetLang"
      | "darkMode"
      | "reviewerName"
      | "timezone"
      | "defaultNoteAttachmentLayout"
      | "autosaveDrafts"
      | "defaultFlashcardReleaseMode"
      | "activeStudyPhase"
      | "viewPrefsQuestionsJson"
      | "viewPrefsFlashcardsJson"
      | "viewPrefsNotesJson"
      | "aiProvider"
      | "aiAutoFallback"
      | "aiFallbackOrder"
      | "aiAttachmentLangMode"
    >;
    prompts: Array<Pick<CustomPrompt, "title" | "promptText" | "mode">>;
  };
}

export interface AutoSyncSnapshot {
  schemaVersion: 1 | 2;
  app: "USLME-Colab-Q-bank";
  deviceId: string;
  updatedAt: string;
  contentHash: string;
  payload: {
    questions: NonNullable<ColabShareBundle["questions"]>;
    studyNotes: NonNullable<ColabShareBundle["studyNotes"]>;
    noteTemplates: NonNullable<ColabShareBundle["noteTemplates"]>;
    decks: NonNullable<ColabShareBundle["decks"]>;
    flashcards: NonNullable<RestorePointPayload["flashcards"]>;
    tagsCatalog?: NonNullable<RestorePointPayload["tagsCatalog"]>;
    similarityFolders?: NonNullable<RestorePointPayload["similarityFolders"]>;
    questionFlashcardRules?: NonNullable<RestorePointPayload["questionFlashcardRules"]>;
    contentLinks?: NonNullable<RestorePointPayload["contentLinks"]>;
    savedViews?: NonNullable<RestorePointPayload["savedViews"]>;
    studyStations?: NonNullable<RestorePointPayload["studyStations"]>;
    studySessions?: NonNullable<RestorePointPayload["studySessions"]>;
    config: NonNullable<RestorePointPayload["config"]>;
  };
}



