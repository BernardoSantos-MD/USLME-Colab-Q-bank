import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Bold,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Code,
  Code2,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileDown,
  FileText,
  FileUp,
  Film,
  FolderKanban,
  Hash,
  Heading1,
  Heading2,
  HelpCircle,
  ImagePlus,
  Italic,
  LayoutGrid,
  LayoutList,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Loader2,
  MapPin,
  Maximize2,
  Mic,
  Minimize2,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pencil,
  Pin,
  Play,
  Plus,
  Quote,
  Redo2,
  ScanText,
  Search,
  Share2,
  Sparkles,
  Square,
  Star,
  Strikethrough,
  Table2,
  Tag as TagIcon,
  Trash2,
  Underline,
  Undo2,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import type {
  AIAttachmentLangMode,
  ColabShareBundle,
  CollectionViewPrefs,
  ContentEntityType,
  ContentLink,
  DraftRecord,
  Flashcard,
  FolderColorToken,
  FolderMatchMode,
  FolderScope,
  NoteAttachment,
  NoteAttachmentLayout,
  NoteAudioClip,
  NoteImageAttachment,
  NoteTemplate,
  Question,
  SavedView,
  SimilarityFolder,
  StudyNote,
  StudyPhase,
  Tag,
  TargetTranslationLanguage,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { ShareModal, type SharePayload } from "./ShareModal";
import { ConfirmModal } from "./ConfirmModal";
import { ImageAttachmentField } from "./ImageAttachmentField";
import { ResilientClinicalImage } from "./ClinicalImageLightbox";
import { StudyNotesExportModal } from "./StudyNotesExportModal";
import { StudyNotePdfPreviewModal } from "./StudyNotePdfPreviewModal";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { MarkdownGuideModal } from "./MarkdownGuideModal";
import { CollectionToolbar } from "./CollectionToolbar";
import { AutosaveStatusBadge } from "./DraftsDrawerModal";
import { useAutosaveDraft } from "../hooks/useAutosaveDraft";
import {
  copyTextToClipboard,
  extractImageFromDataTransfer,
  readTextFromSystemClipboard,
} from "../utils/clipboard";
import {
  compressImageHighQuality,
  fetchAndCompressImageUrl,
} from "../utils/imageCompression";
import {
  formatTagsList,
  generateNoteReferenceCode,
  isNoteReferenceCodeToken,
  loadNoteRefPattern,
  NOTE_REF_PRESET_PATTERNS,
  parseTagsList,
  saveNoteRefPattern,
} from "../utils/noteReference";
import {
  detectActiveFormatsAtSelection,
  toggleMarkdownFormat,
  type ActiveMarkdownFormats,
  type MarkdownFormatId,
} from "../utils/markdownFormat";
import {
  exportBatchNotesMarkdownZip,
  exportSingleNoteMarkdown,
  parseMarkdownFilesToNotes,
  type ParsedImportedMarkdownNote,
} from "../utils/studyNotesExport";
import { runOfflineTextOcr } from "../utils/ocr";
import {
  detectCurrentLocationLabel,
  formatDateTimeInTimezone,
  getConfiguredTimezone,
} from "../utils/timezone";
import {
  blobToBase64,
  clearNoteDraft,
  deleteNoteAudioBlob,
  getNoteAudioBlob,
  loadNoteDraft,
  parseVideoEmbedInfo,
  pickSupportedAudioRecorderMimeType,
  sanitizeAudioMimeType,
  sanitizeExternalHttpUrl,
  saveNoteAudioBlob,
  saveNoteDraft,
  type NoteDraft,
} from "../utils/sessionContinuity";
import {
  setActiveSpeechRate,
  speakWithGemini,
  stopAllSpeech,
} from "../utils/speech";
import { authFetch } from "../services/googleAuth";
import {
  addContentLink,
  assignNotesToFolder,
  bulkAssignTagToEntities,
  bulkDeleteEntities,
  bulkSetNotesArchived,
  deleteSavedView,
  getAllContentLinks,
  getDefaultViewPrefs,
  getSavedViews,
  loadCollectionViewPrefs,
  removeContentLink,
  resolveFolderMatches,
  saveCollectionViewPrefs,
  saveSavedView,
  toggleEntityPinned,
  toggleFolderItemPin,
} from "../db/extendedDb";

interface StudyNotesViewProps {
  studyNotes: StudyNote[];
  questions: Question[];
  flashcards?: Flashcard[];
  sqliteTags?: Tag[];
  noteTemplates?: NoteTemplate[];
  similarityFolders?: SimilarityFolder[];
  strings: UIStrings;
  uiLang?: string;
  targetLang?: TargetTranslationLanguage;
  aiAttachmentLangMode?: AIAttachmentLangMode;
  timezone?: string;
  defaultAttachmentLayout?: NoteAttachmentLayout;
  defaultAuthor?: string;
  isGoogleConnected?: boolean;
  autosaveEnabled?: boolean;
  initialDraft?: DraftRecord | null;
  focusNoteRequest?: {
    noteId: number;
    openEditor?: boolean;
    nonce: number;
  } | null;
  onDraftsChanged?: () => void;
  onDataChanged?: () => Promise<void> | void;
  onSaveSimilarityFolder?: (input: {
    id?: number;
    name: string;
    description?: string;
    scope?: FolderScope;
    phase?: StudyPhase;
    colorToken?: FolderColorToken;
    matchMode?: FolderMatchMode;
    tagIds?: number[];
  }) => Promise<void>;
  onDeleteSimilarityFolder?: (id: number) => Promise<void>;
  onRequestGoogleSignIn?: () => void;
  onCreateTag?: (name: string) => Promise<Tag>;
  onOpenTagManager?: () => void;
  onOpenReference?: (
    type: ContentEntityType,
    refOrId: string,
    origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }
  ) => void;
  onToggleArchiveNote?: (id: number, archived: boolean) => Promise<void>;
  onBulkArchiveNotes?: (ids: number[], archived: boolean) => Promise<void>;
  onSaveStudyNote: (input: {
    id?: number;
    questionId?: number | null;
    referenceCode?: string;
    title: string;
    content: string;
    step?: USMLEStep | "General";
    tagsText?: string;
    imageWebp?: string | null;
    imageUrl?: string;
    imageCitation?: string;
    images?: NoteImageAttachment[];
    attachments?: NoteAttachment[];
    coverImageIndex?: number;
    audioClips?: NoteAudioClip[];
    createdLocation?: string;
    attachmentLayout?: NoteAttachmentLayout;
    isArchived?: boolean;
  }) => Promise<StudyNote[] | void>;
  onDeleteStudyNote: (id: number) => Promise<void>;
  onSaveNoteTemplate?: (input: {
    id?: number;
    name: string;
    category: string;
    content: string;
    defaultTags?: string;
  }) => Promise<void>;
  onDeleteNoteTemplate?: (id: number) => Promise<void>;
  onUpdateQuestionNote: (question: Question, notes: string) => Promise<void>;
  onOpenQuestion: (
    questionId: number,
    origin?: { noteId?: number; noteTitle?: string; editorOpen?: boolean }
  ) => Promise<void> | void;
}

const FALLBACK_TEMPLATE = `## Core Concept / Diagnosis
- 

## Key Vignette Clues
- 

## Mechanism / Pathophysiology
- 

## Differential Traps & High-Yield Pearl
- `;

const TTS_RATES = [0.75, 1.0, 1.25, 1.5, 2.0] as const;

const DEFAULT_ACTIVE_FORMATS: ActiveMarkdownFormats = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  h1: false,
  h2: false,
  bullet: false,
  numbered: false,
  checklist: false,
  quote: false,
};

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/<\/?u>/gi, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[*_~>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getNoteAllImages(n: StudyNote): NoteImageAttachment[] {
  const fromAtts = (n.attachments ?? [])
    .filter((a) => a.kind === "image" && (a.mediaWebp || a.mediaUrl))
    .map((a) => ({
      imageWebp: a.mediaWebp ?? null,
      imageUrl: a.mediaUrl || "",
      imageCitation: a.sourceCitation || "",
      title: a.title || "",
      description: a.description || "",
      comments: a.comments || "",
      sourceCitation: a.sourceCitation || "",
    }));
  if (fromAtts.length > 0) return fromAtts;

  if (n.images && n.images.length > 0) {
    return n.images.filter((im) => im && (im.imageWebp || im.imageUrl));
  }
  if (n.imageWebp || n.imageUrl) {
    return [
      {
        imageWebp: n.imageWebp ?? null,
        imageUrl: n.imageUrl || "",
        imageCitation: n.imageCitation || "",
      },
    ];
  }
  return [];
}

function getNoteNonImageAttachments(n: StudyNote): NoteAttachment[] {
  return (n.attachments ?? []).filter(
    (a) => a.kind !== "image" && Boolean(sanitizeExternalHttpUrl(a.mediaUrl))
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface OfflineAudioPlayerProps {
  clip: NoteAudioClip;
  isTranscribing: boolean;
  timezone?: string;
  strings: UIStrings;
  onTranscribe: (clip: NoteAudioClip) => void;
  onDelete: (clipId: string) => void;
}

const OfflineAudioPlayer: React.FC<OfflineAudioPlayerProps> = ({
  clip,
  isTranscribing,
  timezone,
  strings,
  onTranscribe,
  onDelete,
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [missingBlob, setMissingBlob] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    void getNoteAudioBlob(clip.id).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setAudioUrl(createdUrl);
        setMissingBlob(false);
      } else {
        setAudioUrl(null);
        setMissingBlob(true);
      }
    });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [clip.id]);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {formatDateTimeInTimezone(
            clip.createdAt,
            timezone || getConfiguredTimezone()
          )}{" "}
          · {clip.durationSec}s
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {!missingBlob && (
            <button
              type="button"
              disabled={isTranscribing}
              onClick={() => onTranscribe(clip)}
              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
            >
              {isTranscribing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Wand2 className="h-3 w-3" />
              )}
              <span>
                {isTranscribing
                  ? strings.notesView.transcribingVoice
                  : strings.notesView.transcribeVoiceBtn}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(clip.id)}
            aria-label={strings.notesView.deleteNote}
            className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {audioUrl ? (
        <audio controls src={audioUrl} className="h-8 w-full" preload="metadata" />
      ) : (
        <p className="text-[11px] italic text-slate-500 dark:text-slate-400">
          {clip.transcript
            ? "Transcript synced (local raw audio stored on original recording device)."
            : "Audio stored locally on original recording device."}
        </p>
      )}

      {clip.transcript && (
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {clip.transcript}
        </p>
      )}
    </div>
  );
};

