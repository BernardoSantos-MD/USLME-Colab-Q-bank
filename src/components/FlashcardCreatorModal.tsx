import React, { useState, useEffect } from "react";
import { X, Wand2, Loader2, Copy, ClipboardPaste, Check, Plus, Tag as TagIcon } from "lucide-react";
import type {
  DraftRecord,
  Flashcard,
  FlashcardDeck,
  FlashcardReleaseMode,
  QuestionOption,
  Tag,
  TargetTranslationLanguage,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { authFetch } from "../services/googleAuth";
import { ImageAttachmentField } from "./ImageAttachmentField";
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
  clearFlashcardDraft,
  loadFlashcardDraft,
  type FlashcardDraft,
} from "../utils/sessionContinuity";
import { useAutosaveDraft } from "../hooks/useAutosaveDraft";
import { AutosaveStatusBadge } from "./DraftsDrawerModal";

interface FlashcardCreatorModalProps {
  open: boolean;
  onClose: () => void;
  editingCard?: Flashcard | null;
  initialDraft?: DraftRecord | null;
  initialExcerpt: string;
  sourceType: Flashcard["sourceType"];
  questionId: number | null;
  questionTitle?: string | null;
  questionContext?: string;
  questionOptions?: QuestionOption[];
  imageWebp?: string | null;
  imageUrl?: string;
  imageCitation?: string;
  mediaStrings: UIStrings["media"];
  strings?: UIStrings;
  autosaveEnabled?: boolean;
  defaultReleaseMode?: FlashcardReleaseMode;
  onDraftsChanged?: () => void;
  decks: FlashcardDeck[];
  tags?: Tag[];
  defaultDeckId?: number;
  targetLang: TargetTranslationLanguage;
  isGoogleConnected: boolean;
  onRequestGoogleSignIn: () => void;
  onCreateTag?: (name: string) => Promise<Tag>;
  onOpenTagManager?: () => void;
  onSave: (card: {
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
  onUpdate?: (card: {
    id: number;
    deckId: number;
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
}

export const FlashcardCreatorModal: React.FC<FlashcardCreatorModalProps> = ({
  open,
  onClose,
  editingCard = null,
  initialDraft = null,
  initialExcerpt,
  sourceType,
  questionId,
  questionTitle,
  questionContext,
  questionOptions = [],
  imageWebp = null,
  imageUrl = "",
  imageCitation = "",
  mediaStrings,
  strings,
  autosaveEnabled = true,
  defaultReleaseMode = "immediate",
  onDraftsChanged,
  decks,
  tags = [],
  defaultDeckId = 1,
  targetLang,
  isGoogleConnected,
  onRequestGoogleSignIn,
  onCreateTag,
  onOpenTagManager,
  onSave,
  onUpdate,
}) => {
  const [deckId, setDeckId] = useState<number>(defaultDeckId);
  const [cardType, setCardType] = useState<"basic" | "cloze">("basic");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [cardImageWebp, setCardImageWebp] = useState<string | null>(imageWebp);
  const [cardImageUrl, setCardImageUrl] = useState(imageUrl);
  const [cardImageCitation, setCardImageCitation] = useState(imageCitation);
  const [unlockTrigger, setUnlockTrigger] =
    useState<FlashcardReleaseMode>(defaultReleaseMode);
  const [unlockOptionLetter, setUnlockOptionLetter] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"front" | "back" | null>(null);
  const [restoredDraftBanner, setRestoredDraftBanner] = useState(false);
  const [suggestions, setSuggestions] = useState<
    { cardType: "basic" | "cloze"; front: string; back: string }[]
  >([]);

  const serializedDraft = React.useMemo(
    () =>
      JSON.stringify({
        editingCardId: editingCard?.id ?? null,
        questionId,
        deckId,
        cardType,
        front,
        back,
        imageWebp: cardImageWebp,
        imageUrl: cardImageUrl,
        imageCitation: cardImageCitation,
        unlockTrigger,
        unlockOptionLetter,
        tagIds: selectedTagIds,
      }),
    [
      editingCard?.id,
      questionId,
      deckId,
      cardType,
      front,
      back,
      cardImageWebp,
      cardImageUrl,
      cardImageCitation,
      unlockTrigger,
      unlockOptionLetter,
      selectedTagIds,
    ]
  );

  const hasDraftContent =
    Boolean(front.trim()) ||
    Boolean(back.trim()) ||
    Boolean(cardImageWebp) ||
    Boolean(cardImageUrl.trim());

  const {
    status: autosaveStatus,
    lastSavedAt: autosaveLastSavedAt,
    resetBaseline: resetDraftBaseline,
    clearCurrentDraft,
  } = useAutosaveDraft({
    enabled: open && autosaveEnabled,
    entityType: "flashcard",
    targetId: editingCard?.id ?? null,
    initialDraftId: initialDraft?.id ?? null,
    hasContent: hasDraftContent,
    titlePreview: front.trim().slice(0, 100) || questionTitle || "Flashcard",
    serializedPayload: serializedDraft,
    debounceMs: 1400,
    onDraftsChanged,
  });

  useEffect(() => {
    if (open) {
      if (initialDraft) {
        try {
          const parsed = JSON.parse(initialDraft.payloadJson) as Partial<FlashcardDraft> & {
            tagIds?: number[];
          };
          const dDeck = parsed.deckId || defaultDeckId || decks[0]?.id || 1;
          const dType = parsed.cardType === "cloze" ? "cloze" : "basic";
          const dFront = parsed.front ?? "";
          const dBack = parsed.back ?? "";
          const dWebp = parsed.imageWebp ?? null;
          const dUrl = parsed.imageUrl ?? "";
          const dCit = parsed.imageCitation ?? "";
          const dTrig = parsed.unlockTrigger ?? defaultReleaseMode;
          const dOpt = parsed.unlockOptionLetter ?? "";
          const dTags = Array.isArray(parsed.tagIds) ? parsed.tagIds : [];
          setDeckId(dDeck);
          setCardType(dType);
          setFront(dFront);
          setBack(dBack);
          setCardImageWebp(dWebp);
          setCardImageUrl(dUrl);
          setCardImageCitation(dCit);
          setUnlockTrigger(dTrig);
          setUnlockOptionLetter(dOpt);
          setSelectedTagIds(dTags);
          setRestoredDraftBanner(true);
          resetDraftBaseline(
            JSON.stringify({
              editingCardId: editingCard?.id ?? null,
              questionId,
              deckId: dDeck,
              cardType: dType,
              front: dFront,
              back: dBack,
              imageWebp: dWebp,
              imageUrl: dUrl,
              imageCitation: dCit,
              unlockTrigger: dTrig,
              unlockOptionLetter: dOpt,
              tagIds: dTags,
            }),
            initialDraft.id
          );
        } catch {
          setRestoredDraftBanner(false);
        }
      } else if (editingCard) {
        const dDeck = editingCard.deckId || decks[0]?.id || 1;
        const dTags = (editingCard.tags ?? []).map((t) => t.id);
        const dTrig = editingCard.unlockTrigger ?? "immediate";
        const dOpt = editingCard.unlockOptionLetter ?? "";
        setDeckId(dDeck);
        setCardType(editingCard.cardType);
        setFront(editingCard.front);
        setBack(editingCard.back);
        setCardImageWebp(editingCard.imageWebp ?? null);
        setCardImageUrl(editingCard.imageUrl ?? "");
        setCardImageCitation(editingCard.imageCitation ?? "");
        setUnlockTrigger(dTrig);
        setUnlockOptionLetter(dOpt);
        setSelectedTagIds(dTags);
        setRestoredDraftBanner(false);
        resetDraftBaseline(
          JSON.stringify({
            editingCardId: editingCard.id,
            questionId,
            deckId: dDeck,
            cardType: editingCard.cardType,
            front: editingCard.front,
            back: editingCard.back,
            imageWebp: editingCard.imageWebp ?? null,
            imageUrl: editingCard.imageUrl ?? "",
            imageCitation: editingCard.imageCitation ?? "",
            unlockTrigger: dTrig,
            unlockOptionLetter: dOpt,
            tagIds: dTags,
          }),
          null
        );
      } else {
        const existingDraft: FlashcardDraft | null = !initialExcerpt.trim()
          ? loadFlashcardDraft()
          : null;
        if (existingDraft && (existingDraft.front.trim() || existingDraft.back.trim())) {
          setDeckId(existingDraft.deckId || defaultDeckId || decks[0]?.id || 1);
          setCardType(existingDraft.cardType || "basic");
          setFront(existingDraft.front);
          setBack(existingDraft.back);
          setCardImageWebp(existingDraft.imageWebp ?? null);
          setCardImageUrl(existingDraft.imageUrl ?? "");
          setCardImageCitation(existingDraft.imageCitation ?? "");
          setUnlockTrigger(existingDraft.unlockTrigger ?? defaultReleaseMode);
          setUnlockOptionLetter(existingDraft.unlockOptionLetter ?? "");
          setSelectedTagIds([]);
          setRestoredDraftBanner(true);
          resetDraftBaseline("", null);
        } else {
          const dDeck = defaultDeckId || decks[0]?.id || 1;
          const dFront = initialExcerpt ? `Key concept: ${initialExcerpt}` : "";
          setDeckId(dDeck);
          setCardType("basic");
          setFront(dFront);
          setBack("");
          setCardImageWebp(imageWebp ?? null);
          setCardImageUrl(imageUrl ?? "");
          setCardImageCitation(imageCitation ?? "");
          setUnlockTrigger(questionId ? defaultReleaseMode : "immediate");
          setUnlockOptionLetter("");
          setSelectedTagIds([]);
          setRestoredDraftBanner(false);
          resetDraftBaseline(
            JSON.stringify({
              editingCardId: null,
              questionId,
              deckId: dDeck,
              cardType: "basic",
              front: dFront,
              back: "",
              imageWebp: imageWebp ?? null,
              imageUrl: imageUrl ?? "",
              imageCitation: imageCitation ?? "",
              unlockTrigger: questionId ? defaultReleaseMode : "immediate",
              unlockOptionLetter: "",
              tagIds: [],
            }),
            null
          );
        }
      }
      setSuggestions([]);
      setAiError(null);
    }
  }, [
    open,
    editingCard,
    initialDraft,
    initialExcerpt,
    imageWebp,
    imageUrl,
    imageCitation,
    defaultDeckId,
    defaultReleaseMode,
    questionId,
    decks,
    resetDraftBaseline,
  ]);

  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const dt = e.clipboardData;
      if (!dt) return;
      const hasImageFile = Array.from(dt.items || []).some(
        (i) => i.kind === "file" && i.type.startsWith("image/")
      );
      if (!hasImageFile) return;
      e.preventDefault();
      void (async () => {
        const extracted = await extractImageFromDataTransfer(dt);
        if (!extracted) return;
        if (extracted.kind === "blob") {
          try {
            const compressed = await compressImageHighQuality(
              extracted.blob,
              "balanced"
            );
            setCardImageWebp(compressed.dataUrl);
          } catch {
            // Ignore
          }
        } else {
          try {
            const compressed = await fetchAndCompressImageUrl(
              extracted.url,
              "balanced"
            );
            setCardImageWebp(compressed.dataUrl);
            setCardImageUrl((prev) => prev || extracted.url);
          } catch {
            setCardImageUrl(extracted.url);
          }
        }
      })();
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open]);

  if (!open) return null;

  const handleGenerateWithGemini = async () => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    const excerpt = initialExcerpt.trim() || front.trim();
    if (!excerpt) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await authFetch("/api/gemini/flashcard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          excerpt,
          sourceType,
          questionContext,
          preferredType: cardType,
          targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate flashcard.");
      }
      const cards = (data.cards || []) as {
        cardType: "basic" | "cloze";
        front: string;
        back: string;
      }[];
      setSuggestions(cards);
      if (cards[0]) {
        setCardType(cards[0].cardType === "cloze" ? "cloze" : "basic");
        setFront(cards[0].front);
        setBack(cards[0].back);
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Error contacting Gemini."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim()) return;
    setSaving(true);
    try {
      if (editingCard && onUpdate) {
        await onUpdate({
          id: editingCard.id,
          deckId,
          cardType,
          front: front.trim(),
          back: back.trim(),
          imageWebp: cardImageWebp,
          imageUrl: cardImageUrl.trim(),
          imageCitation: cardImageCitation.trim(),
          tagIds: selectedTagIds,
          unlockTrigger:
            editingCard.questionId || questionId ? unlockTrigger : "immediate",
          unlockOptionLetter:
            unlockTrigger === "by_option" ? unlockOptionLetter : "",
        });
      } else {
        await onSave({
          deckId,
          questionId,
          sourceExcerpt: initialExcerpt,
          sourceType,
          cardType,
          front: front.trim(),
          back: back.trim(),
          imageWebp: cardImageWebp,
          imageUrl: cardImageUrl.trim(),
          imageCitation: cardImageCitation.trim(),
          tagIds: selectedTagIds,
          unlockTrigger: questionId ? unlockTrigger : "immediate",
          unlockOptionLetter:
            unlockTrigger === "by_option" ? unlockOptionLetter : "",
        });
      }
      await clearCurrentDraft();
      clearFlashcardDraft();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const sourceLabelMap: Record<Flashcard["sourceType"], string> = {
    question: "Question Excerpt",
    chat: "Gemini AI Reply",
    notes: "Personal Note",
    image: "Clinical Image",
    manual: "Manual Entry",
  };

  const effectiveSource = editingCard?.sourceType ?? sourceType;
  const effectiveQuestionId = editingCard?.questionId ?? questionId;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingCard ? "Edit Flashcard" : "Create Flashcard"}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingCard ? "Edit Flashcard (FSRS)" : "New Flashcard (FSRS)"}
              </h2>
              {strings?.drafts && (
                <AutosaveStatusBadge
                  enabled={autosaveEnabled}
                  state={autosaveStatus}
                  lastSavedAt={autosaveLastSavedAt}
                  strings={strings.drafts}
                />
              )}
            </div>
            <p className="text-xs text-slate-500 truncate dark:text-slate-400">
              Source: {sourceLabelMap[effectiveSource]}
              {editingCard?.questionTitle || questionTitle
                ? ` · ${editingCard?.questionTitle || questionTitle}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
        >
          {restoredDraftBanner && !editingCard && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
              <span>Unsaved flashcard draft restored from device.</span>
              <button
                type="button"
                onClick={() => {
                  clearFlashcardDraft();
                  setFront("");
                  setBack("");
                  setCardImageWebp(null);
                  setCardImageUrl("");
                  setCardImageCitation("");
                  setRestoredDraftBanner(false);
                }}
                className="font-semibold underline hover:text-sky-700 cursor-pointer dark:hover:text-sky-100"
              >
                Discard draft
              </button>
            </div>
          )}

          {/* Deck Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Deck
            </label>
            <select
              value={deckId}
              onChange={(e) => setDeckId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {!editingCard && initialExcerpt && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Selected Excerpt
                </span>
                <button
                  type="button"
                  onClick={handleGenerateWithGemini}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer dark:bg-sky-600 dark:hover:bg-sky-500"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  {isGoogleConnected
                    ? "Generate with Gemini"
                    : "Connect Google for AI"}
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 line-clamp-4 dark:text-slate-300">
                "{initialExcerpt}"
              </p>
            </div>
          )}

          {aiError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {aiError}
            </div>
          )}

          {suggestions.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Suggestions:</span>
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setCardType(s.cardType === "cloze" ? "cloze" : "basic");
                    setFront(s.front);
                    setBack(s.back);
                  }}
                  className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Option {idx + 1} ({s.cardType === "cloze" ? "Cloze" : "Basic"})
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Card Format
            </span>
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setCardType("basic")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  cardType === "basic"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Front / Back
              </button>
              <button
                type="button"
                onClick={() => setCardType("cloze")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  cardType === "cloze"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Cloze {"{{c1::...}}"}
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {cardType === "cloze"
                  ? "Cloze Text (e.g. NSAIDs cause {{c1::afferent vasoconstriction}})"
                  : "Front (Prompt or Short Vignette)"}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      try {
                        const txt = await readTextFromSystemClipboard();
                        if (txt) {
                          setFront((p) => (p.trim() ? `${p.trim()}\n${txt}` : txt));
                        }
                      } catch {
                        // Denied
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  <span>{mediaStrings.pasteTextBtn}</span>
                </button>
                {front.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      void (async () => {
                        const ok = await copyTextToClipboard(front);
                        if (ok) {
                          setCopiedField("front");
                          setTimeout(() => setCopiedField(null), 1500);
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {copiedField === "front" ? (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedField === "front"
                        ? mediaStrings.copiedTextToast
                        : mediaStrings.copyTextBtn}
                    </span>
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={3}
              required
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder={
                cardType === "cloze"
                  ? "Use {{c1::term}} to hide during review..."
                  : "Ex: Mechanism of ibuprofen + ACE inhibitor nephrotoxicity?"
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {cardType === "cloze"
                  ? "Extra Note (shown on reveal)"
                  : "Back (Answer + High-Yield Pearl)"}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      try {
                        const txt = await readTextFromSystemClipboard();
                        if (txt) {
                          setBack((p) => (p.trim() ? `${p.trim()}\n${txt}` : txt));
                        }
                      } catch {
                        // Denied
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  <span>{mediaStrings.pasteTextBtn}</span>
                </button>
                {back.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      void (async () => {
                        const ok = await copyTextToClipboard(back);
                        if (ok) {
                          setCopiedField("back");
                          setTimeout(() => setCopiedField(null), 1500);
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {copiedField === "back" ? (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedField === "back"
                        ? mediaStrings.copiedTextToast
                        : mediaStrings.copyTextBtn}
                    </span>
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={3}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="Concise high-yield answer..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <ImageAttachmentField
            compact
            value={{
              imageWebp: cardImageWebp,
              imageUrl: cardImageUrl,
              imageCitation: cardImageCitation,
            }}
            onChange={(next) => {
              setCardImageWebp(next.imageWebp);
              setCardImageUrl(next.imageUrl);
              setCardImageCitation(next.imageCitation);
            }}
            strings={mediaStrings}
          />

          {(tags.length > 0 || onCreateTag || onOpenTagManager) && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tags
                </span>
                {onOpenTagManager && (
                  <button
                    type="button"
                    onClick={onOpenTagManager}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                  >
                    <TagIcon className="h-3 w-3" />
                    Manage
                  </button>
                )}
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {tags.map((t) => {
                    const active = selectedTagIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            prev.includes(t.id)
                              ? prev.filter((id) => id !== t.id)
                              : [...prev, t.id]
                          )
                        }
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                          active
                            ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              )}
              {onCreateTag && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const clean = newTagInput.trim();
                        if (!clean) return;
                        void onCreateTag(clean).then((created) => {
                          setSelectedTagIds((prev) =>
                            prev.includes(created.id) ? prev : [...prev, created.id]
                          );
                          setNewTagInput("");
                        });
                      }
                    }}
                    placeholder="New tag..."
                    className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newTagInput.trim();
                      if (!clean) return;
                      void onCreateTag(clean).then((created) => {
                        setSelectedTagIds((prev) =>
                          prev.includes(created.id) ? prev : [...prev, created.id]
                        );
                        setNewTagInput("");
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                </div>
              )}
            </div>
          )}

          {effectiveQuestionId !== null && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings?.flashcardRules.releaseModeLabel ||
                    "FSRS Release Trigger (Linked Question)"}
                </label>
                <select
                  value={unlockTrigger}
                  onChange={(e) =>
                    setUnlockTrigger(e.target.value as FlashcardReleaseMode)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="immediate">
                    {strings?.flashcardRules.immediate || "Immediate (Unlocked)"}
                  </option>
                  <option value="on_solve_all">
                    {strings?.flashcardRules.on_solve_all ||
                      "Release when question solved"}
                  </option>
                  <option value="on_solve_limit">
                    {strings?.flashcardRules.on_solve_limit ||
                      "Release capped limit on solve"}
                  </option>
                  <option value="on_incorrect">
                    {strings?.flashcardRules.on_incorrect ||
                      "Only if answered incorrectly"}
                  </option>
                  <option value="by_option">
                    {strings?.flashcardRules.by_option ||
                      "Release on specific option"}
                  </option>
                </select>
              </div>
              {unlockTrigger === "by_option" && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {strings?.flashcardRules.optionsTriggerLabel || "Option trigger:"}
                  </span>
                  {(questionOptions.length > 0
                    ? questionOptions.map((o) => o.letter)
                    : ["A", "B", "C", "D", "E"]
                  ).map((letter) => (
                    <button
                      key={letter}
                      type="button"
                      onClick={() =>
                        setUnlockOptionLetter((prev) =>
                          prev === letter ? "" : letter
                        )
                      }
                      className={`h-7 w-7 rounded-md border text-xs font-bold cursor-pointer ${
                        unlockOptionLetter === letter
                          ? "border-sky-700 bg-sky-700 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !front.trim()}
              className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              {saving
                ? "Saving..."
                : editingCard
                ? "Save Changes"
                : "Save to Deck"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
