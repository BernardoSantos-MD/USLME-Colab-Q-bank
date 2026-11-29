import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Flag,
  FlaskConical,
  Volume2,
  VolumeX,
  Languages,
  EyeOff,
  Eye,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  Strikethrough,
  Check,
  X,
  Loader2,
  Lock,
  BookOpen,
  Lightbulb,
  Star,
  Share2,
  Pencil,
  RefreshCw,
  MessageSquareText,
  FileText,
  Download,
  BookmarkPlus,
  Smile,
  CheckCircle2,
  Flame,
  FileDown,
  Copy,
  NotebookPen,
} from "lucide-react";
import type {
  Block,
  BlockItem,
  ChatMessage,
  ContentEntityType,
  CustomPrompt,
  DifficultyFeedback,
  DraftRecord,
  ErrorReason,
  Flashcard,
  FlashcardDeck,
  FlashcardReleaseMode,
  NoteImageAttachment,
  PromptMode,
  TargetTranslationLanguage,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { LabValuesModal } from "./LabValuesModal";
import { FlashcardCreatorModal } from "./FlashcardCreatorModal";
import { ShareModal, type SharePayload } from "./ShareModal";
import { ResilientClinicalImage } from "./ClinicalImageLightbox";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { AutosaveStatusBadge } from "./DraftsDrawerModal";
import { useAutosaveDraft } from "../hooks/useAutosaveDraft";
import {
  blobToBase64,
  pickSupportedAudioRecorderMimeType,
  sanitizeAudioMimeType,
} from "../utils/sessionContinuity";
import {
  setActiveSpeechRate,
  speakWithGemini,
  stopAllSpeech,
} from "../utils/speech";
import { authFetch, getApiBearerToken } from "../services/googleAuth";
import {
  getCachedTranslation,
  setCachedTranslation,
} from "../utils/translationCache";
import { generateNoteReference } from "../utils/noteReference";

interface ExamSimulatorViewProps {
  block: Block;
  items: BlockItem[];
  prompts: CustomPrompt[];
  decks: FlashcardDeck[];
  strings: UIStrings;
  targetLang: TargetTranslationLanguage;
  isGoogleConnected: boolean;
  defaultReviewerName: string;
  initialIndex?: number;
  initialCommentDraft?: DraftRecord | null;
  autosaveEnabled?: boolean;
  defaultFlashcardReleaseMode?: FlashcardReleaseMode;
  onDraftsChanged?: () => void;
  onOpenReference?: (type: ContentEntityType, refOrId: string) => void;
  onIndexChange?: (index: number) => void;
  onRequestGoogleSignIn: () => void;
  onSubmitAnswer: (
    itemId: number,
    selectedOption: string,
    correctOption: string,
    timeSpentSec?: number
  ) => Promise<Flashcard[] | void>;
  onUpdateItemTime?: (itemId: number, timeSpentSec: number) => Promise<void>;
  onUseHint: (itemId: number) => Promise<void>;
  onSaveQuestionHint: (questionId: number, hint: string) => Promise<void>;
  onSaveQuestionReview: (
    questionId: number,
    rating: number,
    reviewComment: string,
    lastReviewedBy: string
  ) => Promise<void>;
  onSaveDifficultyFeedback: (
    questionId: number,
    difficultyFeedback: DifficultyFeedback
  ) => Promise<void>;
  onPinStudyNote: (input: {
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
  }) => Promise<void>;
  onToggleFlag: (itemId: number, questionId: number) => Promise<void>;
  onUpdateStrike: (itemId: number, struck: string[]) => Promise<void>;
  onUpdateElapsed: (blockId: number, elapsedSec: number) => Promise<void>;
  onCompleteBlock: (blockId: number) => Promise<void>;
  onUpdateNotesAndError: (
    questionId: number,
    notes: string,
    errorReason: ErrorReason,
    stemTranslated?: string,
    translatedLang?: string
  ) => Promise<void>;
  onLoadChat: (questionId: number) => Promise<ChatMessage[]>;
  onSendChatDb: (
    questionId: number,
    role: "user" | "assistant",
    content: string
  ) => Promise<ChatMessage>;
  onCreateFlashcard: (card: {
    deckId: number;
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
    unlockTrigger?: FlashcardReleaseMode;
    unlockOptionLetter?: string;
  }) => Promise<void>;
  onOpenPdfExport?: () => void;
  onExitBlock: () => void;
}

const ERROR_REASONS: ErrorReason[] = [
  "",
  "Falta de conhecimento",
  "Leitura apressada",
  "Barreira do idioma",
  "Troca na última hora",
  "Interpretação da pergunta",
];

function formatTimer(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const ExamSimulatorView: React.FC<ExamSimulatorViewProps> = ({
  block,
  items,
  prompts,
  decks,
  strings,
  targetLang,
  isGoogleConnected,
  defaultReviewerName,
  initialIndex = 0,
  initialCommentDraft = null,
  autosaveEnabled = true,
  defaultFlashcardReleaseMode = "immediate",
  onDraftsChanged,
  onOpenReference,
  onIndexChange,
  onRequestGoogleSignIn,
  onSubmitAnswer,
  onUpdateItemTime,
  onUseHint,
  onSaveQuestionHint,
  onSaveQuestionReview,
  onSaveDifficultyFeedback,
  onPinStudyNote,
  onToggleFlag,
  onUpdateStrike,
  onUpdateElapsed,
  onCompleteBlock,
  onUpdateNotesAndError,
  onLoadChat,
  onSendChatDb,
  onCreateFlashcard,
  onOpenPdfExport,
  onExitBlock,
}) => {
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)))
  );
  const [draftOption, setDraftOption] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(block.timeElapsedSec || 0);
  const [spoilerFree, setSpoilerFree] = useState(true);
  const [showLabs, setShowLabs] = useState(false);
  const [hintExpanded, setHintExpanded] = useState(false);
  const [generatingHint, setGeneratingHint] = useState(false);

  // Bilingual view, device translation cache (stem + options) & TTS state
  const [viewLang, setViewLang] = useState<"en" | "target">("en");
  const [cachedStemTranslation, setCachedStemTranslation] = useState("");
  const [cachedOptionTranslations, setCachedOptionTranslations] = useState<
    Record<string, string>
  >({});
  const [cachedIsEdited, setCachedIsEdited] = useState(false);
  const [editingTranslation, setEditingTranslation] = useState(false);
  const [translationEditDraft, setTranslationEditDraft] = useState("");
  const [optionEditDrafts, setOptionEditDrafts] = useState<
    Record<string, string>
  >({});
  const [translatingFull, setTranslatingFull] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Selection popover state
  const [selectionState, setSelectionState] = useState<{
    text: string;
    sourceType: Flashcard["sourceType"];
    top: number;
    left: number;
  } | null>(null);
  const [inlineTranslation, setInlineTranslation] = useState<{
    original: string;
    translation: string;
    clinicalNote: string;
    keyTerms: { en: string; translated: string }[];
  } | null>(null);
  const [translatingSelection, setTranslatingSelection] = useState(false);

  // Flashcard modal state
  const [flashcardModal, setFlashcardModal] = useState<{
    open: boolean;
    excerpt: string;
    sourceType: Flashcard["sourceType"];
    imageWebp: string | null;
    imageUrl?: string;
    imageCitation?: string;
  }>({ open: false, excerpt: "", sourceType: "question", imageWebp: null });

  // AI Tutor Chat state
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Bilingual Voice Recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<"transcribe" | "direct">("transcribe");
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceModeRef = useRef<"transcribe" | "direct">("transcribe");

  // Study Notes (available during study & after reveal), Revision Session & Feedback
  const [showStudyNotesPanel, setShowStudyNotesPanel] = useState(false);
  const [generatingStudyNote, setGeneratingStudyNote] = useState(false);
  const [pinnedNoteToast, setPinnedNoteToast] = useState(false);
  const [revisionSessionOpen, setRevisionSessionOpen] = useState(false);
  const [revisionOptionContext, setRevisionOptionContext] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [errorReasonDraft, setErrorReasonDraft] = useState<ErrorReason>("");
  const [notesSavedToast, setNotesSavedToast] = useState(false);
  const [difficultyDraft, setDifficultyDraft] = useState<DifficultyFeedback>("");
  const [ratingDraft, setRatingDraft] = useState<number>(0);
  const [reviewCommentDraft, setReviewCommentDraft] = useState("");
  const [reviewerDraft, setReviewerDraft] = useState("");
  const [reviewSavedToast, setReviewSavedToast] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [chatActionToast, setChatActionToast] = useState<string | null>(null);
  const [unlockedCardsBanner, setUnlockedCardsBanner] = useState<Flashcard[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const feedbackSectionRef = useRef<HTMLDivElement | null>(null);
  const studyNotesRef = useRef<HTMLDivElement | null>(null);
  const revisionPanelRef = useRef<HTMLDivElement | null>(null);
  const itemSecondsRef = useRef<number>(0);

  const currentItem = items[currentIndex];
  const question = currentItem?.question;

  const commentSerializedPayload = useMemo(
    () =>
      JSON.stringify({
        notesDraft,
        errorReasonDraft,
        reviewCommentDraft,
        ratingDraft,
      }),
    [notesDraft, errorReasonDraft, reviewCommentDraft, ratingDraft]
  );

  const hasDirtyCommentDraft = Boolean(
    question &&
      (notesDraft !== question.notes ||
        errorReasonDraft !== question.errorReason ||
        reviewCommentDraft !== (question.reviewComment || "") ||
        ratingDraft !== (question.rating || 0)) &&
      Boolean(
        notesDraft.trim() ||
          errorReasonDraft ||
          reviewCommentDraft.trim() ||
          ratingDraft > 0
      )
  );

  const commentAutosave = useAutosaveDraft({
    enabled: Boolean(autosaveEnabled && question),
    entityType: "comment",
    targetId: question?.id ?? null,
    initialDraftId:
      initialCommentDraft && question && initialCommentDraft.targetId === question.id
        ? initialCommentDraft.id
        : null,
    hasContent: hasDirtyCommentDraft,
    titlePreview: question ? question.clinicalSummary || question.title : "",
    serializedPayload: commentSerializedPayload,
    onDraftsChanged,
  });

  const showToast = (msg: string) => {
    setChatActionToast(msg);
    setTimeout(() => setChatActionToast(null), 2200);
  };

  const flushCurrentItemTime = async (targetItemId?: number) => {
    const id = targetItemId ?? currentItem?.id;
    if (!id || !onUpdateItemTime) return;
    await onUpdateItemTime(id, itemSecondsRef.current);
  };

  const navigateToIndex = (nextIdx: number) => {
    if (nextIdx === currentIndex) return;
    if (block.status === "in_progress" && currentItem) {
      void flushCurrentItemTime(currentItem.id);
    }
    setCurrentIndex(nextIdx);
  };

  useEffect(() => {
    if (!currentItem || !question) return;
    itemSecondsRef.current = currentItem.timeSpentSec || 0;
    setDraftOption(currentItem.selectedOption);
    setNotesDraft(question.notes);
    setErrorReasonDraft(question.errorReason);
    setDifficultyDraft(question.difficultyFeedback || "");
    setRatingDraft(question.rating || 0);
    setReviewCommentDraft(question.reviewComment || "");
    setReviewerDraft(question.lastReviewedBy || defaultReviewerName || "");
    setViewLang("en");
    setEditingTranslation(false);
    setTranslationError(null);
    setRevisionSessionOpen(false);
    setRevisionOptionContext(null);
    setShowFeedbackForm(false);
    setUnlockedCardsBanner([]);
    commentAutosave.resetBaseline(
      JSON.stringify({
        notesDraft: question.notes,
        errorReasonDraft: question.errorReason,
        reviewCommentDraft: question.reviewComment || "",
        ratingDraft: question.rating || 0,
      })
    );
    const cached = getCachedTranslation(question.id, targetLang);
    if (cached?.translation) {
      setCachedStemTranslation(cached.translation);
      setCachedOptionTranslations(cached.options || {});
      setCachedIsEdited(Boolean(cached.isEdited));
    } else if (
      question.stemTranslated.trim() &&
      question.translatedLang === targetLang
    ) {
      setCachedStemTranslation(question.stemTranslated);
      setCachedOptionTranslations({});
      setCachedIsEdited(false);
    } else {
      setCachedStemTranslation("");
      setCachedOptionTranslations({});
      setCachedIsEdited(false);
    }
    setHintExpanded(currentItem.hintUsed);
    setSelectionState(null);
    setInlineTranslation(null);
    setChatError(null);
    stopAllSpeech();
    setIsSpeaking(false);

    void onLoadChat(question.id).then((msgs) => setChatHistory(msgs));
  }, [currentIndex, currentItem?.id, targetLang]);

  useEffect(() => {
    if (!initialCommentDraft || !question) return;
    if (initialCommentDraft.targetId && initialCommentDraft.targetId !== question.id) {
      return;
    }
    try {
      const parsed = JSON.parse(initialCommentDraft.payloadJson) as {
        notesDraft?: string;
        errorReasonDraft?: ErrorReason;
        reviewCommentDraft?: string;
        ratingDraft?: number;
      };
      if (typeof parsed.notesDraft === "string") setNotesDraft(parsed.notesDraft);
      if (typeof parsed.errorReasonDraft === "string") {
        setErrorReasonDraft(parsed.errorReasonDraft);
      }
      if (typeof parsed.reviewCommentDraft === "string") {
        setReviewCommentDraft(parsed.reviewCommentDraft);
      }
      if (typeof parsed.ratingDraft === "number") {
        setRatingDraft(parsed.ratingDraft);
      }
      setShowStudyNotesPanel(true);
    } catch {
      // Ignore malformed comment draft payload
    }
  }, [initialCommentDraft?.id, question?.id]);

  useEffect(() => {
    setCurrentIndex(
      Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)))
    );
  }, [block.id]);

  useEffect(() => {
    onIndexChange?.(currentIndex);
  }, [block.id, currentIndex]);

  useEffect(() => {
    if (block.status !== "in_progress") return;
    const interval = setInterval(() => {
      itemSecondsRef.current += 1;
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next % 10 === 0) {
          void onUpdateElapsed(block.id, next);
          if (currentItem && onUpdateItemTime) {
            void onUpdateItemTime(currentItem.id, itemSecondsRef.current);
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [block.id, block.status, currentItem?.id]);

  useEffect(() => {
    return () => stopAllSpeech();
  }, []);

  if (!currentItem || !question) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-slate-600">Block is empty.</p>
        <button
          type="button"
          onClick={onExitBlock}
          className="mt-4 rounded-lg bg-sky-700 px-4 py-2 text-sm text-white cursor-pointer"
        >
          {strings.nav.blocks}
        </button>
      </div>
    );
  }

  const isRevealed =
    block.status === "completed" ||
    (block.mode === "tutor" && currentItem.selectedOption !== null);

  const isTimedLocked = block.mode === "timed" && block.status === "in_progress";

  const handleSelectOption = async (letter: string) => {
    setDraftOption(letter);
    if (isTimedLocked) {
      const unlocked = await onSubmitAnswer(
        currentItem.id,
        letter,
        question.correctOption,
        itemSecondsRef.current
      );
      if (Array.isArray(unlocked) && unlocked.length > 0) {
        setUnlockedCardsBanner(unlocked);
      }
    }
  };

  const handleConfirmTutor = async () => {
    if (!draftOption) return;
    const unlocked = await onSubmitAnswer(
      currentItem.id,
      draftOption,
      question.correctOption,
      itemSecondsRef.current
    );
    if (Array.isArray(unlocked) && unlocked.length > 0) {
      setUnlockedCardsBanner(unlocked);
    }
  };

  const handleToggleStrike = async (
    e: React.MouseEvent,
    letter: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const struck = currentItem.struckOptions.includes(letter)
      ? currentItem.struckOptions.filter((l) => l !== letter)
      : [...currentItem.struckOptions, letter];
    await onUpdateStrike(currentItem.id, struck);
  };

  const handleShowHint = async () => {
    setHintExpanded(true);
    if (!currentItem.hintUsed) {
      await onUseHint(currentItem.id);
    }
  };

  const handleGenerateHintAi = async () => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    setGeneratingHint(true);
    try {
      const res = await authFetch("/api/gemini/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stemEn: question.stemEn,
          labsText: question.labsText,
          preferredLang: targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate hint.");
      if (data.hint) {
        await onSaveQuestionHint(question.id, data.hint);
        if (!currentItem.hintUsed) {
          await onUseHint(currentItem.id);
        }
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Could not generate hint."
      );
    } finally {
      setGeneratingHint(false);
    }
  };

  const handleCaptureSelection = (sourceType: Flashcard["sourceType"]) => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (text.length < 2) {
      setSelectionState(null);
      return;
    }
    const range = sel?.getRangeAt(0);
    const rect = range?.getBoundingClientRect();
    if (!rect) return;
    setSelectionState({
      text,
      sourceType,
      top: Math.max(76, rect.top - 48),
      left: Math.min(window.innerWidth - 360, Math.max(16, rect.left)),
    });
  };

  const requestTranslationFromServer = async (
    text: string,
    context?: string,
    options?: { letter: string; text: string }[]
  ) => {
    const token = await getApiBearerToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch("/api/translate", {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        options,
        targetLang,
        context,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Translation failed.");
    return data as {
      translation: string;
      options?: Record<string, string>;
      clinicalNote?: string;
      keyTerms?: { en: string; translated: string }[];
      provider?: string;
    };
  };

  const fetchAndCacheFullTranslation = async () => {
    setTranslatingFull(true);
    setTranslationError(null);
    try {
      const data = await requestTranslationFromServer(
        question.stemEn,
        undefined,
        question.options.map((o) => ({ letter: o.letter, text: o.text }))
      );
      if (data.translation) {
        const optionMap = data.options || {};
        setCachedTranslation(question.id, targetLang, {
          translation: data.translation,
          options: optionMap,
          clinicalNote: data.clinicalNote,
          keyTerms: data.keyTerms,
          provider: data.provider,
          isEdited: false,
        });
        setCachedStemTranslation(data.translation);
        setCachedOptionTranslations(optionMap);
        setCachedIsEdited(false);
        setEditingTranslation(false);
        setViewLang("target");
      }
    } catch (err) {
      setTranslationError(
        err instanceof Error ? err.message : "Failed to translate vignette."
      );
    } finally {
      setTranslatingFull(false);
    }
  };

  const handleToggleTranslatedStem = async () => {
    setTranslationError(null);
    if (viewLang === "target") {
      setViewLang("en");
      return;
    }
    const hasAllOptionsCached = question.options.every((o) =>
      Boolean(cachedOptionTranslations[o.letter]?.trim())
    );
    if (cachedStemTranslation.trim() && hasAllOptionsCached) {
      setViewLang("target");
      return;
    }
    await fetchAndCacheFullTranslation();
  };

  const handleSaveEditedTranslation = () => {
    const clean = translationEditDraft.trim();
    if (!clean) return;
    setCachedTranslation(question.id, targetLang, {
      translation: clean,
      options: optionEditDrafts,
      isEdited: true,
    });
    setCachedStemTranslation(clean);
    setCachedOptionTranslations(optionEditDrafts);
    setCachedIsEdited(true);
    setEditingTranslation(false);
  };

  const handleTranslateSelection = async () => {
    if (!selectionState) return;
    const excerpt = selectionState.text;
    setSelectionState(null);
    setTranslatingSelection(true);
    setTranslationError(null);
    try {
      const data = await requestTranslationFromServer(excerpt, question.stemEn);
      setInlineTranslation({
        original: excerpt,
        translation: data.translation || "",
        clinicalNote: data.clinicalNote || "",
        keyTerms: data.keyTerms || [],
      });
    } catch (err) {
      setTranslationError(
        err instanceof Error ? err.message : "Failed to translate excerpt."
      );
    } finally {
      setTranslatingSelection(false);
    }
  };

  const handleSpeak = (text: string, lang: string) => {
    if (isSpeaking) {
      stopAllSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    void speakWithGemini(text, lang, speechRate, () => setIsSpeaking(false));
  };

  const handleSendChat = async (
    customPrompt?: string,
    mode: PromptMode = "general",
    selectedExcerpt?: string
  ) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    const promptText = (customPrompt ?? chatInput).trim();
    if (!promptText || chatLoading) return;
    if (!customPrompt) setChatInput("");
    setChatError(null);
    setChatLoading(true);

    try {
      const savedUser = await onSendChatDb(question.id, "user", promptText);
      const updatedHist = [...chatHistory, savedUser];
      setChatHistory(updatedHist);

      const res = await authFetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: {
            title: question.title,
            clinicalSummary: question.clinicalSummary,
            step: question.step,
            stemEn: question.stemEn,
            stemTranslated: question.stemTranslated,
            translatedLang: question.translatedLang,
            labsText: question.labsText,
            options: question.options,
            correctOption: question.correctOption,
            selectedOption: currentItem.selectedOption,
            hint: question.hint,
            explanation: question.explanation,
            notes: notesDraft || question.notes,
            errorReason: errorReasonDraft || question.errorReason,
            tags: question.tags.map((t) => t.name),
            sourceUrl: question.sourceUrl,
            reviewComment: question.reviewComment,
            difficultyFeedback: question.difficultyFeedback,
            clinicalImageWebp: question.clinicalImageWebp,
            imageUrl: question.imageUrl,
            imageCitation: question.imageCitation,
            isRevealed,
          },
          history: updatedHist.slice(0, -1).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          message: promptText,
          mode,
          selectedText: selectedExcerpt,
          preferredLang: targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gemini Tutor error.");
      }

      const savedAi = await onSendChatDb(
        question.id,
        "assistant",
        data.reply || "No response."
      );
      setChatHistory((prev) => [...prev, savedAi]);
      setTimeout(
        () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }),
        50
      );
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Failed to reach Gemini."
      );
    } finally {
      setChatLoading(false);
    }
  };

  const toggleVoiceRecording = async (mode: "transcribe" | "direct" = "transcribe") => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    voiceModeRef.current = mode;
    setRecordingMode(mode);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = pickSupportedAudioRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const finalMime = sanitizeAudioMimeType(recorder.mimeType || preferredMime);
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        if (blob.size === 0) {
          setChatError("No audio captured. Please try again.");
          return;
        }
        setTranscribingVoice(true);
        setChatError(null);
        try {
          const base64 = await blobToBase64(blob);
          if (!base64) throw new Error("Could not encode recorded audio.");

          if (voiceModeRef.current === "direct") {
            const voiceLabel = chatInput.trim() || "Voice message";
            if (chatInput.trim()) setChatInput("");
            const savedUser = await onSendChatDb(question.id, "user", `[Voice] ${voiceLabel}`);
            const updatedHist = [...chatHistory, savedUser];
            setChatHistory(updatedHist);

            const res = await authFetch("/api/gemini/chat", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                question: {
                  title: question.title,
                  clinicalSummary: question.clinicalSummary,
                  step: question.step,
                  stemEn: question.stemEn,
                  stemTranslated: question.stemTranslated,
                  translatedLang: question.translatedLang,
                  labsText: question.labsText,
                  options: question.options,
                  correctOption: question.correctOption,
                  selectedOption: currentItem.selectedOption,
                  hint: question.hint,
                  explanation: question.explanation,
                  notes: notesDraft || question.notes,
                  errorReason: errorReasonDraft || question.errorReason,
                  tags: question.tags.map((t) => t.name),
                  sourceUrl: question.sourceUrl,
                  reviewComment: question.reviewComment,
                  difficultyFeedback: question.difficultyFeedback,
                  clinicalImageWebp: question.clinicalImageWebp,
                  imageUrl: question.imageUrl,
                  imageCitation: question.imageCitation,
                  isRevealed,
                },
                history: updatedHist.slice(0, -1).map((m) => ({
                  role: m.role,
                  content: m.content,
                })),
                message: chatInput.trim() || undefined,
                audioBase64: base64,
                audioMimeType: finalMime,
                mode: "general",
                preferredLang: targetLang,
              }),
            });
            const rawText = await res.text();
            let data: { reply?: string; error?: string } = {};
            try {
              data = rawText ? (JSON.parse(rawText) as { reply?: string; error?: string }) : {};
            } catch {
              data = {};
            }
            if (!res.ok) throw new Error(data.error || "Gemini Tutor voice chat error.");
            const savedAi = await onSendChatDb(
              question.id,
              "assistant",
              data.reply || "No response."
            );
            setChatHistory((prev) => [...prev, savedAi]);
            setTimeout(
              () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }),
              50
            );
          } else {
            const res = await authFetch("/api/gemini/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: finalMime,
              }),
            });
            const rawText = await res.text();
            let data: { transcript?: string; error?: string } = {};
            try {
              data = rawText ? (JSON.parse(rawText) as { transcript?: string; error?: string }) : {};
            } catch {
              data = {};
            }
            if (!res.ok) throw new Error(data.error || "Transcription failed.");
            if (data.transcript) {
              setChatInput((prev) =>
                prev ? `${prev} ${data.transcript}` : data.transcript!
              );
            }
          }
        } catch (err) {
          setChatError(
            err instanceof Error
              ? err.message
              : "Could not process recorded audio."
          );
        } finally {
          setTranscribingVoice(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setChatError(
        err instanceof Error && err.message
          ? err.message
          : "Microphone permission denied or unavailable."
      );
    }
  };

  const handleSaveNotes = async () => {
    await onUpdateNotesAndError(
      question.id,
      notesDraft,
      errorReasonDraft
    );
    await commentAutosave.clearCurrentDraft();
    setNotesSavedToast(true);
    setTimeout(() => setNotesSavedToast(false), 2000);
  };

  const handleInsertStudyTemplate = () => {
    const template = `## ${question.clinicalSummary || question.title}
### Core Concept / Diagnosis
- 

### Key Vignette Clues
- 

### Mechanism & Option Traps
- `;
    setNotesDraft((prev) => (prev.trim() ? `${prev.trim()}\n\n${template}` : template));
  };

  const handleGenerateStudyNoteAi = async () => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    setGeneratingStudyNote(true);
    try {
      const res = await authFetch("/api/gemini/study-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: question.title,
          stemEn: question.stemEn,
          explanation: question.explanation,
          options: question.options,
          correctOption: isRevealed ? question.correctOption : undefined,
          preferredLang: targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate study note.");
      if (data.note) {
        setNotesDraft((prev) => (prev.trim() ? `${prev.trim()}\n\n${data.note}` : data.note));
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Could not generate study note.");
    } finally {
      setGeneratingStudyNote(false);
    }
  };

  const handleExportSingleNoteMd = () => {
    const content = notesDraft.trim() || question.notes.trim();
    if (!content) return;
    const md = `# ${question.title}\n_${question.step}${
      question.tags.length ? ` · ${question.tags.map((t) => t.name).join(", ")}` : ""
    }_\n\n${content}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${question.title.replace(/[^a-z0-9-_]+/gi, "_")}_note.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async (text: string, toastLabel?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(toastLabel || strings.media.copiedTextToast);
    } catch {
      showToast(strings.media.copiedTextToast);
    }
  };

  const buildChatMarkdown = (messages: ChatMessage[]) => {
    const header = `## ${question.clinicalSummary || question.title}\n_${question.step}${
      question.tags.length ? ` · ${question.tags.map((t) => t.name).join(", ")}` : ""
    }_\n`;
    const body = messages
      .map((m) => {
        const who = m.role === "user" ? "Student" : "Gemini Tutor";
        return `### ${who}\n${m.content}`;
      })
      .join("\n\n---\n\n");
    return `${header}\n${body}`.trim();
  };

  const handleSaveTextAsStudyNote = async (
    contentText: string,
    customTitle?: string
  ) => {
    if (!contentText.trim()) return;
    const primaryTag = question.tags[0]?.name || question.step;
    const refCode = generateNoteReference({ tag: primaryTag });
    const hasImg = Boolean(question.clinicalImageWebp || question.imageUrl);
    await onPinStudyNote({
      questionId: question.id,
      referenceCode: refCode,
      title:
        customTitle ||
        `${question.clinicalSummary || question.title} · Tutor Note`,
      content: contentText.trim(),
      step: question.step,
      tagsText: question.tags.map((t) => t.name).join(", "),
      imageWebp: question.clinicalImageWebp,
      imageUrl: question.imageUrl,
      imageCitation: question.imageCitation,
      images: hasImg
        ? [
            {
              imageWebp: question.clinicalImageWebp,
              imageUrl: question.imageUrl,
              imageCitation: question.imageCitation,
            },
          ]
        : [],
    });
    showToast(strings.simulator.savedToNotesToast || "Saved to Study Notes");
  };

  const handlePinToNotesLibrary = async () => {
    const content = notesDraft.trim();
    if (!content) return;
    await onUpdateNotesAndError(question.id, notesDraft, errorReasonDraft);
    const primaryTag = question.tags[0]?.name || question.step;
    const hasImg = Boolean(question.clinicalImageWebp || question.imageUrl);
    await onPinStudyNote({
      questionId: question.id,
      referenceCode: generateNoteReference({ tag: primaryTag }),
      title: question.clinicalSummary || question.title,
      content,
      step: question.step,
      tagsText: question.tags.map((t) => t.name).join(", "),
      imageWebp: question.clinicalImageWebp,
      imageUrl: question.imageUrl,
      imageCitation: question.imageCitation,
      images: hasImg
        ? [
            {
              imageWebp: question.clinicalImageWebp,
              imageUrl: question.imageUrl,
              imageCitation: question.imageCitation,
            },
          ]
        : [],
    });
    setPinnedNoteToast(true);
    setTimeout(() => setPinnedNoteToast(false), 2200);
  };

  const handleOpenRevisionSession = (optionLetter?: string) => {
    setRevisionOptionContext(optionLetter || null);
    setRevisionSessionOpen(true);
    setTimeout(() => {
      revisionPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const handleOpenFeedbackSection = () => {
    setShowFeedbackForm(true);
    setTimeout(() => {
      feedbackSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const handleSelectDifficulty = async (level: DifficultyFeedback) => {
    const next = difficultyDraft === level ? "" : level;
    setDifficultyDraft(next);
    await onSaveDifficultyFeedback(question.id, next);
  };

  const handleSaveReview = async () => {
    await onSaveQuestionReview(
      question.id,
      ratingDraft,
      reviewCommentDraft,
      reviewerDraft || defaultReviewerName || "Anonymous Reviewer"
    );
    await commentAutosave.clearCurrentDraft();
    setReviewSavedToast(true);
    setTimeout(() => setReviewSavedToast(false), 2000);
  };

  const remainingTime = Math.max(0, block.timeLimitSec - elapsedSec);

  return (
    <div className="min-h-[calc(100vh-61px)] bg-slate-50 dark:bg-slate-950">
      {/* Exam Top Control Strip */}
      <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await flushCurrentItemTime();
                await onUpdateElapsed(block.id, elapsedSec);
                onExitBlock();
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
            >
              {strings.simulator.exitPause}
            </button>

            <span className="font-mono text-sm font-bold text-sky-700 tabular-nums dark:text-sky-400">
              Item {currentItem.position} of {block.totalQuestions}
            </span>

            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
              |
            </span>

            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
              {question.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
              {block.mode === "timed"
                ? formatTimer(remainingTime)
                : formatTimer(elapsedSec)}
            </span>

            <button
              type="button"
              onClick={() => onToggleFlag(currentItem.id, question.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                currentItem.isFlagged
                  ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  : "border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {currentItem.isFlagged
                ? strings.simulator.marked
                : strings.simulator.mark}
            </button>

            <button
              type="button"
              onClick={() => setShowLabs(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {strings.simulator.labValues}
            </button>

            <button
              type="button"
              onClick={() => setSpoilerFree((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                spoilerFree
                  ? "border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
                  : "border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              {spoilerFree ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              {strings.simulator.spoilerFree}
            </button>

            {onOpenPdfExport && (
              <button
                type="button"
                onClick={onOpenPdfExport}
                title={strings.pdfExport.exportBtn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {strings.pdfExport.exportBtn}
                </span>
                <span className="sm:hidden">
                  {strings.pdfExport.exportBtnShort}
                </span>
              </button>
            )}

            {block.status === "in_progress" && (
              <button
                type="button"
                onClick={async () => {
                  await flushCurrentItemTime();
                  await onUpdateElapsed(block.id, elapsedSec);
                  await onCompleteBlock(block.id);
                }}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                {strings.simulator.finishBlock}
              </button>
            )}
          </div>
        </div>

        {/* Question Navigator Strip */}
        <div className="mx-auto mt-3 flex max-w-[1440px] flex-wrap items-center gap-1.5">
          {items.map((it, idx) => {
            const active = idx === currentIndex;
            let colorClass =
              "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400";
            if (
              block.status === "completed" ||
              (block.mode === "tutor" && it.selectedOption)
            ) {
              if (it.isCorrect === 1) {
                colorClass =
                  "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300";
              } else if (it.isCorrect === 0) {
                colorClass =
                  "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300";
              }
            } else if (it.selectedOption) {
              colorClass =
                "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300";
            }

            return (
              <button
                key={it.id}
                type="button"
                onClick={() => navigateToIndex(idx)}
                className={`relative flex h-8 min-w-[32px] items-center justify-center rounded-md border px-2 font-mono text-xs font-semibold tabular-nums cursor-pointer ${colorClass} ${
                  active
                    ? "ring-2 ring-sky-600 ring-offset-1 dark:ring-offset-slate-900"
                    : ""
                }`}
              >
                {it.position}
                {it.isFlagged && (
                  <span
                    aria-label="Flagged"
                    className="ml-1 text-[10px] text-amber-600 dark:text-amber-400"
                  >
                    ⚑
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Selection Toolbar */}
      {selectionState && (
        <div
          style={{ top: selectionState.top, left: selectionState.left }}
          className="fixed z-40 flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-900 p-1.5 text-white shadow-xl dark:border-slate-700"
        >
          {!isTimedLocked && (
            <button
              type="button"
              onClick={handleTranslateSelection}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium hover:bg-slate-800 cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              {strings.simulator.translateSelection}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const t = selectionState.text;
              setSelectionState(null);
              void handleSpeak(
                t,
                viewLang === "en" ? "en-US" : targetLang
              );
            }}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium hover:bg-slate-800 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            {strings.simulator.listen}
          </button>
          {!isTimedLocked && (
            <button
              type="button"
              onClick={() => {
                const { text } = selectionState;
                setSelectionState(null);
                void handleSendChat(
                  `Explain this excerpt in the clinical context of the question: "${text}"`,
                  "general",
                  text
                );
              }}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium hover:bg-slate-800 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {strings.simulator.askGemini}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const t = selectionState.text;
              setSelectionState(null);
              void handleCopyText(t, strings.media.copiedTextToast);
            }}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5 text-slate-300" />
            {strings.media.copyTextBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              const { text } = selectionState;
              setSelectionState(null);
              void handleSaveTextAsStudyNote(
                text,
                `${question.clinicalSummary || question.title} · Excerpt`
              );
            }}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
          >
            <NotebookPen className="h-3.5 w-3.5" />
            {strings.simulator.saveExcerptNote}
          </button>
          <button
            type="button"
            onClick={() => {
              const { text, sourceType } = selectionState;
              setSelectionState(null);
              setFlashcardModal({
                open: true,
                excerpt: text,
                sourceType,
                imageWebp: question.clinicalImageWebp,
                imageUrl: question.imageUrl,
                imageCitation: question.imageCitation,
              });
            }}
            className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold hover:bg-sky-500 cursor-pointer whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5" />
            {strings.simulator.createFlashcard}
          </button>
          <button
            type="button"
            onClick={() => setSelectionState(null)}
            className="rounded-md p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="mx-auto grid max-w-[1440px] gap-6 px-3 py-5 sm:px-8 sm:py-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
            {/* Bilingual Audio, Hint & Language Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{question.step}</span>
                {(!spoilerFree || isRevealed) && question.tags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {question.tags.map((t) => t.name).join(", ")}
                    </span>
                  </>
                )}
                {currentItem.hintUsed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                      <Lightbulb className="h-3 w-3" />
                      {strings.simulator.hintUsedBadge}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isTimedLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowStudyNotesPanel((v) => !v);
                      setTimeout(() => {
                        studyNotesRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "nearest",
                        });
                      }, 60);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      showStudyNotesPanel || notesDraft.trim()
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {strings.simulator.studyNotesBtn}
                  </button>
                )}

                {!isTimedLocked && (
                  <button
                    type="button"
                    onClick={() => void handleShowHint()}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      currentItem.hintUsed
                        ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {currentItem.hintUsed
                      ? strings.simulator.hintUsedBadge
                      : strings.simulator.hintBtn}
                  </button>
                )}

                {!isTimedLocked && (
                  <button
                    type="button"
                    onClick={handleToggleTranslatedStem}
                    disabled={translatingFull}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      viewLang === "target"
                        ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {translatingFull ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Languages className="h-3.5 w-3.5" />
                    )}
                    {viewLang === "target"
                      ? strings.simulator.originalEnBtn
                      : `${strings.simulator.translateBtn} (${targetLang})`}
                  </button>
                )}

                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeak(
                        viewLang === "target" && cachedStemTranslation
                          ? cachedStemTranslation
                          : question.stemEn,
                        viewLang === "target" ? targetLang : "en-US"
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {isSpeaking ? (
                      <VolumeX className="h-3.5 w-3.5 text-red-600" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                    )}
                    {isSpeaking
                      ? strings.simulator.stopAudio
                      : strings.simulator.listen}
                  </button>
                  <select
                    aria-label="Speech rate"
                    value={speechRate}
                    onChange={(e) => {
                      const nextRate = Number(e.target.value);
                      setSpeechRate(nextRate);
                      setActiveSpeechRate(nextRate);
                    }}
                    className="border-l border-slate-200 bg-transparent px-1.5 py-1.5 font-mono text-[11px] text-slate-600 focus:outline-none dark:border-slate-700 dark:text-slate-400"
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={0.85}>0.85x</option>
                    <option value={1}>1x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={1.8}>1.8x</option>
                    <option value={2}>2x</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSharePayload({ kind: "question", question })
                  }
                  title={strings.simulator.shareQuestion}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{strings.bank.share}</span>
                </button>
              </div>
            </div>

            {translationError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {translationError}
              </div>
            )}

            {/* Revealed Question Hint Box */}
            {hintExpanded && !isTimedLocked && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs dark:border-amber-900/60 dark:bg-amber-950/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {strings.simulator.hintUsedBadge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHintExpanded(false)}
                    className="text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {question.hint ? (
                  <p className="leading-relaxed text-amber-950 dark:text-amber-100">
                    {question.hint}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-amber-900 dark:text-amber-200">
                      {strings.simulator.noHintSaved}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleGenerateHintAi()}
                      disabled={generatingHint}
                      className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                    >
                      {generatingHint && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {isGoogleConnected
                        ? strings.simulator.generateHintAi
                        : strings.auth.switchGoogle}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Inline Translation Popover Card */}
            {(translatingSelection || inlineTranslation) && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-4 text-xs dark:border-sky-900 dark:bg-sky-950/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-900 dark:text-sky-200">
                    Bilingual Medical Translation ({targetLang})
                  </span>
                  <button
                    type="button"
                    onClick={() => setInlineTranslation(null)}
                    className="text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {translatingSelection ? (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Translating clinical excerpt...
                  </div>
                ) : (
                  inlineTranslation && (
                    <>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {inlineTranslation.translation}
                      </p>
                      {inlineTranslation.clinicalNote && (
                        <p className="text-slate-700 dark:text-slate-300">
                          {inlineTranslation.clinicalNote}
                        </p>
                      )}
                      {inlineTranslation.keyTerms.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-600 dark:text-slate-400">
                          {inlineTranslation.keyTerms.map((kt, i) => (
                            <span key={i}>
                              <strong>{kt.en}</strong> = {kt.translated}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setFlashcardModal({
                              open: true,
                              excerpt: `${inlineTranslation.original} — ${inlineTranslation.translation}`,
                              sourceType: "question",
                              imageWebp: null,
                            })
                          }
                          className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                        >
                          + {strings.simulator.createFlashcard}
                        </button>
                      </div>
                    </>
                  )
                )}
              </div>
            )}

            {/* Clinical Vignette (English or Device-Cached Editable Translation) */}
            {viewLang === "target" && cachedStemTranslation && !isTimedLocked ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200/80 bg-sky-50/50 px-3 py-1.5 text-[11px] dark:border-sky-900/50 dark:bg-sky-950/30">
                  <span className="font-medium text-sky-900 dark:text-sky-300">
                    {strings.simulator.cachedLocalBadge} ({targetLang})
                    {cachedIsEdited ? " · Edited" : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTranslationEditDraft(cachedStemTranslation);
                        const initOpts: Record<string, string> = {};
                        for (const o of question.options) {
                          initOpts[o.letter] =
                            cachedOptionTranslations[o.letter] || o.text;
                        }
                        setOptionEditDrafts(initOpts);
                        setEditingTranslation((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                    >
                      <Pencil className="h-3 w-3" />
                      {strings.simulator.editTranslation}
                    </button>
                    <button
                      type="button"
                      disabled={translatingFull}
                      onClick={() => void fetchAndCacheFullTranslation()}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline disabled:opacity-50 cursor-pointer dark:text-slate-300"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${translatingFull ? "animate-spin" : ""}`}
                      />
                      {strings.simulator.regenerateTranslation}
                    </button>
                  </div>
                </div>

                {editingTranslation ? (
                  <div className="space-y-3">
                    <textarea
                      rows={5}
                      value={translationEditDraft}
                      onChange={(e) => setTranslationEditDraft(e.target.value)}
                      className="w-full rounded-lg border border-sky-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-sky-600 focus:outline-none dark:border-sky-800 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <div className="space-y-1.5">
                      {question.options.map((opt) => (
                        <div key={opt.letter} className="flex items-center gap-2">
                          <span className="w-6 text-center font-mono text-xs font-bold text-slate-600 dark:text-slate-400">
                            {opt.letter}
                          </span>
                          <input
                            type="text"
                            value={optionEditDrafts[opt.letter] ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setOptionEditDrafts((prev) => ({
                                ...prev,
                                [opt.letter]: val,
                              }));
                            }}
                            className="flex-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-sky-900 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTranslation(false)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                      >
                        {strings.register.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEditedTranslation}
                        className="rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                      >
                        {strings.simulator.saveTranslation}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onMouseUp={() => handleCaptureSelection("question")}
                    className="max-w-[72ch] text-[15px] leading-[1.7] text-slate-800 dark:text-slate-200 select-text"
                  >
                    {cachedStemTranslation}
                  </div>
                )}
              </div>
            ) : (
              <div
                onMouseUp={() => handleCaptureSelection("question")}
                className="max-w-[72ch] text-[15px] leading-[1.7] text-slate-800 dark:text-slate-200 select-text"
              >
                {question.stemEn}
              </div>
            )}

            {question.labsText && (
              <div
                onMouseUp={() => handleCaptureSelection("question")}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 overflow-x-auto dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="mb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Labs & Vitals
                </div>
                <pre className="font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap dark:text-slate-200">
                  {question.labsText}
                </pre>
              </div>
            )}

            {(question.clinicalImageWebp || question.imageUrl) && (
              <div className="space-y-2">
                <ResilientClinicalImage
                  imageWebp={question.clinicalImageWebp}
                  imageUrl={question.imageUrl}
                  imageCitation={question.imageCitation}
                  alt="Clinical vignette figure"
                  maxHeightClass="max-h-72"
                  strings={strings.media}
                />
                <button
                  type="button"
                  onClick={() =>
                    setFlashcardModal({
                      open: true,
                      excerpt:
                        question.clinicalSummary ||
                        "Identify key clinical finding in this figure",
                      sourceType: "image",
                      imageWebp: question.clinicalImageWebp,
                      imageUrl: question.imageUrl,
                      imageCitation: question.imageCitation,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {strings.simulator.createFlashcard}
                </button>
              </div>
            )}

            {/* Interactive Options A-E (Supports Translated Mode) */}
            <div className="space-y-2.5 pt-2">
              {question.options.map((opt) => {
                const isSelected =
                  (isTimedLocked ? currentItem.selectedOption : draftOption) ===
                  opt.letter;
                const isStruck = currentItem.struckOptions.includes(opt.letter);
                const isCorrectOpt = opt.letter === question.correctOption;
                const displayOptText =
                  viewLang === "target" &&
                  !isTimedLocked &&
                  cachedOptionTranslations[opt.letter]
                    ? cachedOptionTranslations[opt.letter]
                    : opt.text;

                let borderStyle =
                  "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700";

                if (isRevealed) {
                  if (isCorrectOpt) {
                    borderStyle =
                      "border-emerald-500 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/40";
                  } else if (isSelected && !isCorrectOpt) {
                    borderStyle =
                      "border-red-400 bg-red-50/70 dark:border-red-800 dark:bg-red-950/40";
                  }
                } else if (isSelected) {
                  borderStyle =
                    "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600 dark:border-sky-500 dark:bg-sky-950/40";
                }

                return (
                  <div
                    key={opt.letter}
                    onContextMenu={(e) => handleToggleStrike(e, opt.letter)}
                    className={`group flex items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors ${borderStyle}`}
                  >
                    <button
                      type="button"
                      disabled={isRevealed}
                      onClick={() => handleSelectOption(opt.letter)}
                      className="flex flex-1 items-start gap-3 text-left cursor-pointer disabled:cursor-default"
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                          isRevealed && isCorrectOpt
                            ? "bg-emerald-600 text-white"
                            : isRevealed && isSelected && !isCorrectOpt
                              ? "bg-red-600 text-white"
                              : isSelected
                                ? "bg-sky-700 text-white"
                                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {isRevealed && isCorrectOpt ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          opt.letter
                        )}
                      </span>
                      <span
                        onMouseUp={() => handleCaptureSelection("question")}
                        className={`text-sm leading-relaxed ${
                          isStruck
                            ? "line-through text-slate-400 dark:text-slate-600"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {displayOptText}
                      </span>
                    </button>

                    {!isRevealed && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleStrike(e, opt.letter)}
                        title="Strike out option"
                        className={`rounded p-1.5 transition-opacity cursor-pointer ${
                          isStruck
                            ? "text-slate-700 opacity-100 dark:text-slate-300"
                            : "text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <Strikethrough className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => navigateToIndex(Math.max(0, currentIndex - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                <ChevronLeft className="h-4 w-4" />
                {strings.simulator.previous}
              </button>

              <div className="flex items-center gap-2">
                {block.mode === "tutor" && !isRevealed && (
                  <button
                    type="button"
                    disabled={!draftOption}
                    onClick={handleConfirmTutor}
                    className="rounded-lg bg-sky-700 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
                  >
                    {strings.simulator.confirmAnswer}
                  </button>
                )}

                <button
                  type="button"
                  disabled={currentIndex === items.length - 1}
                  onClick={() =>
                    navigateToIndex(Math.min(items.length - 1, currentIndex + 1))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                >
                  {strings.simulator.next}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isRevealed && !isTimedLocked && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenRevisionSession()}
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                >
                  <MessageSquareText className="h-4 w-4" />
                  {strings.simulator.startRevisionSession}
                </button>
              </div>
            )}
          </div>

          {/* Interactive Revision Session Panel (Anonymous + Google Mode) */}
          {revisionSessionOpen && !isTimedLocked && (
            <div
              ref={revisionPanelRef}
              className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900/60 dark:bg-sky-950/30 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                  <h3 className="font-display text-xs font-bold text-slate-900 dark:text-slate-100">
                    {strings.simulator.startRevisionSession}
                    {revisionOptionContext ? ` (${revisionOptionContext})` : ""}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRevisionSessionOpen(false)}
                  className="text-slate-500 hover:text-slate-900 cursor-pointer dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetOpt = revisionOptionContext
                      ? question.options.find(
                          (o) => o.letter === revisionOptionContext
                        )
                      : null;
                    const excerpt = targetOpt
                      ? `${targetOpt.letter}) ${targetOpt.text}${
                          targetOpt.explanation ? ` — ${targetOpt.explanation}` : ""
                        }`
                      : question.clinicalSummary || question.stemEn.slice(0, 260);
                    setFlashcardModal({
                      open: true,
                      excerpt,
                      sourceType: "question",
                      imageWebp: question.clinicalImageWebp,
                      imageUrl: question.imageUrl,
                      imageCitation: question.imageCitation,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {strings.simulator.createFlashcard}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowStudyNotesPanel(true);
                    if (!notesDraft.trim()) {
                      handleInsertStudyTemplate();
                    }
                    setTimeout(() => {
                      studyNotesRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "nearest",
                      });
                    }, 60);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {strings.simulator.studyNotesBtn}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const optText = revisionOptionContext
                      ? question.options.find(
                          (o) => o.letter === revisionOptionContext
                        )?.text
                      : "";
                    const prompt = revisionOptionContext
                      ? `Let's do a focused USMLE revision session on option ${revisionOptionContext} ("${optText}"). Walk me through the pathophysiology and why it is ${
                          revisionOptionContext === question.correctOption && isRevealed
                            ? "correct"
                            : "key to evaluate"
                        } in this vignette.`
                      : "Start a guided high-yield USMLE revision session for this question: summarize the core concepts, clinical clues, and classic exam pitfalls.";
                    void handleSendChat(prompt, "concepts");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isGoogleConnected
                    ? strings.simulator.askGemini
                    : strings.auth.switchGoogle}
                </button>
              </div>
            </div>
          )}

          {/* Study Notes Panel — Accessible DURING study (and after reveal) in Anonymous & Google Mode */}
          {showStudyNotesPanel && !isTimedLocked && (
            <div
              ref={studyNotesRef}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {strings.simulator.studyNotesTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStudyNotesPanel(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleInsertStudyTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {strings.simulator.insertTemplate}
                </button>

                <button
                  type="button"
                  disabled={generatingStudyNote}
                  onClick={() => void handleGenerateStudyNoteAi()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                >
                  {generatingStudyNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {isGoogleConnected
                    ? strings.simulator.generateNoteAi
                    : strings.auth.switchGoogle}
                </button>

                {notesDraft.trim() && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportSingleNoteMd}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {strings.simulator.exportNoteMd}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSharePayload({
                          kind: "note",
                          question,
                          noteText: notesDraft,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      {strings.simulator.shareNote}
                    </button>
                  </>
                )}
              </div>

              <textarea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                onMouseUp={() => handleCaptureSelection("notes")}
                placeholder={strings.simulator.notesLabel}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <AutosaveStatusBadge
                  enabled={autosaveEnabled}
                  state={commentAutosave.status}
                  lastSavedAt={commentAutosave.lastSavedAt}
                  strings={strings.drafts}
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {notesSavedToast && (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {strings.simulator.savedToast}
                    </span>
                  )}
                  {pinnedNoteToast && (
                    <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                      Pinned to Study Notes
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!notesDraft.trim()}
                    onClick={() => void handlePinToNotesLibrary()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    {strings.simulator.saveToNotesLibrary}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveNotes()}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    {strings.simulator.saveNote}
                  </button>
                </div>
              </div>
            </div>
          )}

          {unlockedCardsBanner.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <div className="flex items-center gap-2 font-semibold">
                <Layers className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {strings.flashcardRules.unlockedToastPrefix}{" "}
                  <span className="font-mono tabular-nums">
                    ({unlockedCardsBanner.length})
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUnlockedCardsBanner([])}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer dark:text-emerald-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isRevealed && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
              {/* Hint Used Banner (Matches reference screenshot) */}
              {currentItem.hintUsed && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-sm font-medium text-slate-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                  <span>{strings.simulator.hintUsedBadge}</span>
                  <Check className="h-4 w-4 text-slate-700 dark:text-amber-300" />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {strings.simulator.explanationTitle}
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    currentItem.isCorrect === 1
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {currentItem.isCorrect === 1 ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                  {currentItem.isCorrect === 1
                    ? strings.simulator.correctBanner
                    : `${strings.simulator.officialAnswerPrefix} ${question.correctOption}`}
                </span>
              </div>

              {question.clinicalSummary && (
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {question.clinicalSummary}
                </p>
              )}

              {question.explanation && (
                <div
                  onMouseUp={() => handleCaptureSelection("question")}
                  className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 select-text"
                >
                  {question.explanation}
                </div>
              )}

              {/* Per-Option Explanations (Right & Wrong Cards per Reference Screenshots) */}
              <div className="space-y-3">
                {question.options.map((opt) => {
                  const isCorrectOpt = opt.letter === question.correctOption;
                  const isUserSelected =
                    currentItem.selectedOption === opt.letter;
                  const displayOptText =
                    viewLang === "target" &&
                    cachedOptionTranslations[opt.letter]
                      ? cachedOptionTranslations[opt.letter]
                      : opt.text;

                  return (
                    <div
                      key={opt.letter}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        isCorrectOpt
                          ? "border-emerald-500 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/35"
                          : isUserSelected
                            ? "border-red-500 bg-red-50/80 dark:border-red-700 dark:bg-red-950/40"
                            : "border-red-300/80 bg-red-50/45 dark:border-red-900/60 dark:bg-red-950/20"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-white dark:bg-slate-900 ${
                            isCorrectOpt
                              ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                              : "border-red-400 text-red-600 dark:text-red-400"
                          }`}
                        >
                          {isCorrectOpt ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono mr-1.5">
                              {opt.letter})
                            </span>
                            {displayOptText}
                            {isUserSelected && !isCorrectOpt && (
                              <span className="ml-2 text-xs font-medium text-red-700 dark:text-red-400">
                                · Selected
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <p
                        onMouseUp={() => handleCaptureSelection("question")}
                        className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 select-text pl-8"
                      >
                        {opt.explanation?.trim()
                          ? opt.explanation
                          : strings.simulator.optionExplanationFallback}
                      </p>

                      <div className="flex flex-col gap-1.5 pl-8 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenRevisionSession(opt.letter)}
                          className="inline-flex w-fit items-center gap-2 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                        >
                          <MessageSquareText className="h-3.5 w-3.5" />
                          {strings.simulator.startRevisionSession}
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenFeedbackSection}
                          className="inline-flex w-fit items-center gap-2 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {strings.simulator.giveFeedback}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Revision + Give Feedback & 3-Card Difficulty Picker (Matches IMG_1732) */}
              <div
                ref={feedbackSectionRef}
                className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
              >
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenRevisionSession()}
                    className="inline-flex w-fit items-center gap-2 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" />
                    {strings.simulator.startRevisionSession}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackForm((v) => !v)}
                    className="inline-flex w-fit items-center gap-2 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer dark:text-slate-300 dark:hover:text-sky-400"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {strings.simulator.giveFeedback}
                  </button>
                </div>

                {/* 3 Difficulty Feedback Cards */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {(
                    [
                      {
                        key: "too_easy",
                        label: strings.simulator.tooEasy,
                        Icon: Smile,
                        activeColor:
                          "border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-200",
                        iconColor: "text-emerald-600 dark:text-emerald-400",
                      },
                      {
                        key: "about_right",
                        label: strings.simulator.aboutRight,
                        Icon: CheckCircle2,
                        activeColor:
                          "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-600 dark:bg-sky-950/40 dark:text-sky-200",
                        iconColor: "text-sky-600 dark:text-sky-400",
                      },
                      {
                        key: "too_difficult",
                        label: strings.simulator.tooDifficult,
                        Icon: Flame,
                        activeColor:
                          "border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-200",
                        iconColor: "text-amber-600 dark:text-amber-400",
                      },
                    ] as const
                  ).map(({ key, label, Icon, activeColor, iconColor }) => {
                    const active = difficultyDraft === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void handleSelectDifficulty(key)}
                        className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center transition-colors cursor-pointer ${
                          active
                            ? activeColor
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900"
                        }`}
                      >
                        <Icon className={`h-6 w-6 ${iconColor}`} />
                        <span className="text-xs font-semibold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Study Notes & Error Journal */}
              <div className="grid gap-4 sm:grid-cols-12 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="sm:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {strings.simulator.notesLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleInsertStudyTemplate}
                        className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                      >
                        + {strings.simulator.insertTemplate}
                      </button>
                      <button
                        type="button"
                        disabled={generatingStudyNote}
                        onClick={() => void handleGenerateStudyNoteAi()}
                        className="text-[11px] font-medium text-sky-700 hover:underline disabled:opacity-50 cursor-pointer dark:text-sky-400"
                      >
                        {generatingStudyNote
                          ? "..."
                          : isGoogleConnected
                            ? strings.simulator.generateNoteAi
                            : strings.auth.switchGoogle}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onMouseUp={() => handleCaptureSelection("notes")}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-5 flex flex-col justify-between gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {strings.simulator.errorReasonLabel}
                    </label>
                    <select
                      value={errorReasonDraft}
                      onChange={(e) =>
                        setErrorReasonDraft(e.target.value as ErrorReason)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">None</option>
                      {ERROR_REASONS.filter(Boolean).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {notesSavedToast && (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {strings.simulator.savedToast}
                      </span>
                    )}
                    {pinnedNoteToast && (
                      <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                        Pinned
                      </span>
                    )}
                    {notesDraft.trim() && (
                      <>
                        <button
                          type="button"
                          onClick={handleExportSingleNoteMd}
                          title={strings.simulator.exportNoteMd}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Download className="h-3.5 w-3.5" />
                          .md
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePinToNotesLibrary()}
                          title={strings.simulator.saveToNotesLibrary}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSharePayload({
                              kind: "note",
                              question,
                              noteText: notesDraft,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {strings.simulator.saveNote}
                    </button>
                  </div>
                </div>
              </div>

              {/* Question Review, Comment & 1-5 Star Quality Rating */}
              <div
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  showFeedbackForm
                    ? "border-sky-300 bg-sky-50/40 dark:border-sky-800 dark:bg-sky-950/20"
                    : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold text-slate-900 dark:text-slate-100">
                    {strings.simulator.reviewSectionTitle}
                  </h3>
                  {question.lastReviewedBy && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {strings.bank.reviewedBy}:{" "}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {question.lastReviewedBy}
                      </strong>
                      {question.lastReviewedAt
                        ? ` (${question.lastReviewedAt.slice(0, 10)})`
                        : ""}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {strings.simulator.ratingLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingDraft(star)}
                          aria-label={`${star} stars`}
                          className="rounded p-1 hover:bg-amber-50 cursor-pointer dark:hover:bg-amber-950/40"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= ratingDraft
                                ? "fill-amber-400 text-amber-500"
                                : "text-slate-300 dark:text-slate-700"
                            }`}
                          />
                        </button>
                      ))}
                      {ratingDraft > 0 && (
                        <span className="ml-2 font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                          {ratingDraft}/5
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {strings.simulator.reviewerLabel}
                    </label>
                    <input
                      type="text"
                      value={reviewerDraft}
                      onChange={(e) => setReviewerDraft(e.target.value)}
                      placeholder="Ex: Dr. Silva or Anonymous"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {strings.simulator.reviewCommentLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={reviewCommentDraft}
                    onChange={(e) => setReviewCommentDraft(e.target.value)}
                    placeholder="Feedback on vignette accuracy, answer key, or distractor clarity..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  {reviewSavedToast && (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {strings.simulator.savedToast}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveReview()}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    {strings.simulator.saveReview}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Bilingual Gemini AI Tutor */}
        <div className="min-w-0 lg:col-span-5">
          <div className="sticky top-[76px] flex max-h-[calc(100vh-105px)] flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {strings.simulator.tutorTitle} (EN / {targetLang})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {strings.simulator.tutorSubtitle}
                  </p>
                </div>
                {chatHistory.length > 0 && !isTimedLocked && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          buildChatMarkdown(chatHistory),
                          strings.simulator.copiedChatToast
                        )
                      }
                      className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      <Copy className="h-3 w-3" />
                      {strings.simulator.copyConversation}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSaveTextAsStudyNote(
                          buildChatMarkdown(chatHistory),
                          `${question.clinicalSummary || question.title} · Gemini Tutor Chat`
                        )
                      }
                      className="inline-flex w-fit items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer whitespace-nowrap dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      <NotebookPen className="h-3 w-3" />
                      {strings.simulator.saveConversationNote}
                    </button>
                  </div>
                )}
              </div>
              {chatActionToast && (
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {chatActionToast}
                </div>
              )}
            </div>

            {isTimedLocked ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-3">
                <Lock className="h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {strings.simulator.timedLockTitle}
                </p>
                <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  {strings.simulator.timedLockDesc}
                </p>
              </div>
            ) : !isGoogleConnected ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-4">
                <Lock className="h-8 w-8 text-sky-600 dark:text-sky-400" />
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {strings.auth.aiLockedTitle}
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {strings.auth.aiLockedDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRequestGoogleSignIn}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
                >
                  {strings.auth.signInGoogle}
                </button>
              </div>
            ) : (
              <>
                {/* User-Configured Custom Prompt Buttons */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  {prompts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={chatLoading}
                      onClick={() => handleSendChat(p.promptText, p.mode)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      {p.title}
                    </button>
                  ))}
                </div>

                {/* Messages Feed */}
                <div
                  onMouseUp={() => handleCaptureSelection("chat")}
                  className="flex-1 overflow-y-auto px-4 py-4 space-y-3 select-text"
                >
                  {chatHistory.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Use a quick prompt above or speak/type in English or{" "}
                        {targetLang}.
                      </p>
                    </div>
                  ) : (
                    chatHistory.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.role === "user"
                            ? "ml-6 bg-sky-700 text-white dark:bg-sky-600"
                            : "mr-2 border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                        }`}
                      >
                        {m.role === "assistant" ? (
                          <MarkdownRenderer
                            content={m.content}
                            compact
                            onOpenReference={onOpenReference}
                          />
                        ) : (
                          <div className="whitespace-pre-wrap">{m.content}</div>
                        )}
                        <div
                          className={`mt-2 flex flex-wrap items-center gap-3 border-t pt-1.5 text-[11px] ${
                            m.role === "user"
                              ? "border-sky-500/50 text-sky-100"
                              : "border-slate-200/70 text-slate-500 dark:border-slate-800 dark:text-slate-400"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void handleCopyText(m.content)}
                            className={`inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              m.role === "user"
                                ? "hover:text-white"
                                : "hover:text-sky-700 dark:hover:text-sky-400"
                            }`}
                          >
                            <Copy className="h-3 w-3" />
                            {strings.media.copyTextBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveTextAsStudyNote(m.content)
                            }
                            className={`inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              m.role === "user"
                                ? "hover:text-white"
                                : "hover:text-emerald-700 dark:hover:text-emerald-400"
                            }`}
                          >
                            <NotebookPen className="h-3 w-3" />
                            {strings.simulator.saveExcerptNote}
                          </button>
                          {m.role === "assistant" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSpeak(m.content, targetLang)
                                }
                                className="inline-flex items-center gap-1 hover:text-sky-700 cursor-pointer whitespace-nowrap dark:hover:text-sky-400"
                              >
                                <Volume2 className="h-3 w-3" />
                                {strings.simulator.listen} ({targetLang})
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setFlashcardModal({
                                    open: true,
                                    excerpt: m.content.slice(0, 400),
                                    sourceType: "chat",
                                    imageWebp: null,
                                  })
                                }
                                className="inline-flex items-center gap-1 hover:text-sky-700 cursor-pointer whitespace-nowrap dark:hover:text-sky-400"
                              >
                                <Layers className="h-3 w-3" />
                                {strings.simulator.createFlashcard}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}

                  {chatLoading && (
                    <div className="flex items-center gap-2 px-2 py-2 text-xs text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                      Gemini is analyzing the clinical vignette...
                    </div>
                  )}

                  {chatError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                      {chatError}
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input + Bilingual Voice Mic */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendChat();
                  }}
                  className="border-t border-slate-200 p-3 dark:border-slate-800"
                >
                  {transcribingVoice && (
                    <div className="mb-2 flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Transcribing bilingual audio...
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void toggleVoiceRecording("transcribe")}
                      title={strings.notesView.recordVoiceBtn}
                      className={`rounded-lg border p-2.5 transition-colors cursor-pointer ${
                        isRecording && recordingMode === "transcribe"
                          ? "border-red-500 bg-red-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      }`}
                    >
                      {isRecording && recordingMode === "transcribe" ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleVoiceRecording("direct")}
                      title="Direct Voice to Gemini Tutor"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        isRecording && recordingMode === "direct"
                          ? "border-red-500 bg-red-600 text-white"
                          : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                      }`}
                    >
                      {isRecording && recordingMode === "direct" ? (
                        <MicOff className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={
                        isRecording
                          ? strings.simulator.recordingPlaceholder
                          : strings.simulator.askPlaceholder
                      }
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />

                    <button
                      type="submit"
                      disabled={chatLoading || !chatInput.trim()}
                      className="rounded-lg bg-sky-700 p-2.5 text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <LabValuesModal open={showLabs} onClose={() => setShowLabs(false)} />

      <FlashcardCreatorModal
        open={flashcardModal.open}
        onClose={() =>
          setFlashcardModal((prev) => ({ ...prev, open: false }))
        }
        initialExcerpt={flashcardModal.excerpt}
        sourceType={flashcardModal.sourceType}
        questionId={question.id}
        questionTitle={question.title}
        questionContext={question.stemEn}
        questionOptions={question.options}
        imageWebp={flashcardModal.imageWebp}
        imageUrl={flashcardModal.imageUrl}
        imageCitation={flashcardModal.imageCitation}
        mediaStrings={strings.media}
        strings={strings}
        autosaveEnabled={autosaveEnabled}
        defaultReleaseMode={defaultFlashcardReleaseMode}
        onDraftsChanged={onDraftsChanged}
        decks={decks}
        targetLang={targetLang}
        isGoogleConnected={isGoogleConnected}
        onRequestGoogleSignIn={onRequestGoogleSignIn}
        onSave={onCreateFlashcard}
      />

      <ShareModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    </div>
  );
};