export const StudyNotesView: React.FC<StudyNotesViewProps> = ({
  studyNotes,
  questions,
  flashcards = [],
  sqliteTags = [],
  noteTemplates = [],
  similarityFolders = [],
  strings,
  uiLang = "en",
  targetLang = "pt-BR",
  aiAttachmentLangMode = "en",
  timezone,
  defaultAttachmentLayout = "below",
  defaultAuthor,
  isGoogleConnected = false,
  autosaveEnabled = true,
  initialDraft = null,
  focusNoteRequest = null,
  onDraftsChanged,
  onDataChanged,
  onSaveSimilarityFolder,
  onDeleteSimilarityFolder,
  onRequestGoogleSignIn,
  onCreateTag,
  onOpenTagManager,
  onOpenReference,
  onToggleArchiveNote,
  onBulkArchiveNotes,
  onSaveStudyNote,
  onDeleteStudyNote,
  onSaveNoteTemplate,
  onDeleteNoteTemplate,
  onUpdateQuestionNote,
  onOpenQuestion,
}) => {
  const activeTz = timezone || getConfiguredTimezone();
  const [search, setSearch] = useState("");
  const [filterKind, setFilterKind] = useState<"all" | "standalone" | "question">("all");
  const [archiveFilter, setArchiveFilter] = useState<"active" | "archived" | "all">("active");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("ALL");
  const [selectedFolderId, setSelectedFolderId] = useState<number | "ALL">("ALL");
  const [globalFormatted, setGlobalFormatted] = useState<boolean>(true);
  const [rawCardOverrides, setRawCardOverrides] = useState<Record<string, boolean>>({});
  const [embeddedVideoKeys, setEmbeddedVideoKeys] = useState<Record<string, boolean>>({});

  // Quick tag preset & reference code pattern
  const [newPresetTag, setNewPresetTag] = useState("");
  const [refPattern, setRefPattern] = useState<string>(() => loadNoteRefPattern());
  const [patternPanelOpen, setPatternPanelOpen] = useState(false);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | undefined>();
  const [noteTitle, setNoteTitle] = useState("");
  const [noteRefCode, setNoteRefCode] = useState("");
  const [noteStep, setNoteStep] = useState<USMLEStep | "General">("Step 1");
  const [noteTags, setNoteTags] = useState("");
  const [noteTagDraft, setNoteTagDraft] = useState("");
  const [noteQuestionId, setNoteQuestionId] = useState<number | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [noteCreatedLocation, setNoteCreatedLocation] = useState("");
  const [locatingGps, setLocatingGps] = useState(false);
  const [noteAttachmentLayout, setNoteAttachmentLayout] = useState<NoteAttachmentLayout>(
    defaultAttachmentLayout || "below"
  );
  const [noteIsArchived, setNoteIsArchived] = useState(false);
  const [noteImages, setNoteImages] = useState<NoteImageAttachment[]>([]);
  const [noteOtherAttachments, setNoteOtherAttachments] = useState<NoteAttachment[]>([]);
  const [noteCoverIndex, setNoteCoverIndex] = useState<number>(0);
  const [noteAudioClips, setNoteAudioClips] = useState<NoteAudioClip[]>([]);
  const [stagingImage, setStagingImage] = useState<{
    imageWebp: string | null;
    imageUrl: string;
    imageCitation: string;
  }>({ imageWebp: null, imageUrl: "", imageCitation: "" });
  const [showImageAdder, setShowImageAdder] = useState(false);
  const [saving, setSaving] = useState(false);

  // OCR & AI Attachment Synopsis state
  const [ocrBusyIdx, setOcrBusyIdx] = useState<number | null>(null);
  const [ocrProgressPct, setOcrProgressPct] = useState<number | null>(null);
  const [aiAnalyzingKey, setAiAnalyzingKey] = useState<string | null>(null);
  const [attachmentNotice, setAttachmentNotice] = useState<string | null>(null);
  const [attachmentAiLang, setAttachmentAiLang] = useState<AIAttachmentLangMode>(
    aiAttachmentLangMode
  );

  useEffect(() => {
    setAttachmentAiLang(aiAttachmentLangMode);
  }, [aiAttachmentLangMode]);

  const resolvedAttachmentAiLang =
    attachmentAiLang === "target" ? targetLang : "en";

  // Direct Unified Similarity Folder Manager state (Create / Edit / Delete / Assign)
  const [noteAssignedFolderIds, setNoteAssignedFolderIds] = useState<number[]>([]);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<number | undefined>();
  const [folderNameDraft, setFolderNameDraft] = useState("");
  const [folderDescDraft, setFolderDescDraft] = useState("");
  const [folderColorDraft, setFolderColorDraft] = useState<FolderColorToken>("sky");
  const [folderScopeDraft, setFolderScopeDraft] = useState<FolderScope>("both");
  const [folderMatchDraft, setFolderMatchDraft] =
    useState<FolderMatchMode>("manual_only");
  const [folderTagIdsDraft, setFolderTagIdsDraft] = useState<number[]>([]);
  const [folderSaving, setFolderSaving] = useState(false);

  const openCreateFolderModal = () => {
    setEditingFolderId(undefined);
    setFolderNameDraft("");
    setFolderDescDraft("");
    setFolderColorDraft("sky");
    setFolderScopeDraft("both");
    setFolderMatchDraft("manual_only");
    setFolderTagIdsDraft([]);
    setFolderModalOpen(true);
  };

  const openEditFolderModal = (f: SimilarityFolder) => {
    setEditingFolderId(f.id);
    setFolderNameDraft(f.name);
    setFolderDescDraft(f.description || "");
    setFolderColorDraft(f.colorToken || "sky");
    setFolderScopeDraft(f.scope || "both");
    setFolderMatchDraft(f.matchMode || "manual_only");
    setFolderTagIdsDraft(f.tags.map((t) => t.id));
    setFolderModalOpen(true);
  };

  const handleSaveFolderModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveSimilarityFolder || !folderNameDraft.trim()) return;
    setFolderSaving(true);
    try {
      const effectiveMatchMode: FolderMatchMode =
        folderTagIdsDraft.length === 0 && folderMatchDraft !== "manual_only"
          ? "manual_only"
          : folderMatchDraft;
      await onSaveSimilarityFolder({
        id: editingFolderId,
        name: folderNameDraft.trim(),
        description: folderDescDraft.trim(),
        scope: folderScopeDraft,
        colorToken: folderColorDraft,
        matchMode: effectiveMatchMode,
        tagIds: folderTagIdsDraft,
      });
      setFolderModalOpen(false);
    } finally {
      setFolderSaving(false);
    }
  };

  // Structured attachment adder (video / document)
  const [attFormKind, setAttFormKind] = useState<"video" | "document" | null>(null);
  const [attUrl, setAttUrl] = useState("");
  const [attTitle, setAttTitle] = useState("");
  const [attDesc, setAttDesc] = useState("");
  const [attComments, setAttComments] = useState("");
  const [attSource, setAttSource] = useState("");
  const [attTimestamp, setAttTimestamp] = useState("");

  // Cross-links state
  const [allContentLinks, setAllContentLinks] = useState<ContentLink[]>([]);
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");

  // Markdown editor UI & active format detection
  const [editorMode, setEditorMode] = useState<"edit" | "split" | "preview">("split");
  const [editorExpanded, setEditorExpanded] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [activeFormats, setActiveFormats] = useState<ActiveMarkdownFormats>(
    DEFAULT_ACTIVE_FORMATS
  );
  const [guideOpen, setGuideOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Local draft fallback banner
  const [recoverableDraft, setRecoverableDraft] = useState<NoteDraft | null>(() =>
    loadNoteDraft()
  );

  // Templates picker & CRUD modal
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [tplEditingId, setTplEditingId] = useState<number | undefined>();
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState("Clinical");
  const [tplDefaultTags, setTplDefaultTags] = useState("");
  const [tplContent, setTplContent] = useState("");
  const [tplSaving, setTplSaving] = useState(false);

  // Inline edit state for question-attached notes
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [questionNoteDraft, setQuestionNoteDraft] = useState("");

  // Variable-speed TTS state
  const [ttsSpeed, setTtsSpeed] = useState<number>(1.0);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // Offline voice recorder + transcription state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [transcribingClipId, setTranscribingClipId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);

  // Modals & exports
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<StudyNote | null>(null);
  const [bookletModalOpen, setBookletModalOpen] = useState(false);
  const [pdfPreviewNote, setPdfPreviewNote] = useState<StudyNote | null>(null);
  const [highlightedNoteId, setHighlightedNoteId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState(false);

  // .md Import modal
  const mdImportInputRef = useRef<HTMLInputElement | null>(null);
  const [mdImportOpen, setMdImportOpen] = useState(false);
  const [mdParsedNotes, setMdParsedNotes] = useState<ParsedImportedMarkdownNote[]>([]);
  const [mdImportFolderId, setMdImportFolderId] = useState<number | "">("");
  const [mdImportExtraTags, setMdImportExtraTags] = useState("");
  const [mdImporting, setMdImporting] = useState(false);

  // Collection views, grouping, saved views & bulk actions
  const [viewPrefs, setViewPrefs] = useState<CollectionViewPrefs>(() =>
    getDefaultViewPrefs("note")
  );
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTagId, setBulkTagId] = useState<string>("");
  const [bulkFolderId, setBulkFolderId] = useState<string>("");
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Load collection view prefs, saved views, and cross-links
  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [loadedPrefs, views, links] = await Promise.all([
          loadCollectionViewPrefs("note"),
          getSavedViews("note"),
          getAllContentLinks(),
        ]);
        if (!mounted) return;
        setViewPrefs(loadedPrefs);
        setSavedViews(views);
        setAllContentLinks(links);
      } catch {
        // Ignore on initial load
      }
    })();
    return () => {
      mounted = false;
    };
  }, [studyNotes.length]);

  const refreshContentLinks = async () => {
    try {
      setAllContentLinks(await getAllContentLinks());
    } catch {
      // Ignore
    }
  };

  // SQLite-backed Autosave Draft hook
  const serializedDraftPayload = useMemo(
    () =>
      JSON.stringify({
        editingId: editingNoteId ?? null,
        title: noteTitle,
        referenceCode: noteRefCode,
        content: noteContent,
        step: noteStep,
        tagsText: noteTags,
        questionId: noteQuestionId,
        createdLocation: noteCreatedLocation,
        attachmentLayout: noteAttachmentLayout,
        images: noteImages,
        attachments: noteOtherAttachments,
        coverImageIndex: noteCoverIndex,
        audioClips: noteAudioClips,
      }),
    [
      editingNoteId,
      noteTitle,
      noteRefCode,
      noteContent,
      noteStep,
      noteTags,
      noteQuestionId,
      noteCreatedLocation,
      noteAttachmentLayout,
      noteImages,
      noteOtherAttachments,
      noteCoverIndex,
      noteAudioClips,
    ]
  );

  const hasEditorContent =
    editorOpen &&
    Boolean(
      noteTitle.trim() ||
        noteContent.trim() ||
        noteImages.length > 0 ||
        noteOtherAttachments.length > 0 ||
        noteAudioClips.length > 0
    );

  const {
    status: autosaveStatus,
    lastSavedAt: autosaveLastSavedAt,
    resetBaseline,
    clearCurrentDraft,
  } = useAutosaveDraft({
    enabled: autosaveEnabled && editorOpen,
    entityType: "note",
    targetId: editingNoteId ?? null,
    initialDraftId: initialDraft?.id ?? null,
    hasContent: hasEditorContent,
    titlePreview: noteTitle.trim() || noteRefCode.trim() || strings.drafts.untitledDraft,
    serializedPayload: serializedDraftPayload,
    onDraftsChanged,
  });

  // Also keep localStorage NoteDraft synced for immediate local recovery
  useEffect(() => {
    if (!editorOpen || !autosaveEnabled || !hasEditorContent) return;
    const timer = window.setTimeout(() => {
      const draft: NoteDraft = {
        editingId: editingNoteId ?? null,
        title: noteTitle,
        referenceCode: noteRefCode,
        content: noteContent,
        step: noteStep,
        tagsText: noteTags,
        questionId: noteQuestionId,
        createdLocation: noteCreatedLocation,
        attachmentLayout: noteAttachmentLayout,
        images: noteImages,
        attachments: noteOtherAttachments,
        coverImageIndex: noteCoverIndex,
        audioClips: noteAudioClips,
        updatedAt: new Date().toISOString(),
      };
      saveNoteDraft(draft);
      setRecoverableDraft(draft);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    editorOpen,
    autosaveEnabled,
    hasEditorContent,
    editingNoteId,
    noteTitle,
    noteRefCode,
    noteContent,
    noteStep,
    noteTags,
    noteQuestionId,
    noteCreatedLocation,
    noteAttachmentLayout,
    noteImages,
    noteOtherAttachments,
    noteCoverIndex,
    noteAudioClips,
  ]);

  // Resume initialDraft from DraftsDrawerModal
  useEffect(() => {
    if (!initialDraft || initialDraft.entityType !== "note") return;
    try {
      const p = JSON.parse(initialDraft.payloadJson) as Partial<NoteDraft>;
      setEditingNoteId(p.editingId ?? initialDraft.targetId ?? undefined);
      setNoteTitle(p.title || "");
      setNoteRefCode(p.referenceCode || "");
      setNoteStep(p.step || "Step 1");
      setNoteTags(p.tagsText || "");
      setNoteQuestionId(p.questionId ?? null);
      setNoteContent(p.content || "");
      setNoteCreatedLocation(p.createdLocation || "");
      setNoteAttachmentLayout(p.attachmentLayout || defaultAttachmentLayout || "below");
      setNoteIsArchived(false);
      setNoteImages(p.images || []);
      setNoteOtherAttachments((p.attachments || []).filter((a) => a.kind !== "image"));
      setNoteCoverIndex(p.coverImageIndex ?? 0);
      setNoteAudioClips(p.audioClips || []);
      setUndoStack([]);
      setRedoStack([]);
      setEditorOpen(true);
      resetBaseline(initialDraft.payloadJson, initialDraft.id);
    } catch {
      // Ignore invalid JSON
    }
  }, [initialDraft, resetBaseline, defaultAttachmentLayout]);

  // Handle deep-link focus / Back-button return to a specific study note
  useEffect(() => {
    if (!focusNoteRequest) return;
    const { noteId, openEditor: shouldOpenEditor } = focusNoteRequest;
    const target = studyNotes.find((n) => n.id === noteId);
    if (!target) return;

    if (target.isArchived && archiveFilter === "active") {
      setArchiveFilter("all");
    } else if (!target.isArchived && archiveFilter === "archived") {
      setArchiveFilter("all");
    }
    if (filterKind === "question") setFilterKind("all");
    if (search.trim()) setSearch("");
    if (selectedTagFilter !== "ALL") setSelectedTagFilter("ALL");
    if (selectedFolderId !== "ALL") setSelectedFolderId("ALL");
    setCollapsedGroups({});

    if (shouldOpenEditor) {
      openEditStandalone(target);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setEditorOpen(false);
    setHighlightedNoteId(noteId);
    const scrollTimer = window.setTimeout(() => {
      const nodes = document.querySelectorAll<HTMLElement>(
        `[data-note-id="${noteId}"]`
      );
      const visible =
        Array.from(nodes).find((el) => el.offsetParent !== null) || nodes[0];
      visible?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 90);
    const clearTimer = window.setTimeout(() => {
      setHighlightedNoteId((prev) => (prev === noteId ? null : prev));
    }, 2600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusNoteRequest?.nonce]);

  // Stop speech / recorder cleanly on unmount
  useEffect(() => {
    return () => {
      stopAllSpeech();
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const refreshSelectionFormats = (overrideText?: string, posStart?: number, posEnd?: number) => {
    const el = textareaRef.current;
    const text = overrideText ?? noteContent;
    const s = posStart ?? el?.selectionStart ?? text.length;
    const e = posEnd ?? el?.selectionEnd ?? text.length;
    setActiveFormats(detectActiveFormatsAtSelection(text, s, e));
  };

  const triggerCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCopyText = async (key: string, text: string) => {
    if (!text.trim()) return;
    const ok = await copyTextToClipboard(text);
    if (ok) triggerCopied(key);
  };

  const updateNoteContentWithHistory = (nextVal: string) => {
    setUndoStack((prev) => [...prev.slice(-39), noteContent]);
    setRedoStack([]);
    setNoteContent(nextVal);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-39), noteContent]);
    setNoteContent(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-39), noteContent]);
    setNoteContent(next);
  };

  const applySmartFormat = (formatId: MarkdownFormatId) => {
    const el = textareaRef.current;
    const selStart = el?.selectionStart ?? noteContent.length;
    const selEnd = el?.selectionEnd ?? noteContent.length;
    const { nextText, nextSelStart, nextSelEnd } = toggleMarkdownFormat(
      noteContent,
      selStart,
      selEnd,
      formatId
    );
    updateNoteContentWithHistory(nextText);
    refreshSelectionFormats(nextText, nextSelStart, nextSelEnd);
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextSelStart, nextSelEnd);
    });
  };

  const insertCodeBlock = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? noteContent.length;
    const end = el?.selectionEnd ?? noteContent.length;
    const selected = noteContent.slice(start, end) || "pathway / algorithm steps";
    const before = noteContent.slice(0, start);
    const after = noteContent.slice(end);
    const snippet = `${before && !before.endsWith("\n") ? "\n" : ""}\`\`\`\n${selected}\n\`\`\``;
    const next = `${before}${snippet}${after}`;
    updateNoteContentWithHistory(next);
    const caret = before.length + snippet.length;
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(caret, caret);
    });
  };

  const insertRawSnippetAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? noteContent.length;
    const end = el?.selectionEnd ?? noteContent.length;
    const before = noteContent.slice(0, start);
    const after = noteContent.slice(end);
    const sep = before && !before.endsWith("\n") && snippet.includes("\n") ? "\n" : "";
    const next = `${before}${sep}${snippet}${after}`;
    updateNoteContentWithHistory(next);
    const pos = before.length + sep.length + snippet.length;
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(pos, pos);
      refreshSelectionFormats(next, pos, pos);
    });
  };

  const handlePasteNoteText = async () => {
    const pasted = await readTextFromSystemClipboard();
    if (!pasted) return;
    const next = noteContent.trim()
      ? `${noteContent.trimEnd()}\n\n${pasted}`
      : pasted;
    updateNoteContentWithHistory(next);
  };

  const handleEditorPaste = async (e: React.ClipboardEvent<HTMLFormElement>) => {
    const dt = e.clipboardData;
    if (!dt) return;
    const target = e.target as HTMLElement | null;
    const isTextField =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement;
    const hasImageFile = Array.from(dt.items || []).some(
      (i) => i.kind === "file" && i.type.startsWith("image/")
    );
    if (isTextField && !hasImageFile) return;

    const extracted = await extractImageFromDataTransfer(dt);
    if (!extracted) return;

    e.preventDefault();
    if (extracted.kind === "blob") {
      try {
        const compressed = await compressImageHighQuality(extracted.blob, "balanced");
        setNoteImages((prev) => [
          ...prev,
          { imageWebp: compressed.dataUrl, imageUrl: "", imageCitation: "" },
        ]);
      } catch {
        // Ignore decode failure
      }
    } else {
      try {
        const compressed = await fetchAndCompressImageUrl(extracted.url, "balanced");
        setNoteImages((prev) => [
          ...prev,
          { imageWebp: compressed.dataUrl, imageUrl: "", imageCitation: "" },
        ]);
      } catch {
        setNoteImages((prev) => [
          ...prev,
          { imageWebp: null, imageUrl: extracted.url, imageCitation: "" },
        ]);
      }
    }
  };

  const addStagedImageToGallery = () => {
    if (!stagingImage.imageWebp && !stagingImage.imageUrl.trim()) return;
    setNoteImages((prev) => [
      ...prev,
      {
        imageWebp: stagingImage.imageWebp,
        imageUrl: stagingImage.imageUrl.trim(),
        imageCitation: stagingImage.imageCitation.trim(),
        sourceCitation: stagingImage.imageCitation.trim(),
        title: "",
        description: "",
        comments: "",
      },
    ]);
    setStagingImage({ imageWebp: null, imageUrl: "", imageCitation: "" });
    setShowImageAdder(false);
  };

  const handleAddMultipleImages = (
    items: Array<{ imageWebp: string; title?: string }>
  ) => {
    if (items.length === 0) return;
    setNoteImages((prev) => [
      ...prev,
      ...items.map((it) => ({
        imageWebp: it.imageWebp,
        imageUrl: "",
        imageCitation: "",
        sourceCitation: "",
        title: (it.title || "").trim(),
        description: "",
        comments: "",
      })),
    ]);
    setStagingImage({ imageWebp: null, imageUrl: "", imageCitation: "" });
    setShowImageAdder(false);
  };

  const handleDetectLocation = async () => {
    setLocatingGps(true);
    try {
      const detected = await detectCurrentLocationLabel();
      if (detected?.label) {
        setNoteCreatedLocation(detected.label);
      }
    } finally {
      setLocatingGps(false);
    }
  };

  const extractBase64PayloadFromImage = async (
    im: NoteImageAttachment
  ): Promise<{ base64: string; mimeType: string } | null> => {
    let dataUrl = im.imageWebp || "";
    if (!dataUrl && im.imageUrl) {
      const compressed = await fetchAndCompressImageUrl(im.imageUrl, "balanced");
      dataUrl = compressed.dataUrl;
    }
    if (!dataUrl || !dataUrl.includes(",")) return null;
    const [header, b64] = dataUrl.split(",", 2);
    const mimeMatch = header.match(/data:([^;]+);/i);
    return {
      base64: b64,
      mimeType: mimeMatch?.[1] || "image/webp",
    };
  };

  const handleOfflineOcrImage = async (idx: number) => {
    const im = noteImages[idx];
    if (!im) return;
    const src = im.imageWebp || im.imageUrl;
    if (!src) return;
    setAttachmentNotice(null);
    setOcrBusyIdx(idx);
    setOcrProgressPct(0);
    try {
      const res = await runOfflineTextOcr(src, (pct) => setOcrProgressPct(pct));
      const text = (res?.rawText || "").trim();
      if (!text) {
        setAttachmentNotice("No text detected in image (offline OCR).");
        return;
      }
      const header = im.title?.trim() ? `> **OCR (${im.title.trim()}):**\n` : `> **OCR:**\n`;
      const block = `${header}${text}`;
      updateNoteContentWithHistory(
        noteContent.trim() ? `${noteContent.trimEnd()}\n\n${block}` : block
      );
      setAttachmentNotice("Offline OCR text inserted into note.");
    } catch (err) {
      setAttachmentNotice(
        err instanceof Error ? err.message : "Offline OCR failed."
      );
    } finally {
      setOcrBusyIdx(null);
      setOcrProgressPct(null);
    }
  };

  const handleAiVisionOcrImage = async (idx: number) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn?.();
      return;
    }
    const im = noteImages[idx];
    if (!im) return;
    const key = `ocr-ai-${idx}`;
    setAttachmentNotice(null);
    setAiAnalyzingKey(key);
    try {
      const payload = await extractBase64PayloadFromImage(im);
      if (!payload) {
        setAttachmentNotice("Unable to read image data for AI Vision OCR.");
        return;
      }
      const res = await authFetch("/api/gemini/vision-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: payload.base64,
          mimeType: payload.mimeType,
          preferredLang: uiLang,
        }),
      });
      const data = (await res.json()) as {
        detectedText?: string;
        visualFindings?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "AI Vision OCR failed.");
      const pieces: string[] = [];
      if (data.detectedText?.trim()) pieces.push(data.detectedText.trim());
      if (data.visualFindings?.trim()) {
        pieces.push(`**Visual Findings:** ${data.visualFindings.trim()}`);
      }
      if (pieces.length === 0) {
        setAttachmentNotice("AI Vision did not detect text in this image.");
        return;
      }
      const block = pieces.join("\n\n");
      updateNoteContentWithHistory(
        noteContent.trim() ? `${noteContent.trimEnd()}\n\n${block}` : block
      );
      setAttachmentNotice("AI Vision OCR transcription inserted into note.");
    } catch (err) {
      setAttachmentNotice(
        err instanceof Error ? err.message : "AI Vision OCR failed."
      );
    } finally {
      setAiAnalyzingKey(null);
    }
  };

  const handleAiAnalyzeImage = async (idx: number) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn?.();
      return;
    }
    const im = noteImages[idx];
    if (!im) return;
    const key = `analyze-img-${idx}`;
    setAttachmentNotice(null);
    setAiAnalyzingKey(key);
    try {
      const payload = await extractBase64PayloadFromImage(im);
      if (!payload) {
        setAttachmentNotice("Unable to read image for AI synopsis.");
        return;
      }
      const res = await authFetch("/api/gemini/analyze-attachment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "image",
          imageBase64: payload.base64,
          mimeType: payload.mimeType,
          existingTitle: im.title || "",
          existingSource: im.sourceCitation || im.imageCitation || "",
          existingDescription: im.description || "",
          noteContext: `${noteTitle}\n${noteContent}`.slice(0, 1200),
          preferredLang: resolvedAttachmentAiLang,
        }),
      });
      const data = (await res.json()) as {
        suggestedTitle?: string;
        suggestedSource?: string;
        suggestedDescription?: string;
        suggestedCommentsSynopsis?: string;
        providerUsed?: string;
        fallbackFrom?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "AI attachment analysis failed.");
      setNoteImages((prev) =>
        prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                title: data.suggestedTitle?.trim() || item.title || "",
                sourceCitation:
                  data.suggestedSource?.trim() ||
                  item.sourceCitation ||
                  item.imageCitation ||
                  "",
                imageCitation:
                  data.suggestedSource?.trim() ||
                  item.imageCitation ||
                  item.sourceCitation ||
                  "",
                description:
                  data.suggestedDescription?.trim() || item.description || "",
                comments:
                  data.suggestedCommentsSynopsis?.trim() || item.comments || "",
              }
            : item
        )
      );
      const provTag = data.providerUsed
        ? ` (${data.providerUsed}${data.fallbackFrom ? ` · fallback from ${data.fallbackFrom}` : ""} · ${resolvedAttachmentAiLang.toUpperCase()})`
        : "";
      setAttachmentNotice(`AI filled title, source, description & synopsis${provTag}.`);
    } catch (err) {
      setAttachmentNotice(
        err instanceof Error ? err.message : "AI attachment analysis failed."
      );
    } finally {
      setAiAnalyzingKey(null);
    }
  };

  const handleAiAnalyzeLink = async (
    kind: "video" | "document",
    url: string,
    targetIdx?: number
  ) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn?.();
      return;
    }
    const safeUrl = sanitizeExternalHttpUrl(url);
    if (!safeUrl) return;
    const key = targetIdx !== undefined ? `analyze-att-${targetIdx}` : "analyze-att-new";
    setAttachmentNotice(null);
    setAiAnalyzingKey(key);
    try {
      const existing =
        targetIdx !== undefined ? noteOtherAttachments[targetIdx] : null;
      const res = await authFetch("/api/gemini/analyze-attachment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          mediaUrl: safeUrl,
          existingTitle: existing ? existing.title : attTitle,
          existingSource: existing ? existing.sourceCitation : attSource,
          existingDescription: existing ? existing.description : attDesc,
          noteContext: `${noteTitle}\n${noteContent}`.slice(0, 1200),
          preferredLang: resolvedAttachmentAiLang,
        }),
      });
      const data = (await res.json()) as {
        suggestedTitle?: string;
        suggestedSource?: string;
        suggestedDescription?: string;
        suggestedCommentsSynopsis?: string;
        providerUsed?: string;
        fallbackFrom?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "AI link analysis failed.");

      if (targetIdx !== undefined) {
        setNoteOtherAttachments((prev) =>
          prev.map((item, i) =>
            i === targetIdx
              ? {
                  ...item,
                  title: data.suggestedTitle?.trim() || item.title,
                  sourceCitation:
                    data.suggestedSource?.trim() || item.sourceCitation,
                  description:
                    data.suggestedDescription?.trim() || item.description,
                  comments:
                    data.suggestedCommentsSynopsis?.trim() || item.comments || "",
                }
              : item
          )
        );
      } else {
        if (data.suggestedTitle?.trim()) setAttTitle(data.suggestedTitle.trim());
        if (data.suggestedSource?.trim()) setAttSource(data.suggestedSource.trim());
        if (data.suggestedDescription?.trim()) setAttDesc(data.suggestedDescription.trim());
        if (data.suggestedCommentsSynopsis?.trim()) {
          setAttComments(data.suggestedCommentsSynopsis.trim());
        }
      }
      const provTag = data.providerUsed
        ? ` (${data.providerUsed}${data.fallbackFrom ? ` · fallback from ${data.fallbackFrom}` : ""} · ${resolvedAttachmentAiLang.toUpperCase()})`
        : "";
      setAttachmentNotice(`AI filled attachment metadata & synopsis${provTag}.`);
    } catch (err) {
      setAttachmentNotice(
        err instanceof Error ? err.message : "AI link analysis failed."
      );
    } finally {
      setAiAnalyzingKey(null);
    }
  };

  const handleAddOtherAttachment = () => {
    if (!attFormKind) return;
    const safeUrl = sanitizeExternalHttpUrl(attUrl);
    if (!safeUrl) return;
    const vid = parseVideoEmbedInfo(safeUrl);
    const provider: NoteAttachment["externalProvider"] =
      attFormKind === "video"
        ? vid.provider === "youtube" || vid.provider === "vimeo"
          ? vid.provider
          : "other"
        : /drive\.google\.com/i.test(safeUrl)
        ? "google_drive"
        : /\.pdf(\?|$)/i.test(safeUrl)
        ? "pdf"
        : "other";

    setNoteOtherAttachments((prev) => [
      ...prev,
      {
        kind: attFormKind,
        title: attTitle.trim(),
        description: attDesc.trim(),
        comments: attComments.trim(),
        sourceCitation: attSource.trim(),
        mediaWebp: null,
        mediaUrl: safeUrl,
        externalProvider: provider,
        timestampLabel:
          attFormKind === "video"
            ? attTimestamp.trim() || vid.timestampLabel
            : "",
        mimeType: "",
        isCover: false,
        sortOrder: prev.length,
      },
    ]);
    setAttFormKind(null);
    setAttUrl("");
    setAttTitle("");
    setAttDesc("");
    setAttComments("");
    setAttSource("");
    setAttTimestamp("");
  };

  const addTagTokenToNote = (rawTag: string) => {
    const clean = rawTag.trim();
    if (!clean) return;
    // Never auto-create or add tags derived from note reference codes (#NOTE...)
    if (isNoteReferenceCodeToken(clean, noteRefCode)) return;
    const existing = parseTagsList(noteTags);
    const updated = formatTagsList([...existing, clean]);
    setNoteTags(updated);
    if (
      onCreateTag &&
      !sqliteTags.some((t) => t.name.toLowerCase() === clean.toLowerCase())
    ) {
      void onCreateTag(clean);
    }
  };

  const removeTagTokenFromNote = (tagToRemove: string) => {
    const remaining = parseTagsList(noteTags).filter(
      (t) => t.toLowerCase() !== tagToRemove.toLowerCase()
    );
    setNoteTags(formatTagsList(remaining));
  };

  const handleToggleTts = async (key: string, text: string) => {
    if (speakingKey === key) {
      stopAllSpeech();
      setSpeakingKey(null);
      return;
    }
    const clean = stripMarkdownForSpeech(text);
    if (!clean) return;
    setSpeakingKey(key);
    const langCode = uiLang.startsWith("pt")
      ? "pt-BR"
      : uiLang.startsWith("es")
      ? "es-ES"
      : "en-US";
    await speakWithGemini(clean, langCode, ttsSpeed, () => {
      setSpeakingKey((prev) => (prev === key ? null : prev));
    });
  };

  const handleSpeedChange = (rate: number) => {
    setTtsSpeed(rate);
    setActiveSpeechRate(rate);
  };

  // Safari/WebKit-safe Voice recording
  const startVoiceRecording = async () => {
    setRecordingError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setRecordingError("Audio recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickSupportedAudioRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        const finalType = sanitizeAudioMimeType(
          recorder.mimeType || mimeType || "audio/mp4"
        );
        const blob = new Blob(recordChunksRef.current, { type: finalType });
        if (blob.size > 0) {
          const clipId = `note_aud_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}`;
          await saveNoteAudioBlob(clipId, blob);
          setNoteAudioClips((prev) => [
            ...prev,
            {
              id: clipId,
              createdAt: new Date().toISOString(),
              durationSec,
              mimeType: finalType,
            },
          ]);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
      }, 500);
    } catch (err) {
      setRecordingError(
        err instanceof Error ? err.message : "Microphone access denied."
      );
    }
  };

  const stopVoiceRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleTranscribeClip = async (clip: NoteAudioClip) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn?.();
      return;
    }
    setRecordingError(null);
    setTranscribingClipId(clip.id);
    try {
      const blob = await getNoteAudioBlob(clip.id);
      if (!blob) {
        setRecordingError("Local audio file not found on this device.");
        return;
      }
      const audioBase64 = await blobToBase64(blob);
      const mimeType = sanitizeAudioMimeType(clip.mimeType || blob.type || "audio/mp4");
      const res = await authFetch("/api/gemini/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64, mimeType }),
      });
      const raw = await res.text();
      let data: { transcript?: string; error?: string } = {};
      try {
        data = JSON.parse(raw) as { transcript?: string; error?: string };
      } catch {
        throw new Error(raw || `Transcription failed (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }
      const transcript = (data.transcript || "").trim();
      if (!transcript) return;

      setNoteAudioClips((prev) =>
        prev.map((c) => (c.id === clip.id ? { ...c, transcript } : c))
      );
      const stamped = `\n\n> **Voice Note (${formatDateTimeInTimezone(
        clip.createdAt,
        activeTz
      )})**: ${transcript}`;
      updateNoteContentWithHistory(
        noteContent.trim() ? `${noteContent.trimEnd()}${stamped}` : transcript
      );
    } catch (err) {
      setRecordingError(
        err instanceof Error ? err.message : "Audio transcription failed."
      );
    } finally {
      setTranscribingClipId(null);
    }
  };

  const handleDeleteAudioClip = async (clipId: string) => {
    await deleteNoteAudioBlob(clipId);
    setNoteAudioClips((prev) => prev.filter((c) => c.id !== clipId));
  };

  // Discover all tags across SQLite tags + notes + questions
  const allAvailableTags = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of sqliteTags) {
      const clean = t.name.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    for (const n of studyNotes) {
      for (const t of parseTagsList(n.tagsText)) {
        if (!map.has(t.toLowerCase())) map.set(t.toLowerCase(), t);
      }
    }
    for (const q of questions) {
      if (!q.notes.trim()) continue;
      for (const t of q.tags) {
        const clean = t.name.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [sqliteTags, studyNotes, questions]);

  const noteFolders = useMemo(
    () =>
      similarityFolders.filter(
        (f) => f.scope === "both" || f.scope === "notes"
      ),
    [similarityFolders]
  );

  const folderMatchByFolderId = useMemo(() => {
    const out = new Map<number, ReturnType<typeof resolveFolderMatches>>();
    for (const f of noteFolders) {
      out.set(f.id, resolveFolderMatches(f, questions, studyNotes));
    }
    return out;
  }, [noteFolders, questions, studyNotes]);

  const folderNamesForNoteId = useMemo(() => {
    const out = new Map<number, string[]>();
    for (const f of noteFolders) {
      const m = folderMatchByFolderId.get(f.id);
      if (!m) continue;
      for (const nId of m.noteIds) {
        const arr = out.get(nId) ?? [];
        arr.push(f.name);
        out.set(nId, arr);
      }
    }
    return out;
  }, [noteFolders, folderMatchByFolderId]);

  const linksByNoteId = useMemo(() => {
    const out = new Map<number, ContentLink[]>();
    for (const l of allContentLinks) {
      if (l.sourceType === "note") {
        const arr = out.get(l.sourceId) ?? [];
        arr.push(l);
        out.set(l.sourceId, arr);
      }
      if (l.targetType === "note") {
        const arr = out.get(l.targetId) ?? [];
        arr.push({
          ...l,
          targetType: l.sourceType,
          targetId: l.sourceId,
          targetTitle:
            l.sourceType === "question"
              ? questions.find((q) => q.id === l.sourceId)?.title
              : l.sourceType === "note"
              ? studyNotes.find((n) => n.id === l.sourceId)?.title
              : flashcards.find((c) => c.id === l.sourceId)?.front,
        });
        out.set(l.targetId, arr);
      }
    }
    return out;
  }, [allContentLinks, questions, studyNotes, flashcards]);

  const questionsWithNotes = useMemo(
    () => questions.filter((q) => q.notes.trim().length > 0),
    [questions]
  );

  const activeNotesCount = useMemo(
    () => studyNotes.filter((n) => !n.isArchived).length,
    [studyNotes]
  );
  const archivedNotesCount = useMemo(
    () => studyNotes.filter((n) => Boolean(n.isArchived)).length,
    [studyNotes]
  );

  const filteredStandalone = useMemo(() => {
    const folderMatch =
      selectedFolderId !== "ALL"
        ? folderMatchByFolderId.get(selectedFolderId)
        : undefined;

    const list = studyNotes.filter((n) => {
      if (filterKind === "question") return false;
      if (archiveFilter === "active" && n.isArchived) return false;
      if (archiveFilter === "archived" && !n.isArchived) return false;
      if (folderMatch && !folderMatch.noteIds.has(n.id)) return false;
      if (selectedTagFilter !== "ALL") {
        const tags = parseTagsList(n.tagsText).map((t) => t.toLowerCase());
        if (!tags.includes(selectedTagFilter.toLowerCase())) return false;
      }
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return `${n.title} ${n.referenceCode || ""} ${n.content} ${n.tagsText} ${
        n.questionTitle || ""
      } ${n.createdLocation || ""}`
        .toLowerCase()
        .includes(s);
    });

    const dir = viewPrefs.sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (viewPrefs.pinnedFirst !== false) {
        const pinDiff = (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
      }
      switch (viewPrefs.sortBy) {
        case "title":
          return a.title.localeCompare(b.title) * dir;
        case "step":
          return a.step.localeCompare(b.step) * dir;
        case "created":
          return a.createdAt.localeCompare(b.createdAt) * dir;
        case "updated":
        default:
          return (a.updatedAt || a.createdAt).localeCompare(
            b.updatedAt || b.createdAt
          ) * dir;
      }
    });
  }, [
    studyNotes,
    filterKind,
    archiveFilter,
    selectedFolderId,
    folderMatchByFolderId,
    selectedTagFilter,
    search,
    viewPrefs.pinnedFirst,
    viewPrefs.sortBy,
    viewPrefs.sortDir,
  ]);

  const groupedStandalone = useMemo(() => {
    const gKey = viewPrefs.groupBy || "none";
    if (gKey === "none") {
      return [{ key: "all", label: "", items: filteredStandalone }];
    }
    const map = new Map<string, { key: string; label: string; items: StudyNote[] }>();
    const pushItem = (key: string, label: string, n: StudyNote) => {
      const ex = map.get(key);
      if (ex) ex.items.push(n);
      else map.set(key, { key, label, items: [n] });
    };

    for (const n of filteredStandalone) {
      if (gKey === "folder") {
        const fNames = folderNamesForNoteId.get(n.id) ?? [];
        if (fNames.length === 0) {
          pushItem("none", strings.collectionViews.noGroupLabel, n);
        } else {
          for (const fn of fNames) pushItem(`f-${fn}`, fn, n);
        }
      } else if (gKey === "step") {
        pushItem(n.step, n.step, n);
      } else if (gKey === "tag") {
        const tags = parseTagsList(n.tagsText);
        if (tags.length === 0) {
          pushItem("untagged", strings.collectionViews.noGroupLabel, n);
        } else {
          for (const t of tags) pushItem(`t-${t.toLowerCase()}`, `#${t}`, n);
        }
      } else if (gKey === "question") {
        const label = n.questionId
          ? n.questionTitle || `Question #${n.questionId}`
          : strings.collectionViews.noGroupLabel;
        pushItem(`q-${n.questionId ?? "none"}`, label, n);
      } else {
        pushItem("all", "", n);
      }
    }

    return Array.from(map.values());
  }, [
    filteredStandalone,
    viewPrefs.groupBy,
    folderNamesForNoteId,
    strings.collectionViews.noGroupLabel,
  ]);

  const filteredQuestionNotes = useMemo(() => {
    const folderMatch =
      selectedFolderId !== "ALL"
        ? folderMatchByFolderId.get(selectedFolderId)
        : undefined;
    return questionsWithNotes.filter((q) => {
      if (filterKind === "standalone") return false;
      if (folderMatch && !folderMatch.questionIds.has(q.id)) return false;
      if (selectedTagFilter !== "ALL") {
        const tags = q.tags.map((t) => t.name.trim().toLowerCase());
        if (!tags.includes(selectedTagFilter.toLowerCase())) return false;
      }
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return `${q.title} ${q.clinicalSummary} ${q.notes} ${q.tags
        .map((t) => t.name)
        .join(" ")}`
        .toLowerCase()
        .includes(s);
    });
  }, [
    questionsWithNotes,
    filterKind,
    selectedFolderId,
    folderMatchByFolderId,
    selectedTagFilter,
    search,
  ]);

  const handlePrefsChange = (next: CollectionViewPrefs) => {
    setViewPrefs(next);
    void saveCollectionViewPrefs("note", next);
  };

  const handleSaveCurrentView = async (name: string) => {
    const updatedViews = await saveSavedView({
      entityType: "note",
      name,
      viewMode: viewPrefs.viewMode,
      groupBy: viewPrefs.groupBy,
      sortBy: viewPrefs.sortBy,
      sortDir: viewPrefs.sortDir,
      visibleColumns: viewPrefs.visibleColumns,
      filtersJson: JSON.stringify({
        filterKind,
        selectedTagFilter,
        selectedFolderId,
      }),
    });
    setSavedViews(updatedViews);
  };

  const handleApplySavedView = (sv: SavedView) => {
    handlePrefsChange({
      viewMode: sv.viewMode,
      groupBy: sv.groupBy,
      sortBy: sv.sortBy,
      sortDir: sv.sortDir,
      visibleColumns: sv.visibleColumns,
      pinnedFirst: viewPrefs.pinnedFirst,
    });
    try {
      const f = JSON.parse(sv.filtersJson || "{}") as Record<string, unknown>;
      if (f.filterKind === "all" || f.filterKind === "standalone" || f.filterKind === "question") {
        setFilterKind(f.filterKind);
      }
      if (typeof f.selectedTagFilter === "string") {
        setSelectedTagFilter(f.selectedTagFilter);
      }
      if (f.selectedFolderId === "ALL" || typeof f.selectedFolderId === "number") {
        setSelectedFolderId(f.selectedFolderId);
      }
    } catch {
      // Ignore malformed filter JSON
    }
  };

  const handleDeleteSavedView = async (id: number) => {
    await deleteSavedView(id);
    setSavedViews((prev) => prev.filter((v) => v.id !== id));
  };

  const openNewEditor = () => {
    const initialStep: USMLEStep | "General" = "Step 1";
    const autoRef = generateNoteReferenceCode({
      pattern: refPattern,
      step: initialStep,
      timezone: activeTz,
    });
    setEditingNoteId(undefined);
    setNoteTitle("");
    setNoteRefCode(autoRef);
    setNoteStep(initialStep);
    setNoteTags("");
    setNoteTagDraft("");
    setNoteQuestionId(null);
    setNoteContent("");
    setNoteCreatedLocation("");
    setNoteAttachmentLayout(defaultAttachmentLayout || "below");
    setNoteIsArchived(false);
    setNoteAssignedFolderIds(
      selectedFolderId !== "ALL" ? [selectedFolderId] : []
    );
    setNoteImages([]);
    setNoteOtherAttachments([]);
    setNoteCoverIndex(0);
    setNoteAudioClips([]);
    setStagingImage({ imageWebp: null, imageUrl: "", imageCitation: "" });
    setShowImageAdder(false);
    setAttFormKind(null);
    setAttComments("");
    setAttachmentNotice(null);
    setUndoStack([]);
    setRedoStack([]);
    setActiveFormats(DEFAULT_ACTIVE_FORMATS);
    setEditorOpen(true);
    resetBaseline("", null);
  };

  const openEditStandalone = (n: StudyNote) => {
    const imgs = getNoteAllImages(n);
    const nonImg = getNoteNonImageAttachments(n);
    setEditingNoteId(n.id);
    setNoteTitle(n.title);
    setNoteRefCode(
      n.referenceCode ||
        generateNoteReferenceCode({
          pattern: refPattern,
          tagsText: n.tagsText,
          step: n.step,
          title: n.title,
          timezone: activeTz,
        })
    );
    setNoteStep(n.step);
    setNoteTags(n.tagsText);
    setNoteTagDraft("");
    setNoteQuestionId(n.questionId);
    setNoteContent(n.content);
    setNoteCreatedLocation(n.createdLocation || "");
    setNoteAssignedFolderIds(
      noteFolders
        .filter((f) => f.includedNoteIds.includes(n.id))
        .map((f) => f.id)
    );
    setNoteAttachmentLayout(
      n.attachmentLayout || defaultAttachmentLayout || "below"
    );
    setNoteIsArchived(Boolean(n.isArchived));
    setNoteImages(imgs);
    setNoteOtherAttachments(nonImg);
    setNoteCoverIndex(
      imgs.length > 0
        ? Math.max(0, Math.min(imgs.length - 1, n.coverImageIndex ?? 0))
        : 0
    );
    setNoteAudioClips(n.audioClips ?? []);
    setStagingImage({ imageWebp: null, imageUrl: "", imageCitation: "" });
    setShowImageAdder(false);
    setAttFormKind(null);
    setAttComments("");
    setAttachmentNotice(null);
    setUndoStack([]);
    setRedoStack([]);
    setActiveFormats(DEFAULT_ACTIVE_FORMATS);
    setEditorOpen(true);
    resetBaseline(undefined, null);
  };

  const restoreDraftIntoEditor = () => {
    if (!recoverableDraft) return;
    setEditingNoteId(recoverableDraft.editingId ?? undefined);
    setNoteTitle(recoverableDraft.title || "");
    setNoteRefCode(recoverableDraft.referenceCode || "");
    setNoteStep(recoverableDraft.step || "Step 1");
    setNoteTags(recoverableDraft.tagsText || "");
    setNoteQuestionId(recoverableDraft.questionId ?? null);
    setNoteContent(recoverableDraft.content || "");
    setNoteCreatedLocation(recoverableDraft.createdLocation || "");
    setNoteAttachmentLayout(
      recoverableDraft.attachmentLayout || defaultAttachmentLayout || "below"
    );
    setNoteIsArchived(false);
    setNoteImages(recoverableDraft.images || []);
    setNoteOtherAttachments(
      (recoverableDraft.attachments || []).filter((a) => a.kind !== "image")
    );
    setNoteCoverIndex(recoverableDraft.coverImageIndex ?? 0);
    setNoteAudioClips(recoverableDraft.audioClips || []);
    setUndoStack([]);
    setRedoStack([]);
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setSaving(true);
    try {
      const imgs = [...noteImages];
      if (stagingImage.imageWebp || stagingImage.imageUrl.trim()) {
        imgs.push({
          imageWebp: stagingImage.imageWebp,
          imageUrl: stagingImage.imageUrl.trim(),
          imageCitation: stagingImage.imageCitation.trim(),
          sourceCitation: stagingImage.imageCitation.trim(),
        });
      }
      const safeCoverIdx =
        imgs.length > 0 ? Math.max(0, Math.min(imgs.length - 1, noteCoverIndex)) : 0;
      const cover = imgs[safeCoverIdx];
      const finalRef =
        noteRefCode.trim() ||
        generateNoteReferenceCode({
          pattern: refPattern,
          tagsText: noteTags,
          step: noteStep,
          title: noteTitle,
          timezone: activeTz,
        });

      const cleanedTagsText = formatTagsList(
        parseTagsList(noteTags).filter(
          (t) => !isNoteReferenceCodeToken(t, finalRef)
        )
      );

      const combinedAttachments: NoteAttachment[] = [
        ...imgs.map((im, idx) => ({
          kind: "image" as const,
          title: (im.title || "").trim(),
          description: (im.description || "").trim(),
          comments: (im.comments || "").trim(),
          sourceCitation: (im.sourceCitation || im.imageCitation || "").trim(),
          mediaWebp: im.imageWebp ?? null,
          mediaUrl: (im.imageUrl || "").trim(),
          externalProvider: "" as const,
          timestampLabel: "",
          mimeType: im.imageWebp ? "image/webp" : "",
          isCover: idx === safeCoverIdx,
          sortOrder: idx,
        })),
        ...noteOtherAttachments.map((att, idx) => ({
          ...att,
          comments: (att.comments || "").trim(),
          isCover: false,
          sortOrder: imgs.length + idx,
        })),
      ];

      const updatedNotes = await onSaveStudyNote({
        id: editingNoteId,
        questionId: noteQuestionId,
        referenceCode: finalRef,
        title: noteTitle,
        content: noteContent,
        step: noteStep,
        tagsText: cleanedTagsText,
        imageWebp: cover?.imageWebp ?? null,
        imageUrl: cover?.imageUrl ?? "",
        imageCitation: cover?.sourceCitation || cover?.imageCitation || "",
        images: imgs,
        attachments: combinedAttachments,
        coverImageIndex: safeCoverIdx,
        audioClips: noteAudioClips,
        createdLocation: noteCreatedLocation.trim(),
        attachmentLayout: noteAttachmentLayout,
        isArchived: noteIsArchived,
      });

      // Persist explicit folder assignments for both new & edited notes
      let savedNoteId = editingNoteId;
      if (!savedNoteId && Array.isArray(updatedNotes)) {
        const matched =
          updatedNotes.find((x) => x.referenceCode === finalRef) ||
          updatedNotes.find((x) => x.title.trim() === noteTitle.trim());
        savedNoteId = matched?.id;
      }
      if (savedNoteId && noteFolders.length > 0) {
        let changedFolderPins = false;
        for (const f of noteFolders) {
          const shouldInclude = noteAssignedFolderIds.includes(f.id);
          const wasIncluded = f.includedNoteIds.includes(savedNoteId);
          if (shouldInclude && !wasIncluded) {
            await toggleFolderItemPin(f.id, "note", savedNoteId, "include");
            changedFolderPins = true;
          } else if (!shouldInclude && wasIncluded) {
            await toggleFolderItemPin(f.id, "note", savedNoteId, "clear");
            changedFolderPins = true;
          }
        }
        if (changedFolderPins) {
          await onDataChanged?.();
        }
      }

      clearNoteDraft();
      setRecoverableDraft(null);
      await clearCurrentDraft();
      setStagingImage({ imageWebp: null, imageUrl: "", imageCitation: "" });
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // Single-note & Batch exports
  const handleDownloadSingleMd = (n: StudyNote) => {
    const { blob, filename } = exportSingleNoteMarkdown(n);
    triggerBlobDownload(blob, filename);
  };

  const handleDownloadNotesZip = async (targetNotes: StudyNote[]) => {
    if (targetNotes.length === 0) return;
    setExportingZip(true);
    try {
      const blob = await exportBatchNotesMarkdownZip(targetNotes);
      const dateStamp = formatDateTimeInTimezone(new Date(), activeTz, {
        dateOnly: true,
      });
      triggerBlobDownload(blob, `usmle_study_notes_bundle_${dateStamp}.zip`);
    } finally {
      setExportingZip(false);
    }
  };

  const handleExportMarkdown = () => {
    const dateStamp = formatDateTimeInTimezone(new Date(), activeTz, {
      dateOnly: true,
    });
    const sections: string[] = [
      `# USLME-Colab-Q-bank — Study Notes Export`,
      `Exported: ${formatDateTimeInTimezone(new Date(), activeTz)}\n`,
    ];

    for (const n of studyNotes) {
      const imgs = getNoteAllImages(n);
      const imgsMd = imgs
        .map((im, i) => {
          const line = im.imageUrl
            ? `\n\n![${im.title || `${n.title} (${i + 1})`}](${im.imageUrl})`
            : `\n\n_[Embedded local WebP clinical image #${i + 1} stored in SQLite]_`;
          const metaParts: string[] = [];
          if (im.title?.trim()) metaParts.push(`**${im.title.trim()}**`);
          if (im.description?.trim()) metaParts.push(im.description.trim());
          if (im.comments?.trim()) metaParts.push(`Comments: ${im.comments.trim()}`);
          if ((im.sourceCitation || im.imageCitation)?.trim()) {
            metaParts.push(`_Source: ${(im.sourceCitation || im.imageCitation)?.trim()}_`);
          }
          return `${line}${metaParts.length ? `\n${metaParts.join("\n")}` : ""}`;
        })
        .join("");

      sections.push(
        `## ${n.title}${n.referenceCode ? ` (${n.referenceCode})` : ""}\n- Type: ${
          strings.notesView.standalone
        } (${n.step})\n- Created: ${formatDateTimeInTimezone(n.createdAt, activeTz)}${
          n.createdLocation ? `\n- Location: ${n.createdLocation}` : ""
        }${n.tagsText ? `\n- Tags: ${n.tagsText}` : ""}${
          n.questionTitle ? `\n- Linked Question: ${n.questionTitle}` : ""
        }\n\n${n.content}${imgsMd}\n\n---`
      );
    }

    for (const q of questionsWithNotes) {
      const tags = q.tags.map((t) => t.name).join(", ");
      const citMd = q.imageCitation ? `\n_Image Source: ${q.imageCitation}_` : "";
      sections.push(
        `## ${q.title}${q.clinicalSummary ? ` — ${q.clinicalSummary}` : ""}\n- Type: ${
          strings.notesView.fromQuestion
        } (${q.step})${tags ? `\n- Tags: ${tags}` : ""}${
          q.errorReason ? `\n- Error Journal: ${q.errorReason}` : ""
        }\n\n${q.notes}${citMd}\n\n---`
      );
    }

    triggerBlobDownload(
      new Blob([sections.join("\n\n")], { type: "text/markdown;charset=utf-8" }),
      `usmle_study_notes_${dateStamp}.md`
    );
  };

  const handleExportJson = () => {
    const dateStamp = formatDateTimeInTimezone(new Date(), activeTz, {
      dateOnly: true,
    });
    const combined: NonNullable<ColabShareBundle["studyNotes"]> = [
      ...studyNotes.map((n) => ({
        questionTitle: n.questionTitle ?? null,
        referenceCode: n.referenceCode,
        title: n.title,
        content: n.content,
        step: n.step,
        tagsText: n.tagsText,
        imageWebp: n.imageWebp,
        imageUrl: n.imageUrl,
        imageCitation: n.imageCitation,
        images: n.images,
        attachments: n.attachments,
        coverImageIndex: n.coverImageIndex,
      })),
      ...questionsWithNotes.map((q) => ({
        questionTitle: q.title,
        title: q.clinicalSummary || q.title,
        content: q.notes,
        step: q.step,
        tagsText: q.tags.map((t) => t.name).join(", "),
        imageWebp: q.clinicalImageWebp,
        imageUrl: q.imageUrl,
        imageCitation: q.imageCitation,
      })),
    ];

    const bundle: ColabShareBundle = {
      schemaVersion: 1,
      app: "USLME-Colab-Q-bank",
      exportedAt: new Date().toISOString(),
      studyNotes: combined,
      noteTemplates: noteTemplates.map((t) => ({
        name: t.name,
        category: t.category,
        content: t.content,
        defaultTags: t.defaultTags,
      })),
    };

    triggerBlobDownload(
      new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }),
      `usmle_study_notes_${dateStamp}.json`
    );
  };

  // .md File selection & batch import
  const handleSelectMdFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const loaded: Array<{ name: string; text: string }> = [];
    for (const f of Array.from(fileList)) {
      if (!/\.(md|markdown|txt)$/i.test(f.name)) continue;
      loaded.push({ name: f.name, text: await f.text() });
    }
    const parsed = parseMarkdownFilesToNotes(loaded, studyNotes, refPattern, activeTz);
    setMdParsedNotes(parsed);
    setMdImportOpen(true);
  };

  const handleConfirmMdImport = async () => {
    if (mdParsedNotes.length === 0) return;
    setMdImporting(true);
    try {
      const importedIds: number[] = [];
      const extraTagsList = parseTagsList(mdImportExtraTags);
      for (const item of mdParsedNotes) {
        const mergedTags = formatTagsList([
          ...parseTagsList(item.tagsText),
          ...extraTagsList,
        ]);
        const targetId =
          item.collisionMode === "update" && item.matchedNoteId
            ? item.matchedNoteId
            : undefined;
        const resultNotes = await onSaveStudyNote({
          id: targetId,
          referenceCode: item.referenceCode,
          title: item.title,
          content: item.content,
          step: item.step,
          tagsText: mergedTags,
          attachments: item.attachments,
        });
        if (targetId) {
          importedIds.push(targetId);
        } else if (Array.isArray(resultNotes)) {
          const created = resultNotes.find(
            (n) =>
              n.referenceCode === item.referenceCode ||
              n.title.trim().toLowerCase() === item.title.trim().toLowerCase()
          );
          if (created) importedIds.push(created.id);
        }
      }
      if (mdImportFolderId !== "" && importedIds.length > 0) {
        await assignNotesToFolder(Number(mdImportFolderId), importedIds);
      }
      await onDataChanged?.();
      setMdParsedNotes([]);
      setMdImportExtraTags("");
      setMdImportOpen(false);
    } finally {
      setMdImporting(false);
    }
  };

  const handleApplyTemplate = (tpl: {
    content: string;
    defaultTags?: string;
  }) => {
    const nextContent = noteContent.trim()
      ? `${noteContent.trimEnd()}\n\n${tpl.content}`
      : tpl.content;
    updateNoteContentWithHistory(nextContent);
    if (!noteTags.trim() && tpl.defaultTags) {
      setNoteTags(tpl.defaultTags);
    }
    setTemplateMenuOpen(false);
  };

  const handleSaveTemplateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveNoteTemplate || !tplName.trim() || !tplContent.trim()) return;
    setTplSaving(true);
    try {
      await onSaveNoteTemplate({
        id: tplEditingId,
        name: tplName,
        category: tplCategory,
        content: tplContent,
        defaultTags: tplDefaultTags,
      });
      setTplEditingId(undefined);
      setTplName("");
      setTplCategory("Clinical");
      setTplDefaultTags("");
      setTplContent("");
    } finally {
      setTplSaving(false);
    }
  };

  const handleTogglePin = async (noteId: number) => {
    await toggleEntityPinned("note", noteId);
    await onDataChanged?.();
  };

  const handleToggleArchive = async (n: StudyNote) => {
    const nextArchived = !n.isArchived;
    if (onToggleArchiveNote) {
      await onToggleArchiveNote(n.id, nextArchived);
    } else {
      await bulkSetNotesArchived([n.id], nextArchived);
      await onDataChanged?.();
    }
  };

  const handleBulkArchive = async (archived: boolean) => {
    if (selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkArchiveNotes) {
        await onBulkArchiveNotes(selectedArray, archived);
      } else {
        await bulkSetNotesArchived(selectedArray, archived);
        await onDataChanged?.();
      }
      setSelectedNoteIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelectNoteId = (id: number) => {
    setSelectedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(() => Array.from(selectedNoteIds), [selectedNoteIds]);

  const handleBulkAssignTag = async () => {
    const tId = Number(bulkTagId);
    if (!tId || selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkAssignTagToEntities("note", selectedArray, tId);
      setBulkTagId("");
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkAssignFolder = async () => {
    const fId = Number(bulkFolderId);
    if (!fId || selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await assignNotesToFolder(fId, selectedArray);
      setBulkFolderId("");
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedArray.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkDeleteEntities("note", selectedArray);
      setSelectedNoteIds(new Set());
      setConfirmBulkDelete(false);
      await onDataChanged?.();
    } finally {
      setBulkBusy(false);
    }
  };

  const visibleCols = useMemo(
    () => new Set(viewPrefs.visibleColumns),
    [viewPrefs.visibleColumns]
  );

  // Cross-link search candidates inside editor
  const linkCandidates = useMemo(() => {
    if (!linkPickerOpen) return [];
    const s = linkSearch.trim().toLowerCase();
    const out: Array<{
      type: ContentEntityType;
      id: number;
      label: string;
      token: string;
      sub: string;
    }> = [];

    for (const q of questions) {
      if (s && !`${q.title} ${q.clinicalSummary}`.toLowerCase().includes(s)) continue;
      out.push({
        type: "question",
        id: q.id,
        label: q.title,
        token: `[[Q:${q.id}]]`,
        sub: q.clinicalSummary || q.step,
      });
      if (out.length >= 18) break;
    }
    for (const n of studyNotes) {
      if (n.id === editingNoteId) continue;
      if (s && !`${n.title} ${n.referenceCode}`.toLowerCase().includes(s)) continue;
      out.push({
        type: "note",
        id: n.id,
        label: n.title,
        token: `[[Nota:${n.referenceCode || n.id}]]`,
        sub: n.referenceCode || n.step,
      });
      if (out.length >= 24) break;
    }
    for (const c of flashcards) {
      if (s && !`${c.front} ${c.back}`.toLowerCase().includes(s)) continue;
      out.push({
        type: "flashcard",
        id: c.id,
        label: c.front.slice(0, 60),
        token: `[[Card:${c.id}]]`,
        sub: c.deckName || "Flashcard",
      });
      if (out.length >= 30) break;
    }
    return out;
  }, [linkPickerOpen, linkSearch, questions, studyNotes, flashcards, editingNoteId]);

  const activeNoteLinks = useMemo(() => {
    if (!editingNoteId) return [];
    return linksByNoteId.get(editingNoteId) ?? [];
  }, [editingNoteId, linksByNoteId]);

  const renderNoteCardActions = (n: StudyNote, showFormatted: boolean, cardKey: string, compact = false) => {
    const pad = compact ? "p-1" : "p-1.5";
    return (
      <div className="flex flex-wrap items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => void handleTogglePin(n.id)}
          title={n.isPinned ? strings.collectionViews.unpinBtn : strings.collectionViews.pinBtn}
          className={`rounded-lg ${pad} cursor-pointer ${
            n.isPinned
              ? "text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400"
              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          }`}
        >
          <Pin className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            setRawCardOverrides((prev) => ({
              ...prev,
              [cardKey]: showFormatted,
            }))
          }
          title={
            showFormatted
              ? strings.notesView.rawView
              : strings.notesView.formattedView
          }
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800`}
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            void handleToggleTts(`tts-${cardKey}`, `${n.title}. ${n.content}`)
          }
          title={
            speakingKey === `tts-${cardKey}`
              ? strings.simulator.stopAudio
              : strings.simulator.listen
          }
          className={`rounded-lg ${pad} cursor-pointer ${
            speakingKey === `tts-${cardKey}`
              ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
              : "text-slate-400 hover:bg-slate-100 hover:text-sky-700 dark:hover:bg-slate-800"
          }`}
        >
          <Volume2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPdfPreviewNote(n)}
          title={strings.notesView.pdfPreviewBtn}
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800`}
        >
          <FileDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleDownloadSingleMd(n)}
          title={strings.notes.mdExportMdBtn}
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800`}
        >
          <FileText className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            void handleCopyText(
              cardKey,
              `${n.title}${n.referenceCode ? ` (${n.referenceCode})` : ""}\n\n${n.content}`
            )
          }
          aria-label={strings.media.copyTextBtn}
          title={strings.media.copyTextBtn}
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800`}
        >
          {copiedKey === cardKey ? (
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            setSharePayload({
              kind: "note",
              title: n.title,
              step: n.step,
              noteText: n.content,
            })
          }
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800`}
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void handleToggleArchive(n)}
          title={n.isArchived ? strings.notesView.unarchiveBtn : strings.notesView.archiveBtn}
          className={`rounded-lg ${pad} cursor-pointer ${
            n.isArchived
              ? "text-amber-600 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-400"
              : "text-slate-400 hover:bg-slate-100 hover:text-amber-700 dark:hover:bg-slate-800"
          }`}
        >
          {n.isArchived ? (
            <ArchiveRestore className="h-3.5 w-3.5" />
          ) : (
            <Archive className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => openEditStandalone(n)}
          className={`rounded-lg ${pad} text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer dark:hover:bg-slate-800`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setConfirmDeleteNote(n)}
          className={`rounded-lg ${pad} text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const renderImageMetaCaption = (im: NoteImageAttachment) => {
    const title = (im.title || "").trim();
    const desc = (im.description || "").trim();
    const comments = (im.comments || "").trim();
    if (!title && !desc && !comments) return null;
    return (
      <div className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
        {title && (
          <div className="font-semibold text-slate-800 dark:text-slate-200 break-words">
            {title}
          </div>
        )}
        {desc && <p className="break-words">{desc}</p>}
        {comments && (
          <p className="border-l-2 border-sky-400/70 pl-2 text-slate-700 whitespace-pre-wrap break-words dark:text-slate-300">
            {comments}
          </p>
        )}
      </div>
    );
  };

  const renderStandaloneSection = (notes: StudyNote[]) => {
    if (viewPrefs.viewMode === "table_responsive" || viewPrefs.viewMode === "table_compact") {
      const isCompact = viewPrefs.viewMode === "table_compact";
      return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Mobile stacked fallback for BOTH responsive and compact tables on <768px to prevent 375px horizontal overflow */}
          <div className="divide-y divide-slate-200 md:hidden dark:divide-slate-800">
            {notes.map((n) => {
              const cardKey = `standalone-${n.id}`;
              const isHighlighted = highlightedNoteId === n.id;
              return (
                <div
                  key={cardKey}
                  data-note-id={n.id}
                  className={`${isCompact ? "p-2.5 space-y-1.5" : "p-3.5 space-y-2"} transition-shadow ${
                    isHighlighted
                      ? "ring-2 ring-inset ring-sky-500 bg-sky-50/40 dark:bg-sky-950/30"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {selectionMode && (
                        <input
                          type="checkbox"
                          checked={selectedNoteIds.has(n.id)}
                          onChange={() => toggleSelectNoteId(n.id)}
                          className="mt-1 h-4 w-4 accent-sky-600 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => openEditStandalone(n)}
                          className="font-display text-sm font-bold text-slate-900 hover:text-sky-700 text-left break-words cursor-pointer dark:text-slate-100 dark:hover:text-sky-400"
                        >
                          {n.title}
                        </button>
                        {!isCompact && (
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2 break-words dark:text-slate-400">
                            {n.content}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <div className="flex flex-wrap items-center gap-x-1.5 min-w-0">
                      <span>{n.step}</span>
                      {n.referenceCode && (
                        <>
                          <span>·</span>
                          <span className="font-mono">{n.referenceCode}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateTimeInTimezone(n.createdAt, activeTz, { dateOnly: true })}
                      </span>
                      {n.isArchived && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            {strings.notesView.archivedBadge}
                          </span>
                        </>
                      )}
                    </div>
                    {renderNoteCardActions(n, true, cardKey, true)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  {selectionMode && <th className="w-8 px-3 py-2" />}
                  {visibleCols.has("title") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5"}>Title</th>
                  )}
                  {visibleCols.has("reference") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Ref</th>
                  )}
                  {visibleCols.has("step") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Step</th>
                  )}
                  {visibleCols.has("tags") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Tags</th>
                  )}
                  {visibleCols.has("attachments") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Media</th>
                  )}
                  {visibleCols.has("updated") && (
                    <th className={isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"}>Updated</th>
                  )}
                  <th className={`${isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5"} text-right`}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {notes.map((n) => {
                  const cardKey = `standalone-${n.id}`;
                  const rowPad = isCompact ? "px-2.5 py-1.5" : "px-4 py-2.5";
                  const imgs = getNoteAllImages(n);
                  const otherAtts = getNoteNonImageAttachments(n);
                  const isHighlighted = highlightedNoteId === n.id;
                  return (
                    <tr
                      key={cardKey}
                      data-note-id={n.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                        isHighlighted
                          ? "bg-sky-50/70 ring-2 ring-inset ring-sky-500 dark:bg-sky-950/40"
                          : ""
                      }`}
                    >
                      {selectionMode && (
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedNoteIds.has(n.id)}
                            onChange={() => toggleSelectNoteId(n.id)}
                            className="h-3.5 w-3.5 accent-sky-600"
                          />
                        </td>
                      )}
                      {visibleCols.has("title") && (
                        <td className={`${rowPad} max-w-[280px]`}>
                          <button
                            type="button"
                            onClick={() => openEditStandalone(n)}
                            className="truncate font-semibold text-slate-900 hover:text-sky-700 cursor-pointer text-left dark:text-slate-100 dark:hover:text-sky-400"
                          >
                            {n.title}
                          </button>
                          {n.isArchived && (
                            <span className="ml-1.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                              · {strings.notesView.archivedBadge}
                            </span>
                          )}
                        </td>
                      )}
                      {visibleCols.has("reference") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} font-mono text-[11px] text-slate-600 dark:text-slate-400`}>
                          {n.referenceCode || "—"}
                        </td>
                      )}
                      {visibleCols.has("step") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap text-slate-600 dark:text-slate-400`}>
                          {n.step}
                        </td>
                      )}
                      {visibleCols.has("tags") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} max-w-[180px] truncate text-slate-500`}>
                          {n.tagsText || "—"}
                        </td>
                      )}
                      {visibleCols.has("attachments") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap font-mono tabular-nums text-slate-500`}>
                          {imgs.length + otherAtts.length > 0
                            ? `${imgs.length}img · ${otherAtts.length}link`
                            : "—"}
                        </td>
                      )}
                      {visibleCols.has("updated") && (
                        <td className={`${isCompact ? "px-2.5 py-1.5" : "px-3 py-2.5"} whitespace-nowrap font-mono tabular-nums text-slate-500`}>
                          {formatDateTimeInTimezone(
                            n.updatedAt || n.createdAt,
                            activeTz,
                            { dateOnly: true }
                          )}
                        </td>
                      )}
                      <td className={`${rowPad} text-right`}>
                        <div className="inline-flex justify-end">
                          {renderNoteCardActions(n, true, cardKey, isCompact)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    const containerClass =
      viewPrefs.viewMode === "list"
        ? "space-y-3"
        : viewPrefs.viewMode === "grid"
        ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        : "grid gap-4 md:grid-cols-2";

    return (
      <div className={containerClass}>
        {notes.map((n) => {
          const cardKey = `standalone-${n.id}`;
          const showFormatted =
            rawCardOverrides[cardKey] !== undefined
              ? !rawCardOverrides[cardKey]
              : globalFormatted;
          const imgs = getNoteAllImages(n);
          const otherAtts = getNoteNonImageAttachments(n);
          const coverIdx =
            imgs.length > 0
              ? Math.max(0, Math.min(imgs.length - 1, n.coverImageIndex ?? 0))
              : 0;
          const coverImg = imgs[coverIdx];
          const extraImgs = imgs.filter((_, idx) => idx !== coverIdx);
          const noteLinks = linksByNoteId.get(n.id) ?? [];
          const effectiveLayout: NoteAttachmentLayout =
            n.attachmentLayout || defaultAttachmentLayout || "below";
          const hasAnyAttachments = imgs.length > 0 || otherAtts.length > 0;
          const isSideLayout =
            hasAnyAttachments &&
            (effectiveLayout === "list_right" || effectiveLayout === "list_left");
          const isHighlighted = highlightedNoteId === n.id;
          const originMeta = { noteId: n.id, noteTitle: n.title, editorOpen: false };

          const contentNode = showFormatted ? (
            <MarkdownRenderer
              content={n.content}
              compact
              onOpenReference={(t, r) => onOpenReference?.(t, r, originMeta)}
            />
          ) : (
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {n.content}
            </pre>
          );

          const imagesNode =
            imgs.length > 0 ? (
              effectiveLayout === "grid" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {imgs.map((im, i) => (
                    <div key={`${n.id}-grid-${i}`} className="min-w-0">
                      <ResilientClinicalImage
                        imageWebp={im.imageWebp}
                        imageUrl={im.imageUrl}
                        imageCitation={im.sourceCitation || im.imageCitation}
                        alt={im.title || `${n.title} (${i + 1})`}
                        maxHeightClass="max-h-40"
                        strings={strings.media}
                      />
                      {renderImageMetaCaption(im)}
                    </div>
                  ))}
                </div>
              ) : isSideLayout ? (
                <div className="space-y-2.5">
                  {imgs.map((im, i) => (
                    <div key={`${n.id}-side-${i}`} className="min-w-0">
                      <ResilientClinicalImage
                        imageWebp={im.imageWebp}
                        imageUrl={im.imageUrl}
                        imageCitation={im.sourceCitation || im.imageCitation}
                        alt={im.title || `${n.title} (${i + 1})`}
                        maxHeightClass="max-h-40"
                        strings={strings.media}
                      />
                      {renderImageMetaCaption(im)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {coverImg && (
                    <div className="min-w-0">
                      <ResilientClinicalImage
                        imageWebp={coverImg.imageWebp}
                        imageUrl={coverImg.imageUrl}
                        imageCitation={coverImg.sourceCitation || coverImg.imageCitation}
                        alt={coverImg.title || n.title}
                        maxHeightClass="max-h-48"
                        strings={strings.media}
                      />
                      {renderImageMetaCaption(coverImg)}
                    </div>
                  )}
                  {extraImgs.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {extraImgs.map((ex, i) => (
                        <div key={`${n.id}-ex-${i}`} className="min-w-0">
                          <ResilientClinicalImage
                            imageWebp={ex.imageWebp}
                            imageUrl={ex.imageUrl}
                            imageCitation={ex.sourceCitation || ex.imageCitation}
                            alt={ex.title || `${n.title} (${i + 2})`}
                            maxHeightClass="max-h-24"
                            strings={strings.media}
                          />
                          {renderImageMetaCaption(ex)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            ) : null;

          const otherAttachmentsNode =
            otherAtts.length > 0 ? (
              <div className="space-y-2 pt-1">
                {otherAtts.map((att, idx) => {
                  const safeUrl = sanitizeExternalHttpUrl(att.mediaUrl);
                  if (!safeUrl) return null;
                  const vidKey = `${n.id}-att-${idx}`;
                  const vidInfo =
                    att.kind === "video" ? parseVideoEmbedInfo(safeUrl) : null;
                  const isEmbedOpen = Boolean(embeddedVideoKeys[vidKey]);
                  const displayLabel =
                    att.title.trim() ||
                    (att.kind === "video" ? "Video Resource" : "Document");
                  const ts = att.timestampLabel.trim() || vidInfo?.timestampLabel || "";

                  return (
                    <div
                      key={vidKey}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          {att.kind === "video" && vidInfo?.thumbnailUrl ? (
                            <img
                              src={vidInfo.thumbnailUrl}
                              alt={displayLabel}
                              className="h-10 w-16 shrink-0 rounded object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : att.kind === "video" ? (
                            <Film className="mt-0.5 h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
                          ) : (
                            <Paperclip className="mt-0.5 h-4 w-4 text-slate-600 shrink-0 dark:text-slate-400" />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="font-semibold text-slate-900 break-words dark:text-slate-100">
                              {displayLabel}
                              {ts ? (
                                <span className="ml-1.5 font-mono text-[11px] font-normal text-slate-500">
                                  · {ts}
                                </span>
                              ) : null}
                            </div>
                            {att.description.trim() && (
                              <p className="text-[11px] text-slate-600 break-words dark:text-slate-400">
                                {att.description}
                              </p>
                            )}
                            {att.comments?.trim() && (
                              <p className="border-l-2 border-sky-400/70 pl-2 text-[11px] text-slate-700 whitespace-pre-wrap break-words dark:text-slate-300">
                                {att.comments}
                              </p>
                            )}
                            {att.sourceCitation.trim() && (
                              <p className="text-[10px] text-slate-500 break-words dark:text-slate-500">
                                {att.sourceCitation}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {att.kind === "video" && vidInfo?.embedUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setEmbeddedVideoKeys((prev) => ({
                                  ...prev,
                                  [vidKey]: !prev[vidKey],
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                            >
                              <Play className="h-3 w-3" />
                              <span>{strings.notes.watchEmbedBtn}</span>
                            </button>
                          )}
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{strings.notes.openExternalBtn}</span>
                          </a>
                        </div>
                      </div>

                      {isEmbedOpen && vidInfo?.embedUrl && (
                        <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                          <iframe
                            src={vidInfo.embedUrl}
                            title={displayLabel}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null;

          return (
            <div
              key={cardKey}
              data-note-id={n.id}
              className={`flex flex-col justify-between min-w-0 max-w-full overflow-hidden rounded-xl border bg-white p-4 sm:p-5 dark:bg-slate-900 space-y-3 transition-shadow ${
                isHighlighted
                  ? "border-sky-500 ring-2 ring-sky-500"
                  : n.isArchived
                  ? "border-amber-200/80 dark:border-amber-900/50"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="space-y-2.5 min-w-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {selectionMode && (
                      <input
                        type="checkbox"
                        checked={selectedNoteIds.has(n.id)}
                        onChange={() => toggleSelectNoteId(n.id)}
                        className="mt-1 h-4 w-4 accent-sky-600 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-slate-900 break-words dark:text-slate-100">
                        {n.title}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-sky-700 dark:text-sky-400">
                          {strings.notesView.standalone}
                        </span>
                        <span>·</span>
                        <span>{n.step}</span>
                        {n.referenceCode && (
                          <>
                            <span>·</span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(`ref-${n.id}`, n.referenceCode || "")
                              }
                              title="Copy reference code"
                              className="font-mono text-slate-600 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                            >
                              {copiedKey === `ref-${n.id}` ? "Copied" : n.referenceCode}
                            </button>
                          </>
                        )}
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {formatDateTimeInTimezone(n.createdAt, activeTz)}
                        </span>
                        {n.createdLocation && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {n.createdLocation}
                            </span>
                          </>
                        )}
                        {n.isArchived && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              {strings.notesView.archivedBadge}
                            </span>
                          </>
                        )}
                        {n.tagsText && (
                          <>
                            <span>·</span>
                            <span className="break-words">{n.tagsText}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {renderNoteCardActions(n, showFormatted, cardKey, viewPrefs.viewMode === "grid")}
                </div>

                {isSideLayout ? (
                  <div className="grid gap-4 md:grid-cols-12 items-start">
                    <div
                      className={`min-w-0 md:col-span-7 ${
                        effectiveLayout === "list_left" ? "md:order-2" : "md:order-1"
                      }`}
                    >
                      {contentNode}
                    </div>
                    <div
                      className={`min-w-0 space-y-2.5 md:col-span-5 ${
                        effectiveLayout === "list_left" ? "md:order-1" : "md:order-2"
                      }`}
                    >
                      {imagesNode}
                      {otherAttachmentsNode}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 min-w-0">
                    {contentNode}
                    {imagesNode}
                    {otherAttachmentsNode}
                  </div>
                )}

                {n.audioClips && n.audioClips.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {n.audioClips.map((clip) => (
                      <OfflineAudioPlayer
                        key={clip.id}
                        clip={clip}
                        isTranscribing={false}
                        timezone={activeTz}
                        strings={strings}
                        onTranscribe={() => {}}
                        onDelete={() => {}}
                      />
                    ))}
                  </div>
                )}

                {noteLinks.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      {strings.notes.backlinksTitle}:
                    </span>
                    {noteLinks.map((lnk, idx) => (
                      <React.Fragment key={`${lnk.id}-${idx}`}>
                        {idx > 0 && <span>·</span>}
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReference?.(
                              lnk.targetType,
                              String(lnk.targetId),
                              originMeta
                            )
                          }
                          className="font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                        >
                          {lnk.targetTitle || `${lnk.targetType} #${lnk.targetId}`}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>

              {n.questionId && (
                <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void onOpenQuestion(n.questionId!, originMeta)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                  >
                    {n.questionTitle || strings.flashcards.viewOriginalQuestion}
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const totalCount = studyNotes.length + questionsWithNotes.length;
  const wordCount = noteContent.trim()
    ? noteContent.trim().split(/\s+/).length
    : 0;
  const lineCount = noteContent ? noteContent.split("\n").length : 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {strings.notesView.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {strings.notesView.subtitle} ({totalCount})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSaveNoteTemplate && (
            <button
              type="button"
              onClick={() => setTemplatesModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              {strings.notesView.manageTemplates} ({noteTemplates.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => mdImportInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <FileUp className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
            {strings.notes.mdImportBtn}
          </button>
          <input
            ref={mdImportInputRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            multiple
            onChange={(e) => {
              void handleSelectMdFiles(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={studyNotes.length === 0 || exportingZip}
            onClick={() => void handleDownloadNotesZip(filteredStandalone)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            {exportingZip ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileArchive className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
            )}
            {strings.notes.mdExportZipBtn}
          </button>

          <button
            type="button"
            disabled={totalCount === 0}
            onClick={() => setBookletModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {strings.notesView.exportBookletBtn}
          </button>

          <button
            type="button"
            disabled={totalCount === 0}
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Download className="h-3.5 w-3.5" />
            {strings.notesView.exportAllMd}
          </button>

          <button
            type="button"
            disabled={totalCount === 0}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Download className="h-3.5 w-3.5" />
            {strings.notesView.exportAllJson}
          </button>

          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
          >
            <Plus className="h-3.5 w-3.5" />
            {strings.notesView.newNote}
          </button>
        </div>
      </div>

      {/* Draft Recovery Banner */}
      {!editorOpen &&
        recoverableDraft &&
        (recoverableDraft.title || recoverableDraft.content) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="min-w-0">
              <span className="font-semibold">
                {strings.notesView.recoverDraftTitle}
              </span>
              <span className="ml-2 font-mono text-[11px] opacity-80">
                {recoverableDraft.title || "Untitled"} ·{" "}
                {formatDateTimeInTimezone(recoverableDraft.updatedAt, activeTz)}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={restoreDraftIntoEditor}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
              >
                {strings.notesView.restoreDraftBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearNoteDraft();
                  setRecoverableDraft(null);
                }}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
              >
                {strings.notesView.discardDraftBtn}
              </button>
            </div>
          </div>
        )}

      {/* Create / Edit Study Note Drawer */}
      {editorOpen && (
        <form
          onSubmit={handleSave}
          onPaste={(e) => void handleEditorPaste(e)}
          className="rounded-xl border border-sky-200 bg-white p-4 sm:p-5 shadow-xs dark:border-sky-900/60 dark:bg-slate-900 space-y-4"
        >
          {/* Drawer Header + Autosave Status Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingNoteId ? "Edit Study Note" : strings.notesView.newNote}
              </h2>
              <AutosaveStatusBadge
                enabled={autosaveEnabled}
                state={autosaveStatus}
                lastSavedAt={autosaveLastSavedAt}
                timezone={activeTz}
                strings={strings.drafts}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLinkPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Link2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{strings.notes.linkEntityBtn}</span>
                </button>
                {linkPickerOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-72 rounded-lg border border-slate-200 bg-white p-2.5 shadow-xl space-y-2 dark:border-slate-700 dark:bg-slate-900">
                    <input
                      type="text"
                      value={linkSearch}
                      onChange={(e) => setLinkSearch(e.target.value)}
                      placeholder={strings.notes.linkSearchPlaceholder}
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {linkCandidates.map((cand) => (
                        <button
                          key={`${cand.type}-${cand.id}`}
                          type="button"
                          onClick={async () => {
                            insertRawSnippetAtCursor(cand.token);
                            if (editingNoteId) {
                              await addContentLink({
                                sourceType: "note",
                                sourceId: editingNoteId,
                                targetType: cand.type,
                                targetId: cand.id,
                                relationKind: "related",
                              });
                              await refreshContentLinks();
                            }
                            setLinkPickerOpen(false);
                          }}
                          className="w-full py-1.5 px-2 text-left text-xs hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
                        >
                          <div className="font-semibold text-slate-900 truncate dark:text-slate-100">
                            {cand.label}
                          </div>
                          <div className="font-mono text-[10px] text-sky-700 truncate dark:text-sky-400">
                            {cand.token} · {cand.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTemplateMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{strings.notesView.templatesBtn}</span>
                </button>
                {templateMenuOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    {noteTemplates.length === 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleApplyTemplate({ content: FALLBACK_TEMPLATE })
                        }
                        className="w-full rounded-md px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <div className="font-semibold">Clinical Pearl</div>
                        <div className="text-[10px] text-slate-500">
                          Diagnosis, clues, mechanism, traps
                        </div>
                      </button>
                    ) : (
                      noteTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl)}
                          className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <div className="font-semibold truncate">{tpl.name}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {tpl.category}
                            {tpl.defaultTags ? ` · ${tpl.defaultTags}` : ""}
                          </div>
                        </button>
                      ))
                    )}
                    {onSaveNoteTemplate && (
                      <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateMenuOpen(false);
                            setTemplatesModalOpen(true);
                          }}
                          className="w-full rounded-md px-2.5 py-1.5 text-left text-[11px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer dark:text-sky-400 dark:hover:bg-sky-950/50"
                        >
                          {strings.notesView.manageTemplates}...
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label={strings.register.cancel}
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Active Cross-links display inside editor */}
          {activeNoteLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                {strings.notes.backlinksTitle}:
              </span>
              {activeNoteLinks.map((lnk) => (
                <span
                  key={lnk.id}
                  className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] border border-slate-200 dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReference?.(lnk.targetType, String(lnk.targetId), {
                        noteId: editingNoteId,
                        noteTitle,
                        editorOpen: true,
                      })
                    }
                    className="font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                  >
                    {lnk.targetTitle || `${lnk.targetType} #${lnk.targetId}`}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await removeContentLink(lnk.id);
                      await refreshContentLinks();
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Title, Step, Linked Question */}
          <div className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Topic / High-yield title (e.g. Cushing Syndrome Workup)"
              className="sm:col-span-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />

            <select
              value={noteStep}
              onChange={(e) =>
                setNoteStep(e.target.value as USMLEStep | "General")
              }
              className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="General">General</option>
              <option value="Step 1">Step 1</option>
              <option value="Step 2 CK">Step 2 CK</option>
              <option value="Step 3">Step 3</option>
            </select>

            <select
              value={noteQuestionId ?? ""}
              onChange={(e) =>
                setNoteQuestionId(e.target.value ? Number(e.target.value) : null)
              }
              className="sm:col-span-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">No linked question</option>
              {questions.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title}
                </option>
              ))}
            </select>
          </div>

          {/* Creation Location & Attachment Layout */}
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {strings.notesView.locationLabel}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={noteCreatedLocation}
                  onChange={(e) => setNoteCreatedLocation(e.target.value)}
                  placeholder={strings.notesView.locationPlaceholder}
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={locatingGps}
                  onClick={() => void handleDetectLocation()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  {locatingGps ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  )}
                  <span>
                    {locatingGps
                      ? strings.notesView.detectingLocation
                      : strings.notesView.detectLocationBtn}
                  </span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {strings.notesView.attachmentLayoutLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                {(
                  [
                    ["below", LayoutList, strings.notesView.layoutBelow],
                    ["grid", LayoutGrid, strings.notesView.layoutGrid],
                    ["list_right", PanelRight, strings.notesView.layoutListRight],
                    ["list_left", PanelLeft, strings.notesView.layoutListLeft],
                  ] as const
                ).map(([layoutId, Icon, label]) => (
                  <button
                    key={layoutId}
                    type="button"
                    onClick={() => setNoteAttachmentLayout(layoutId)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                      noteAttachmentLayout === layoutId
                        ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Direct Folder Assignment Inside Note Editor */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 mr-1 dark:text-slate-400">
              <FolderKanban className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span>{uiLang === "pt-BR" ? "Pastas:" : uiLang === "es" ? "Carpetas:" : "Folders:"}</span>
            </span>
            {noteFolders.map((f) => {
              const assigned = noteAssignedFolderIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    setNoteAssignedFolderIds((prev) =>
                      prev.includes(f.id)
                        ? prev.filter((id) => id !== f.id)
                        : [...prev, f.id]
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    assigned
                      ? "border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {assigned && <Check className="h-3 w-3 shrink-0" />}
                  <span>{f.name}</span>
                </button>
              );
            })}
            {onSaveSimilarityFolder && (
              <button
                type="button"
                onClick={openCreateFolderModal}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-sky-400 bg-white px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300"
              >
                <Plus className="h-3 w-3 shrink-0" />
                <span>{strings.planner.newFolderBtn}</span>
              </button>
            )}
          </div>

          {/* Auto Reference Code & Interactive Tag Chips */}
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {strings.notesView.referenceCodeLabel}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setNoteRefCode(
                        generateNoteReferenceCode({
                          pattern: refPattern,
                          tagsText: noteTags,
                          step: noteStep,
                          title: noteTitle,
                          timezone: activeTz,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:underline cursor-pointer whitespace-nowrap dark:text-sky-400"
                  >
                    <Hash className="h-3 w-3" />
                    {strings.notesView.generateRefBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatternPanelOpen((v) => !v)}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    {strings.notesView.patternBtn}
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={noteRefCode}
                onChange={(e) => setNoteRefCode(e.target.value)}
                placeholder="#NOTE202611281330"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {patternPanelOpen && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 dark:border-slate-800 dark:bg-slate-950">
                  <input
                    type="text"
                    value={refPattern}
                    onChange={(e) => {
                      setRefPattern(e.target.value);
                      saveNoteRefPattern(e.target.value);
                    }}
                    className="w-full rounded border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1">
                    {NOTE_REF_PRESET_PATTERNS.map((pat) => (
                      <button
                        key={pat}
                        type="button"
                        onClick={() => {
                          setRefPattern(pat);
                          saveNoteRefPattern(pat);
                          setNoteRefCode(
                            generateNoteReferenceCode({
                              pattern: pat,
                              tagsText: noteTags,
                              step: noteStep,
                              title: noteTitle,
                              timezone: activeTz,
                            })
                          );
                        }}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 hover:border-sky-500 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        {pat}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {strings.notesView.customTagsLabel}
                </label>
                {onOpenTagManager && (
                  <button
                    type="button"
                    onClick={onOpenTagManager}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                  >
                    <TagIcon className="h-3 w-3" />
                    {strings.tagsManager.openBtn}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                {parseTagsList(noteTags).map((tg) => (
                  <span
                    key={tg}
                    className="inline-flex items-center gap-1 rounded bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                  >
                    <span>{tg}</span>
                    <button
                      type="button"
                      onClick={() => removeTagTokenFromNote(tg)}
                      aria-label={`Remove ${tg}`}
                      className="text-sky-700 hover:text-red-600 cursor-pointer dark:text-sky-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={noteTagDraft}
                  onChange={(e) => setNoteTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTagTokenToNote(noteTagDraft);
                      setNoteTagDraft("");
                    }
                  }}
                  placeholder={strings.notesView.addTagPlaceholder}
                  className="min-w-[140px] flex-1 bg-transparent py-0.5 text-xs text-slate-900 focus:outline-none dark:text-slate-100"
                />
                {noteTagDraft.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      addTagTokenToNote(noteTagDraft);
                      setNoteTagDraft("");
                    }}
                    className="rounded bg-sky-700 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    +
                  </button>
                )}
              </div>
              {allAvailableTags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {allAvailableTags.slice(0, 14).map((tg) => {
                    const active = parseTagsList(noteTags).some(
                      (t) => t.toLowerCase() === tg.toLowerCase()
                    );
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          active
                            ? removeTagTokenFromNote(tg)
                            : addTagTokenToNote(tg)
                        }
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-sky-700 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {active ? `✓ ${tg}` : `+ ${tg}`}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* StackEdit-Style Markdown Editor with Smart Untoggle + Underline + Guide */}
          <div className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800 px-2.5 py-1.5 text-slate-200">
              <div className="flex flex-wrap items-center gap-0.5">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  title="Undo"
                  className="rounded p-1.5 hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  title="Redo"
                  className="rounded p-1.5 hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <span className="mx-1 h-4 w-px bg-slate-600" />
                {(
                  [
                    ["h1", Heading1, "H1", activeFormats.h1],
                    ["h2", Heading2, "H2", activeFormats.h2],
                    ["bold", Bold, "Bold", activeFormats.bold],
                    ["italic", Italic, "Italic", activeFormats.italic],
                    ["underline", Underline, strings.notes.underlineBtn, activeFormats.underline],
                    ["strike", Strikethrough, "Strikethrough", activeFormats.strike],
                    ["bullet", List, "Bullet list", activeFormats.bullet],
                    ["numbered", ListOrdered, "Numbered list", activeFormats.numbered],
                    ["checklist", CheckSquare, "Checklist", activeFormats.checklist],
                    ["quote", Quote, "Blockquote", activeFormats.quote],
                    ["code", Code, "Inline code", activeFormats.code],
                  ] as const
                ).map(([act, Icon, title, isPressed]) => (
                  <button
                    key={act}
                    type="button"
                    aria-pressed={isPressed}
                    onClick={() => applySmartFormat(act)}
                    title={title}
                    className={`rounded p-1.5 cursor-pointer transition-colors ${
                      isPressed
                        ? "bg-sky-600 text-white"
                        : "hover:bg-slate-700 text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={insertCodeBlock}
                  title="Code block"
                  className="rounded p-1.5 hover:bg-slate-700 cursor-pointer"
                >
                  <Code2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applySmartFormat("link")}
                  title="Link"
                  className="rounded p-1.5 hover:bg-slate-700 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applySmartFormat("table")}
                  title="Table"
                  className="rounded p-1.5 hover:bg-slate-700 cursor-pointer"
                >
                  <Table2 className="h-3.5 w-3.5" />
                </button>
                <span className="mx-1 h-4 w-px bg-slate-600" />
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  title={strings.notes.guideBtn}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700 cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{strings.notes.guideBtn}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <div className="inline-flex rounded bg-slate-900 p-0.5 text-[11px]">
                  {(
                    [
                      ["edit", Pencil, "Edit"],
                      ["split", Columns2, "Split"],
                      ["preview", Eye, "Preview"],
                    ] as const
                  ).map(([mode, Icon, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEditorMode(mode)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium cursor-pointer whitespace-nowrap ${
                        editorMode === mode
                          ? "bg-sky-600 text-white"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setEditorExpanded((v) => !v)}
                  title="Expand height"
                  className="rounded p-1.5 hover:bg-slate-700 cursor-pointer"
                >
                  {editorExpanded ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handlePasteNoteText()}
                  title={strings.media.pasteTextBtn}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <ClipboardPaste className="h-3 w-3 text-sky-400" />
                  <span className="hidden md:inline">{strings.media.pasteTextBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={!noteContent.trim()}
                  onClick={() =>
                    void handleCopyText(
                      "editor",
                      noteTitle.trim()
                        ? `${noteTitle.trim()}\n\n${noteContent}`
                        : noteContent
                    )
                  }
                  title={strings.media.copyTextBtn}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] hover:bg-slate-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === "editor" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span className="hidden md:inline">
                    {copiedKey === "editor"
                      ? strings.media.copiedTextToast
                      : strings.media.copyTextBtn}
                  </span>
                </button>
              </div>
            </div>

            {/* Editor + Live Preview */}
            <div
              className={`grid bg-white dark:bg-slate-950 ${
                editorMode === "split" ? "lg:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {editorMode !== "preview" && (
                <textarea
                  ref={textareaRef}
                  required
                  value={noteContent}
                  onChange={(e) => {
                    updateNoteContentWithHistory(e.target.value);
                    refreshSelectionFormats(
                      e.target.value,
                      e.target.selectionStart,
                      e.target.selectionEnd
                    );
                  }}
                  onSelect={() => refreshSelectionFormats()}
                  onKeyUp={() => refreshSelectionFormats()}
                  onClick={() => refreshSelectionFormats()}
                  placeholder="Write clinical pearls, algorithms, differential tables, or voice transcripts in Markdown..."
                  className={`w-full resize-y border-0 bg-white px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                    editorExpanded ? "min-h-[420px]" : "min-h-[240px]"
                  } ${
                    editorMode === "split"
                      ? "border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800"
                      : ""
                  }`}
                />
              )}

              {editorMode !== "edit" && (
                <div
                  className={`overflow-y-auto bg-slate-50/50 px-4 py-3 dark:bg-slate-900/40 ${
                    editorExpanded
                      ? "min-h-[420px] max-h-[540px]"
                      : "min-h-[240px] max-h-[360px]"
                  }`}
                >
                  {noteContent.trim() ? (
                    <MarkdownRenderer
                      content={noteContent}
                      onOpenReference={(t, r) =>
                        onOpenReference?.(t, r, {
                          noteId: editingNoteId,
                          noteTitle,
                          editorOpen: true,
                        })
                      }
                    />
                  ) : (
                    <p className="text-xs italic text-slate-400">
                      Markdown live preview...
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Monospace Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-900 px-3 py-1 font-mono text-[11px] text-sky-100 dark:bg-sky-950">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span>Markdown</span>
                <span>{noteContent.length} chars</span>
                <span>{wordCount} words</span>
                <span>{lineCount} lines</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!noteContent.trim()}
                    onClick={() =>
                      void handleToggleTts("editor-tts", `${noteTitle}. ${noteContent}`)
                    }
                    className="inline-flex items-center gap-1 rounded bg-sky-800 px-2 py-0.5 text-[10px] font-semibold hover:bg-sky-700 disabled:opacity-40 cursor-pointer"
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>
                      {speakingKey === "editor-tts"
                        ? strings.simulator.stopAudio
                        : strings.simulator.listen}
                    </span>
                  </button>
                  <select
                    value={ttsSpeed}
                    onChange={(e) => handleSpeedChange(Number(e.target.value))}
                    aria-label={strings.notesView.ttsSpeedLabel}
                    className="rounded bg-sky-800 px-1.5 py-0.5 text-[10px] text-white focus:outline-none cursor-pointer"
                  >
                    {TTS_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}x
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Image Gallery & Structured Video/Document Attachments */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {strings.notes.attachmentsSectionTitle} ({noteImages.length + noteOtherAttachments.length})
                </span>
                {/* Quick AI Output Language Toggle: English vs Configured Target Language */}
                <div
                  className="inline-flex items-center rounded-md bg-slate-200/80 p-0.5 text-[11px] dark:bg-slate-800"
                  title={strings.settings.aiAttachmentLangLabel}
                >
                  <button
                    type="button"
                    onClick={() => setAttachmentAiLang("en")}
                    className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      attachmentAiLang === "en"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                    }`}
                  >
                    AI: EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttachmentAiLang("target")}
                    className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      attachmentAiLang === "target"
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                    }`}
                  >
                    AI: {targetLang.toUpperCase()}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowImageAdder((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-50 cursor-pointer whitespace-nowrap dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {strings.notesView.addImageBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAttFormKind((prev) => (prev === "video" ? null : "video"))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Film className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                  {strings.notes.attachmentsAddVideoBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAttFormKind((prev) =>
                      prev === "document" ? null : "document"
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Paperclip className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                  {strings.notes.attachmentsAddDocBtn}
                </button>
              </div>
            </div>

            {attachmentNotice && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-medium text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
                <span>{attachmentNotice}</span>
                <button
                  type="button"
                  onClick={() => setAttachmentNotice(null)}
                  className="text-sky-700 hover:text-sky-950 cursor-pointer dark:text-sky-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {attFormKind && (
              <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={attUrl}
                      onChange={(e) => setAttUrl(e.target.value)}
                      placeholder={strings.notes.attachmentUrlPlaceholder}
                      className="flex-1 min-w-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={
                        !sanitizeExternalHttpUrl(attUrl) ||
                        aiAnalyzingKey === "analyze-att-new"
                      }
                      onClick={() =>
                        void handleAiAnalyzeLink(attFormKind, attUrl)
                      }
                      title={strings.notesView.aiAnalyzeAttachmentBtn}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                    >
                      {aiAnalyzingKey === "analyze-att-new" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      <span>
                        {aiAnalyzingKey === "analyze-att-new"
                          ? strings.notesView.analyzingAttachment
                          : strings.notesView.aiAnalyzeAttachmentBtn}
                      </span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={attTitle}
                    onChange={(e) => setAttTitle(e.target.value)}
                    placeholder={strings.notes.attachmentTitlePlaceholder}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={attDesc}
                    onChange={(e) => setAttDesc(e.target.value)}
                    placeholder={strings.notes.attachmentDescPlaceholder}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={attSource}
                      onChange={(e) => setAttSource(e.target.value)}
                      placeholder={strings.notes.attachmentSourcePlaceholder}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    {attFormKind === "video" && (
                      <input
                        type="text"
                        value={attTimestamp}
                        onChange={(e) => setAttTimestamp(e.target.value)}
                        placeholder={strings.notes.attachmentTimestampPlaceholder}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={attComments}
                    onChange={(e) => setAttComments(e.target.value)}
                    placeholder={strings.notes.attachmentCommentsPlaceholder}
                    className="sm:col-span-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAttFormKind(null)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                  >
                    {strings.register.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={!sanitizeExternalHttpUrl(attUrl)}
                    onClick={handleAddOtherAttachment}
                    className="rounded-md bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                  >
                    {strings.notes.attachmentSaveBtn}
                  </button>
                </div>
              </div>
            )}

            {showImageAdder && (
              <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
                <ImageAttachmentField
                  compact
                  multiple
                  value={stagingImage}
                  onChange={setStagingImage}
                  onAddMultipleImages={handleAddMultipleImages}
                  strings={strings.media}
                />
                {(stagingImage.imageWebp || stagingImage.imageUrl.trim()) && (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setStagingImage({
                          imageWebp: null,
                          imageUrl: "",
                          imageCitation: "",
                        })
                      }
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                    >
                      {strings.register.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={addStagedImageToGallery}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      {strings.notesView.addImageBtn}
                    </button>
                  </div>
                )}
              </div>
            )}

            {noteImages.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {noteImages.map((im, idx) => {
                  const src = im.imageWebp || im.imageUrl;
                  const isCover = idx === noteCoverIndex;
                  const isOfflineOcrBusy = ocrBusyIdx === idx;
                  const isAiOcrBusy = aiAnalyzingKey === `ocr-ai-${idx}`;
                  const isAiAnalyzeBusy = aiAnalyzingKey === `analyze-img-${idx}`;
                  return (
                    <div
                      key={`ed-img-${idx}`}
                      className={`rounded-lg border p-2.5 space-y-2 ${
                        isCover
                          ? "border-amber-400 bg-amber-50/40 dark:border-amber-600 dark:bg-amber-950/20"
                          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                      }`}
                    >
                      {src && (
                        <img
                          src={src}
                          alt={im.title || `Attachment ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-28 w-full rounded object-contain bg-slate-100 dark:bg-slate-950"
                        />
                      )}
                      <input
                        type="text"
                        value={im.title || ""}
                        onChange={(e) =>
                          setNoteImages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder={strings.notes.attachmentTitlePlaceholder}
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <input
                        type="text"
                        value={im.sourceCitation || im.imageCitation || ""}
                        onChange={(e) =>
                          setNoteImages((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    imageCitation: e.target.value,
                                    sourceCitation: e.target.value,
                                  }
                                : item
                            )
                          )
                        }
                        placeholder={strings.media.citationPlaceholder}
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <input
                        type="text"
                        value={im.description || ""}
                        onChange={(e) =>
                          setNoteImages((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, description: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder={strings.notes.attachmentDescPlaceholder}
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <textarea
                        rows={2}
                        value={im.comments || ""}
                        onChange={(e) =>
                          setNoteImages((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, comments: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder={strings.notes.attachmentCommentsPlaceholder}
                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          disabled={isOfflineOcrBusy || Boolean(aiAnalyzingKey)}
                          onClick={() => void handleOfflineOcrImage(idx)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        >
                          {isOfflineOcrBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <ScanText className="h-3 w-3 text-slate-500" />
                          )}
                          <span>
                            {isOfflineOcrBusy && ocrProgressPct !== null
                              ? `${ocrProgressPct}%`
                              : strings.notesView.offlineOcrBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isOfflineOcrBusy || Boolean(aiAnalyzingKey)}
                          onClick={() => void handleAiVisionOcrImage(idx)}
                          className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                        >
                          {isAiOcrBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Wand2 className="h-3 w-3" />
                          )}
                          <span>{strings.notesView.aiHandwritingOcrBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isOfflineOcrBusy || Boolean(aiAnalyzingKey)}
                          onClick={() => void handleAiAnalyzeImage(idx)}
                          className="inline-flex items-center gap-1 rounded border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 hover:bg-sky-50 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                        >
                          {isAiAnalyzeBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                          <span>{strings.notesView.aiAnalyzeAttachmentBtn}</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setNoteCoverIndex(idx)}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                            isCover
                              ? "bg-amber-500 text-white"
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          }`}
                        >
                          <Star className="h-3 w-3" />
                          <span>
                            {isCover
                              ? strings.notesView.coverBadge
                              : strings.notesView.setCoverBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNoteImages((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (noteCoverIndex >= next.length) {
                                setNoteCoverIndex(Math.max(0, next.length - 1));
                              }
                              return next;
                            });
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {noteOtherAttachments.length > 0 && (
              <div className="space-y-2">
                {noteOtherAttachments.map((att, idx) => {
                  const isBusy = aiAnalyzingKey === `analyze-att-${idx}`;
                  return (
                    <div
                      key={`ed-att-${idx}`}
                      className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-mono text-[10px] text-slate-500">
                            {att.mediaUrl}
                            {att.timestampLabel ? ` · ${att.timestampLabel}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={Boolean(aiAnalyzingKey)}
                            onClick={() =>
                              void handleAiAnalyzeLink(
                                att.kind === "video" ? "video" : "document",
                                att.mediaUrl,
                                idx
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            <span>{strings.notesView.aiAnalyzeAttachmentBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setNoteOtherAttachments((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={att.title}
                          onChange={(e) =>
                            setNoteOtherAttachments((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item
                              )
                            )
                          }
                          placeholder={strings.notes.attachmentTitlePlaceholder}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        />
                        <input
                          type="text"
                          value={att.sourceCitation}
                          onChange={(e) =>
                            setNoteOtherAttachments((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, sourceCitation: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={strings.notes.attachmentSourcePlaceholder}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        />
                        <input
                          type="text"
                          value={att.description}
                          onChange={(e) =>
                            setNoteOtherAttachments((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, description: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={strings.notes.attachmentDescPlaceholder}
                          className="sm:col-span-2 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        />
                        <textarea
                          rows={2}
                          value={att.comments || ""}
                          onChange={(e) =>
                            setNoteOtherAttachments((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, comments: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={strings.notes.attachmentCommentsPlaceholder}
                          className="sm:col-span-2 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Offline Voice Recorder & AI Transcription */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {strings.notesView.voiceClipsLabel} ({noteAudioClips.length})
              </span>
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer whitespace-nowrap dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {strings.notesView.recordVoiceBtn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                >
                  <Square className="h-3 w-3" />
                  {strings.notesView.stopRecordingBtn} ({recordSeconds}s)
                </button>
              )}
            </div>

            {recordingError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {recordingError}
              </p>
            )}

            {noteAudioClips.length > 0 && (
              <div className="space-y-2">
                {noteAudioClips.map((clip) => (
                  <OfflineAudioPlayer
                    key={clip.id}
                    clip={clip}
                    isTranscribing={transcribingClipId === clip.id}
                    timezone={activeTz}
                    strings={strings}
                    onTranscribe={(c) => void handleTranscribeClip(c)}
                    onDelete={(id) => void handleDeleteAudioClip(id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-700 dark:text-slate-300"
            >
              {strings.register.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
            >
              {strings.notesView.saveNote}
            </button>
          </div>
        </form>
      )}

      {/* Unified Similarity Folder Strip (Direct Create, Edit & Filter) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1 dark:text-slate-400">
          <FolderKanban className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
        </span>
        <button
          type="button"
          onClick={() => setSelectedFolderId("ALL")}
          className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
            selectedFolderId === "ALL"
              ? "border-sky-700 bg-sky-700 text-white dark:bg-sky-600"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          {strings.planner.allFoldersChip}
        </button>
        {noteFolders.map((f) => {
          const count = folderMatchByFolderId.get(f.id)?.noteIds.size ?? 0;
          const active = selectedFolderId === f.id;
          return (
            <div key={f.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() =>
                  setSelectedFolderId((prev) => (prev === f.id ? "ALL" : f.id))
                }
                className={`inline-flex items-center gap-1 border px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  onSaveSimilarityFolder ? "rounded-l-lg border-r-0" : "rounded-lg"
                } ${
                  active
                    ? "border-sky-700 bg-sky-700 text-white dark:bg-sky-600"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <span>{f.name}</span>
                <span aria-hidden="true" className="opacity-60">
                  ·
                </span>
                <span className="font-mono tabular-nums opacity-85">{count}</span>
              </button>
              {onSaveSimilarityFolder && (
                <button
                  type="button"
                  onClick={() => openEditFolderModal(f)}
                  title={`${strings.tagsManager.editBtn} ${f.name}`}
                  aria-label={`Edit folder ${f.name}`}
                  className={`inline-flex items-center justify-center rounded-r-lg border px-1.5 py-1 text-xs cursor-pointer ${
                    active
                      ? "border-sky-700 bg-sky-800 text-white hover:bg-sky-900 dark:bg-sky-700"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                  }`}
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
        {onSaveSimilarityFolder && (
          <button
            type="button"
            onClick={openCreateFolderModal}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-sky-400 bg-white px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-sky-950/40"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>{strings.planner.newFolderBtn}</span>
          </button>
        )}
      </div>

      {/* Search, Kind Filter, Formatted/Raw Global Toggle & TTS Speed */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={strings.notesView.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active / Archived / All switcher */}
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {(
                [
                  ["active", `${strings.notesView.archiveFilterActive} (${activeNotesCount})`],
                  ["archived", `${strings.notesView.archiveFilterArchived} (${archivedNotesCount})`],
                  ["all", strings.notesView.archiveFilterAll],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setArchiveFilter(val)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    archiveFilter === val
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {(
                [
                  ["all", "All"],
                  ["question", strings.notesView.fromQuestion],
                  ["standalone", strings.notesView.standalone],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilterKind(val)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    filterKind === val
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setGlobalFormatted((v) => !v);
                setRawCardOverrides({});
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <Eye className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>
                {globalFormatted
                  ? strings.notesView.formattedView
                  : strings.notesView.rawView}
              </span>
            </button>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Volume2 className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={ttsSpeed}
                onChange={(e) => handleSpeedChange(Number(e.target.value))}
                aria-label={strings.notesView.ttsSpeedLabel}
                className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
              >
                {TTS_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}x
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Tags Filter & Quick Creator */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTagFilter("ALL")}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              selectedTagFilter === "ALL"
                ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {strings.notesView.allTags}
          </button>
          {allAvailableTags.map((tg) => {
            const active = selectedTagFilter.toLowerCase() === tg.toLowerCase();
            return (
              <button
                key={tg}
                type="button"
                onClick={() =>
                  setSelectedTagFilter((prev) =>
                    prev.toLowerCase() === tg.toLowerCase() ? "ALL" : tg
                  )
                }
                className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {tg}
              </button>
            );
          })}
          {onCreateTag && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPresetTag.trim()) return;
                await onCreateTag(newPresetTag.trim());
                setNewPresetTag("");
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="text"
                value={newPresetTag}
                onChange={(e) => setNewPresetTag(e.target.value)}
                placeholder={strings.notesView.addTagPlaceholder}
                className="w-32 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              />
              {newPresetTag.trim() && (
                <button
                  type="submit"
                  className="rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer dark:bg-slate-700"
                >
                  +
                </button>
              )}
            </form>
          )}
          {onOpenTagManager && (
            <button
              type="button"
              onClick={onOpenTagManager}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <TagIcon className="h-3 w-3 text-sky-700 dark:text-sky-400" />
              {strings.tagsManager.openBtn}
            </button>
          )}
        </div>
      </div>

      {/* Collection Views Toolbar */}
      <CollectionToolbar
        prefs={viewPrefs}
        onChangePrefs={handlePrefsChange}
        groupOptions={[
          { value: "none", label: strings.collectionViews.groupNone },
          { value: "folder", label: "Folder" },
          { value: "step", label: "Step" },
          { value: "tag", label: "Tag" },
          { value: "question", label: "Question" },
        ]}
        sortOptions={[
          { value: "updated", label: strings.collectionViews.sortUpdated },
          { value: "created", label: strings.collectionViews.sortCreated },
          { value: "title", label: strings.collectionViews.sortTitle },
          { value: "step", label: strings.collectionViews.sortStep },
        ]}
        columnOptions={[
          { value: "title", label: "Title" },
          { value: "reference", label: "Reference" },
          { value: "step", label: "Step" },
          { value: "tags", label: "Tags" },
          { value: "attachments", label: "Attachments" },
          { value: "updated", label: "Updated" },
        ]}
        savedViews={savedViews}
        onApplySavedView={handleApplySavedView}
        onSaveCurrentView={handleSaveCurrentView}
        onDeleteSavedView={handleDeleteSavedView}
        onExpandAllGroups={() => setCollapsedGroups({})}
        onCollapseAllGroups={() => {
          const all: Record<string, boolean> = {};
          for (const g of groupedStandalone) all[g.key] = true;
          setCollapsedGroups(all);
        }}
        selectionMode={selectionMode}
        onToggleSelectionMode={() => {
          setSelectionMode((v) => !v);
          setSelectedNoteIds(new Set());
        }}
        selectedCount={selectedNoteIds.size}
        totalCount={filteredStandalone.length}
        onSelectAll={() =>
          setSelectedNoteIds(new Set(filteredStandalone.map((n) => n.id)))
        }
        onClearSelection={() => setSelectedNoteIds(new Set())}
        strings={strings.collectionViews}
      />

      {filteredStandalone.length === 0 && filteredQuestionNotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {strings.notesView.emptyTitle}
          </p>
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {strings.notesView.newNote}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Standalone Study Notes */}
          {filteredStandalone.length > 0 && (
            viewPrefs.groupBy === "none" ? (
              renderStandaloneSection(filteredStandalone)
            ) : (
              <div className="space-y-4">
                {groupedStandalone.map((group) => {
                  const isCollapsed = Boolean(collapsedGroups[group.key]);
                  return (
                    <div key={group.key} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [group.key]: !prev[group.key],
                            }))
                          }
                          className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer dark:text-slate-100"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-slate-500" />
                          )}
                          <span>{group.label}</span>
                          <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                            ({group.items.length})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadNotesZip(group.items)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        >
                          <FileArchive className="h-3 w-3 text-sky-700 dark:text-sky-400" />
                          {strings.collectionViews.groupActionExport}
                        </button>
                      </div>
                      {!isCollapsed && renderStandaloneSection(group.items)}
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* Question-Attached Notes */}
          {filteredQuestionNotes.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {strings.notesView.fromQuestion} ({filteredQuestionNotes.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {filteredQuestionNotes.map((q) => {
                  const cardKey = `qnote-${q.id}`;
                  const isEditing = editingQuestionId === q.id;
                  const showFormatted =
                    rawCardOverrides[cardKey] !== undefined
                      ? !rawCardOverrides[cardKey]
                      : globalFormatted;

                  return (
                    <div
                      key={cardKey}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                              {q.title}
                            </h3>
                            {q.clinicalSummary && (
                              <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                                {q.clinicalSummary}
                              </p>
                            )}
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{strings.notesView.fromQuestion}</span>
                              <span>·</span>
                              <span>{q.step}</span>
                              {q.tags.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span>{q.tags.map((t) => t.name).join(", ")}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setRawCardOverrides((prev) => ({
                                  ...prev,
                                  [cardKey]: showFormatted,
                                }))
                              }
                              title={
                                showFormatted
                                  ? strings.notesView.rawView
                                  : strings.notesView.formattedView
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleTts(
                                  `tts-${cardKey}`,
                                  `${q.clinicalSummary || q.title}. ${q.notes}`
                                )
                              }
                              className={`rounded-lg p-1.5 cursor-pointer ${
                                speakingKey === `tts-${cardKey}`
                                  ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                                  : "text-slate-400 hover:bg-slate-100 hover:text-sky-700 dark:hover:bg-slate-800"
                              }`}
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(
                                  cardKey,
                                  `${q.clinicalSummary || q.title}\n\n${q.notes}`
                                )
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800"
                            >
                              {copiedKey === cardKey ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSharePayload({
                                  kind: "note",
                                  question: q,
                                  noteText: q.notes,
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-700 cursor-pointer dark:hover:bg-slate-800"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingQuestionId(q.id);
                                setQuestionNoteDraft(q.notes);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2">
                            <textarea
                              rows={5}
                              value={questionNoteDraft}
                              onChange={(e) => setQuestionNoteDraft(e.target.value)}
                              className="w-full resize-y rounded-lg border border-sky-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-sky-800 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingQuestionId(null)}
                                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                              >
                                {strings.register.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateQuestionNote(q, questionNoteDraft);
                                  setEditingQuestionId(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-sky-700 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                              >
                                <Check className="h-3 w-3" />
                                {strings.notesView.saveNote}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {showFormatted ? (
                              <MarkdownRenderer
                                content={q.notes}
                                compact
                                onOpenReference={onOpenReference}
                              />
                            ) : (
                              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                                {q.notes}
                              </pre>
                            )}
                            {(q.clinicalImageWebp || q.imageUrl) && (
                              <ResilientClinicalImage
                                imageWebp={q.clinicalImageWebp}
                                imageUrl={q.imageUrl}
                                imageCitation={q.imageCitation}
                                alt={q.title}
                                maxHeightClass="max-h-40"
                                strings={strings.media}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => void onOpenQuestion(q.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                        >
                          {strings.flashcards.viewOriginalQuestion}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selectionMode && selectedNoteIds.size > 0 && (
        <div className="sticky bottom-20 lg:bottom-4 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300 bg-slate-900 px-4 py-2.5 text-xs text-white shadow-lg dark:border-sky-700">
          <span className="font-mono font-semibold tabular-nums">
            {strings.collectionViews.selectedCountLabel.replace(
              "{count}",
              String(selectedNoteIds.size)
            )}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {sqliteTags.length > 0 && (
              <div className="flex items-center gap-1">
                <select
                  value={bulkTagId}
                  onChange={(e) => setBulkTagId(e.target.value)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white focus:outline-none"
                >
                  <option value="">{strings.collectionViews.bulkAssignTag}...</option>
                  {sqliteTags.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.name}
                    </option>
                  ))}
                </select>
                {bulkTagId && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkAssignTag()}
                    className="rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    OK
                  </button>
                )}
              </div>
            )}

            {noteFolders.length > 0 && (
              <div className="flex items-center gap-1">
                <select
                  value={bulkFolderId}
                  onChange={(e) => setBulkFolderId(e.target.value)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white focus:outline-none"
                >
                  <option value="">{strings.collectionViews.bulkAssignFolder}...</option>
                  {noteFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                {bulkFolderId && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkAssignFolder()}
                    className="rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    OK
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkArchive(archiveFilter !== "archived")}
              className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
            >
              {archiveFilter === "archived" ? (
                <ArchiveRestore className="h-3.5 w-3.5" />
              ) : (
                <Archive className="h-3.5 w-3.5" />
              )}
              {archiveFilter === "archived"
                ? strings.notesView.bulkUnarchiveBtn
                : strings.notesView.bulkArchiveBtn}
            </button>

            <button
              type="button"
              disabled={bulkBusy || exportingZip}
              onClick={() =>
                void handleDownloadNotesZip(
                  studyNotes.filter((n) => selectedNoteIds.has(n.id))
                )
              }
              className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {strings.collectionViews.bulkExport}
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkDelete(true)}
              className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {strings.collectionViews.bulkDelete}
            </button>
          </div>
        </div>
      )}

      {/* Markdown Quick Reference Guide Modal */}
      <MarkdownGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onInsertSnippet={insertRawSnippetAtCursor}
        strings={strings.notes.markdownGuideModal}
      />

      {/* .md Import Modal */}
      {mdImportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setMdImportOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleSelectMdFiles(e.dataTransfer.files);
            }}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.notes.mdImportTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.notes.mdImportSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMdImportOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-center text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
                <p>{strings.notes.mdImportDropHint}</p>
                <button
                  type="button"
                  onClick={() => mdImportInputRef.current?.click()}
                  className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  {strings.notes.mdImportBtn}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {noteFolders.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {strings.notes.mdImportFolderLabel}
                    </label>
                    <select
                      value={mdImportFolderId}
                      onChange={(e) =>
                        setMdImportFolderId(
                          e.target.value ? Number(e.target.value) : ""
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">—</option>
                      {noteFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {strings.notesView.customTagsLabel}
                  </label>
                  <input
                    type="text"
                    value={mdImportExtraTags}
                    onChange={(e) => setMdImportExtraTags(e.target.value)}
                    placeholder="Cardiology, First Aid..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {mdParsedNotes.map((item, idx) => (
                  <div key={`${item.sourceFilename}-${idx}`} className="p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {item.sourceFilename} · {item.step} · {item.referenceCode}
                          {item.tagsText ? ` · ${item.tagsText}` : ""}
                        </div>
                      </div>
                      {item.matchedNoteId !== null && (
                        <select
                          value={item.collisionMode}
                          onChange={(e) => {
                            const val = e.target.value as "create" | "update";
                            setMdParsedNotes((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, collisionMode: val } : x
                              )
                            );
                          }}
                          aria-label={strings.notes.mdImportCollisionLabel}
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        >
                          <option value="update">
                            {strings.notes.mdImportCollisionUpdate}
                          </option>
                          <option value="create">
                            {strings.notes.mdImportCollisionCreate}
                          </option>
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMdImportOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                {strings.register.cancel}
              </button>
              <button
                type="button"
                disabled={mdImporting || mdParsedNotes.length === 0}
                onClick={() => void handleConfirmMdImport()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
              >
                {mdImporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {strings.notes.mdImportConfirmBtn} ({mdParsedNotes.length})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Note Templates Modal */}
      {templatesModalOpen && onSaveNoteTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTemplatesModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                <LayoutTemplate className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                <span>{strings.notesView.manageTemplates}</span>
              </h2>
              <button
                type="button"
                onClick={() => setTemplatesModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 overflow-y-auto gap-5 p-5 md:grid-cols-12">
              <form
                onSubmit={handleSaveTemplateForm}
                className="md:col-span-6 space-y-3"
              >
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {tplEditingId ? "Edit Template" : "Create Template"}
                </h3>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name (e.g. Pharmacology Mechanism)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                    placeholder="Category"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={tplDefaultTags}
                    onChange={(e) => setTplDefaultTags(e.target.value)}
                    placeholder="Default tags"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <textarea
                  rows={8}
                  required
                  value={tplContent}
                  onChange={(e) => setTplContent(e.target.value)}
                  placeholder="## Section 1&#10;- "
                  className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex justify-end gap-2">
                  {tplEditingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setTplEditingId(undefined);
                        setTplName("");
                        setTplCategory("Clinical");
                        setTplDefaultTags("");
                        setTplContent("");
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                    >
                      {strings.register.cancel}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={tplSaving || !tplName.trim() || !tplContent.trim()}
                    className="rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                  >
                    {tplEditingId ? strings.notesView.saveNote : "Save Template"}
                  </button>
                </div>
              </form>

              <div className="md:col-span-6 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Saved Templates ({noteTemplates.length})
                </h3>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {noteTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex items-start justify-between gap-2 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tpl.category}
                          {tpl.defaultTags ? ` · ${tpl.defaultTags}` : ""}
                        </div>
                        <p className="mt-1 line-clamp-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {tpl.content}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTplEditingId(tpl.id);
                            setTplName(tpl.name);
                            setTplCategory(tpl.category);
                            setTplDefaultTags(tpl.defaultTags);
                            setTplContent(tpl.content);
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {onDeleteNoteTemplate && (
                          <button
                            type="button"
                            onClick={() => void onDeleteNoteTemplate(tpl.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />

      <StudyNotesExportModal
        open={bookletModalOpen}
        studyNotes={studyNotes}
        questions={questions}
        strings={strings}
        uiLang={uiLang}
        timezone={activeTz}
        defaultAuthor={defaultAuthor}
        onClose={() => setBookletModalOpen(false)}
      />

      <StudyNotePdfPreviewModal
        open={Boolean(pdfPreviewNote)}
        note={pdfPreviewNote}
        strings={strings}
        author={defaultAuthor}
        timezone={activeTz}
        onClose={() => setPdfPreviewNote(null)}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteNote)}
        title="Delete Study Note?"
        description={`Remove "${confirmDeleteNote?.title}" from your local SQLite database?`}
        danger
        confirmLabel={strings.notesView.deleteNote}
        cancelLabel={strings.register.cancel}
        onConfirm={async () => {
          if (confirmDeleteNote) {
            await onDeleteStudyNote(confirmDeleteNote.id);
            setConfirmDeleteNote(null);
          }
        }}
        onCancel={() => setConfirmDeleteNote(null)}
      />

      {/* Direct Unified Folder Create / Edit Modal */}
      {folderModalOpen && onSaveSimilarityFolder && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setFolderModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleSaveFolderModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingFolderId
                    ? `${strings.tagsManager.editBtn}: ${folderNameDraft}`
                    : strings.planner.newFolderBtn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {uiLang === "pt-BR" ? "Nome da Pasta" : uiLang === "es" ? "Nombre de la Carpeta" : "Folder Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={folderNameDraft}
                  onChange={(e) => setFolderNameDraft(e.target.value)}
                  placeholder={strings.planner.folderNamePlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {uiLang === "pt-BR" ? "Descrição (opcional)" : uiLang === "es" ? "Descripción (opcional)" : "Description (optional)"}
                </label>
                <input
                  type="text"
                  value={folderDescDraft}
                  onChange={(e) => setFolderDescDraft(e.target.value)}
                  placeholder={strings.planner.folderDescPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {uiLang === "pt-BR" ? "Escopo" : uiLang === "es" ? "Alcance" : "Scope"}
                  </label>
                  <select
                    value={folderScopeDraft}
                    onChange={(e) =>
                      setFolderScopeDraft(e.target.value as FolderScope)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="both">{strings.planner.folderScopeAll}</option>
                    <option value="notes">{strings.planner.folderScopeNotes}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {uiLang === "pt-BR" ? "Regra de Organização" : uiLang === "es" ? "Regla de Organización" : "Organization Rule"}
                  </label>
                  <select
                    value={folderMatchDraft}
                    onChange={(e) =>
                      setFolderMatchDraft(e.target.value as FolderMatchMode)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="manual_only">
                      {uiLang === "pt-BR"
                        ? "Manual (atribuir notas diretamente)"
                        : uiLang === "es"
                          ? "Manual (asignar notas directamente)"
                          : "Manual (assign notes directly)"}
                    </option>
                    <option value="any_tag">{strings.planner.folderMatchAny}</option>
                    <option value="all_tags">{strings.planner.folderMatchAll}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {uiLang === "pt-BR" ? "Cor da Pasta" : uiLang === "es" ? "Color" : "Folder Color"}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["sky", "bg-sky-600"],
                      ["emerald", "bg-emerald-600"],
                      ["amber", "bg-amber-500"],
                      ["indigo", "bg-indigo-600"],
                      ["violet", "bg-violet-600"],
                      ["rose", "bg-rose-600"],
                      ["slate", "bg-slate-600"],
                    ] as const
                  ).map(([token, bgClass]) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setFolderColorDraft(token)}
                      aria-label={token}
                      className={`h-6 w-6 rounded-full ${bgClass} cursor-pointer transition-transform ${
                        folderColorDraft === token
                          ? "ring-2 ring-offset-2 ring-sky-600 scale-110 dark:ring-offset-slate-900"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {folderMatchDraft !== "manual_only" && sqliteTags.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {uiLang === "pt-BR"
                      ? "Tags vinculadas automaticamente (opcional)"
                      : "Auto-matching Tags (optional)"}
                  </label>
                  <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                    {sqliteTags.map((t) => {
                      const picked = folderTagIdsDraft.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setFolderTagIdsDraft((prev) =>
                              prev.includes(t.id)
                                ? prev.filter((id) => id !== t.id)
                                : [...prev, t.id]
                            )
                          }
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                            picked
                              ? "border-sky-600 bg-sky-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          {t.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div>
                {editingFolderId && onDeleteSimilarityFolder && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteSimilarityFolder(editingFolderId);
                      if (selectedFolderId === editingFolderId) {
                        setSelectedFolderId("ALL");
                      }
                      setFolderModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{strings.tagsManager.deleteBtn}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {strings.register.cancel}
                </button>
                <button
                  type="submit"
                  disabled={folderSaving || !folderNameDraft.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
                >
                  {folderSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{strings.planner.saveFolderBtn}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={confirmBulkDelete}
        title={strings.collectionViews.bulkDelete}
        description={`${selectedNoteIds.size} study notes will be permanently deleted.`}
        danger
        confirmLabel={strings.collectionViews.bulkDelete}
        cancelLabel={strings.register.cancel}
        onConfirm={handleBulkDelete}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
