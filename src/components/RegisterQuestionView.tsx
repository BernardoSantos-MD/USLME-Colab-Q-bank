import React, { useState, useEffect, useRef } from "react";
import {
  Camera,
  Link2,
  FileEdit,
  Upload,
  Crop,
  Trash2,
  Check,
  Loader2,
  Plus,
  ArrowLeft,
  Sparkles,
  Wand2,
  FileText,
  X,
  Copy,
  ClipboardPaste,
  Tag as TagIcon,
  Layers,
  Link,
} from "lucide-react";
import type {
  ContentEntityType,
  ContentLink,
  DraftRecord,
  ErrorReason,
  Flashcard,
  FlashcardReleaseMode,
  Question,
  QuestionOption,
  StudyNote,
  Tag,
  TargetTranslationLanguage,
  USMLEStep,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  cropClinicalImageToWebp,
  parseUsmleRawText,
  runOfflineOcr,
} from "../utils/ocr";
import { formatAutoQuestionTitle } from "../utils/speech";
import { authFetch } from "../services/googleAuth";
import type { SaveQuestionInput } from "../db/sqlite";
import {
  addContentLink,
  getLinksForEntity,
  getQuestionFlashcardRule,
  removeContentLink,
  saveQuestionFlashcardRule,
} from "../db/extendedDb";
import {
  SmartCameraModal,
  LensIcon,
  type CameraScanResult,
} from "./SmartCameraModal";
import {
  blobToBase64,
  clearRegisterDraft,
  loadRegisterDraft,
  type RegisterQuestionDraft,
} from "../utils/sessionContinuity";
import { useAutosaveDraft } from "../hooks/useAutosaveDraft";
import { AutosaveStatusBadge } from "./DraftsDrawerModal";
import { ImageAttachmentField } from "./ImageAttachmentField";
import {
  copyImageToClipboard,
  copyTextToClipboard,
  extractImageFromDataTransfer,
  readTextFromSystemClipboard,
} from "../utils/clipboard";
import { compressImageHighQuality } from "../utils/imageCompression";

interface RegisterQuestionViewProps {
  tags: Tag[];
  editingQuestion: Question | null;
  initialDraft?: DraftRecord | null;
  autosaveEnabled?: boolean;
  defaultFlashcardReleaseMode?: FlashcardReleaseMode;
  allQuestions?: Question[];
  allNotes?: StudyNote[];
  allFlashcards?: Flashcard[];
  strings: UIStrings;
  targetLang: TargetTranslationLanguage;
  timezone?: string;
  isGoogleConnected: boolean;
  onRequestGoogleSignIn: () => void;
  onCreateTag: (name: string) => Promise<Tag>;
  onOpenTagManager?: () => void;
  onDraftsChanged?: () => void;
  onOpenReference?: (type: ContentEntityType, refOrId: string) => void;
  onSave: (input: SaveQuestionInput) => Promise<Question | void>;
  onCancel: () => void;
}

type InputTab = "screenshot" | "link" | "manual" | "ai_generate";

interface AiAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
}

const STEPS: USMLEStep[] = ["Step 1", "Step 2 CK", "Step 3"];
const ERROR_REASONS: ErrorReason[] = [
  "",
  "Falta de conhecimento",
  "Leitura apressada",
  "Barreira do idioma",
  "Troca na última hora",
  "Interpretação da pergunta",
];

export const RegisterQuestionView: React.FC<RegisterQuestionViewProps> = ({
  tags,
  editingQuestion,
  initialDraft: externalDraft = null,
  autosaveEnabled = true,
  defaultFlashcardReleaseMode = "immediate",
  allQuestions = [],
  allNotes = [],
  allFlashcards = [],
  strings,
  targetLang,
  timezone,
  isGoogleConnected,
  onRequestGoogleSignIn,
  onCreateTag,
  onOpenTagManager,
  onDraftsChanged,
  onOpenReference,
  onSave,
  onCancel,
}) => {
  const initialDraft = React.useMemo<RegisterQuestionDraft | null>(() => {
    if (externalDraft) {
      try {
        return JSON.parse(externalDraft.payloadJson) as RegisterQuestionDraft;
      } catch {
        return null;
      }
    }
    return editingQuestion ? null : loadRegisterDraft();
  }, [editingQuestion, externalDraft]);

  const [tab, setTab] = useState<InputTab>(
    editingQuestion ? "manual" : initialDraft?.tab ?? "screenshot"
  );

  const [step, setStep] = useState<USMLEStep>(
    editingQuestion?.step ?? initialDraft?.step ?? "Step 1"
  );
  const [title, setTitle] = useState(
    editingQuestion?.title ??
      initialDraft?.title ??
      formatAutoQuestionTitle("Step 1")
  );
  const [titleEdited, setTitleEdited] = useState(
    Boolean(editingQuestion) || Boolean(initialDraft?.titleEdited)
  );
  const [clinicalSummary, setClinicalSummary] = useState(
    editingQuestion?.clinicalSummary ?? initialDraft?.clinicalSummary ?? ""
  );
  const [stemEn, setStemEn] = useState(
    editingQuestion?.stemEn ?? initialDraft?.stemEn ?? ""
  );
  const [stemTranslated, setStemTranslated] = useState(
    editingQuestion?.stemTranslated ?? initialDraft?.stemTranslated ?? ""
  );
  const [translatedLang, setTranslatedLang] = useState(
    editingQuestion?.translatedLang ||
      initialDraft?.translatedLang ||
      targetLang
  );
  const [labsText, setLabsText] = useState(
    editingQuestion?.labsText ?? initialDraft?.labsText ?? ""
  );
  const [options, setOptions] = useState<QuestionOption[]>(
    editingQuestion?.options.length
      ? editingQuestion.options
      : initialDraft?.options?.length
      ? initialDraft.options
      : [
          { letter: "A", text: "" },
          { letter: "B", text: "" },
          { letter: "C", text: "" },
          { letter: "D", text: "" },
          { letter: "E", text: "" },
        ]
  );
  const [correctOption, setCorrectOption] = useState(
    editingQuestion?.correctOption ?? initialDraft?.correctOption ?? "A"
  );
  const [answerConfirmedByUser, setAnswerConfirmedByUser] = useState(
    Boolean(editingQuestion) || Boolean(initialDraft?.answerConfirmedByUser)
  );
  const [hint, setHint] = useState(
    editingQuestion?.hint ?? initialDraft?.hint ?? ""
  );
  const [explanation, setExplanation] = useState(
    editingQuestion?.explanation ?? initialDraft?.explanation ?? ""
  );
  const [notes, setNotes] = useState(
    editingQuestion?.notes ?? initialDraft?.notes ?? ""
  );
  const [sourceUrl, setSourceUrl] = useState(
    editingQuestion?.sourceUrl ?? initialDraft?.sourceUrl ?? ""
  );
  const [errorReason, setErrorReason] = useState<ErrorReason>(
    editingQuestion?.errorReason ?? initialDraft?.errorReason ?? ""
  );
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>(
    editingQuestion?.tags.map((t) => t.id) ??
      initialDraft?.selectedTagIds ??
      []
  );
  const [isFlagged, setIsFlagged] = useState(
    editingQuestion?.isFlagged ?? initialDraft?.isFlagged ?? false
  );
  const [clinicalImageWebp, setClinicalImageWebp] = useState<string | null>(
    editingQuestion?.clinicalImageWebp ??
      initialDraft?.clinicalImageWebp ??
      null
  );
  const [imageUrl, setImageUrl] = useState(
    editingQuestion?.imageUrl ?? initialDraft?.imageUrl ?? ""
  );
  const [imageCitation, setImageCitation] = useState(
    editingQuestion?.imageCitation ?? initialDraft?.imageCitation ?? ""
  );

  // Transient screenshot & raw OCR state (deleted from memory after saving)
  const [tempImageUrl, setTempImageUrl] = useState<string | null>(null);
  const [rawOcrText, setRawOcrText] = useState<string>(
    initialDraft?.rawOcrText ?? ""
  );
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [ocrStatus, setOcrStatus] = useState<string>("");
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [aiVisionLoading, setAiVisionLoading] = useState(false);

  // Cropper state
  const [cropMode, setCropMode] = useState(false);
  const [cropStart, setCropStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [cropRect, setCropRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // URL import state
  const [importUrl, setImportUrl] = useState("");
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  // New tag inline state
  const [newTagName, setNewTagName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // AI Registration Assistant state
  const [aiAssistLoading, setAiAssistLoading] = useState<string | null>(null);
  const [aiAssistError, setAiAssistError] = useState<string | null>(null);
  const [aiAssistNotice, setAiAssistNotice] = useState<string | null>(null);
  const [aiAnswerNote, setAiAnswerNote] = useState<string | null>(null);

  // Full AI Question Generator + Smart Camera (Lens) state
  const [aiGenPrompt, setAiGenPrompt] = useState("");
  const [aiAttachments, setAiAttachments] = useState<AiAttachment[]>([]);
  const [aiGenLoading, setAiGenLoading] = useState(false);
  const [aiGenError, setAiGenError] = useState<string | null>(null);
  const [aiGenNotice, setAiGenNotice] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<"screenshot" | "ai_generate">(
    "screenshot"
  );
  const [copiedCrop, setCopiedCrop] = useState(false);
  const [copiedStem, setCopiedStem] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  // Flashcard FSRS unlock rule for this question + cross-links
  const [releaseMode, setReleaseMode] = useState<FlashcardReleaseMode>(
    defaultFlashcardReleaseMode
  );
  const [maxCardsToRelease, setMaxCardsToRelease] = useState<number>(1);
  const [optionCardMap, setOptionCardMap] = useState<Record<string, number[]>>({});
  const [entityLinks, setEntityLinks] = useState<{
    outgoing: ContentLink[];
    backlinks: ContentLink[];
  }>({ outgoing: [], backlinks: [] });
  const [linkSearch, setLinkSearch] = useState("");
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);

  const linkedFlashcards = React.useMemo(
    () =>
      editingQuestion
        ? allFlashcards.filter((f) => f.questionId === editingQuestion.id)
        : [],
    [allFlashcards, editingQuestion]
  );

  useEffect(() => {
    if (!editingQuestion) {
      setReleaseMode(defaultFlashcardReleaseMode);
      setMaxCardsToRelease(1);
      setOptionCardMap({});
      setEntityLinks({ outgoing: [], backlinks: [] });
      return;
    }
    let mounted = true;
    void Promise.all([
      getQuestionFlashcardRule(editingQuestion.id),
      getLinksForEntity("question", editingQuestion.id),
    ]).then(([rule, links]) => {
      if (!mounted) return;
      if (rule) {
        setReleaseMode(rule.releaseMode);
        setMaxCardsToRelease(rule.maxCardsToRelease || 1);
        setOptionCardMap(rule.optionCardMap || {});
      } else {
        setReleaseMode(defaultFlashcardReleaseMode);
      }
      setEntityLinks(links);
    });
    return () => {
      mounted = false;
    };
  }, [editingQuestion, defaultFlashcardReleaseMode]);

  useEffect(() => {
    if (!titleEdited && !editingQuestion) {
      setTitle(formatAutoQuestionTitle(step));
    }
  }, [step, titleEdited, editingQuestion]);

  useEffect(() => {
    return () => {
      if (tempImageUrl) {
        URL.revokeObjectURL(tempImageUrl);
      }
    };
  }, [tempImageUrl]);

  const hasDraftContent =
    Boolean(stemEn.trim()) ||
    Boolean(rawOcrText.trim()) ||
    Boolean(clinicalSummary.trim()) ||
    Boolean(labsText.trim()) ||
    Boolean(explanation.trim()) ||
    Boolean(clinicalImageWebp) ||
    Boolean(imageUrl.trim()) ||
    options.some((o) => o.text.trim().length > 0);

  const serializedQuestionDraft = React.useMemo(
    () =>
      JSON.stringify({
        tab,
        step,
        title,
        titleEdited,
        clinicalSummary,
        stemEn,
        stemTranslated,
        translatedLang,
        labsText,
        options,
        correctOption,
        answerConfirmedByUser,
        hint,
        explanation,
        notes,
        sourceUrl,
        errorReason,
        selectedTagIds,
        isFlagged,
        clinicalImageWebp,
        imageUrl,
        imageCitation,
        rawOcrText,
      }),
    [
      tab,
      step,
      title,
      titleEdited,
      clinicalSummary,
      stemEn,
      stemTranslated,
      translatedLang,
      labsText,
      options,
      correctOption,
      answerConfirmedByUser,
      hint,
      explanation,
      notes,
      sourceUrl,
      errorReason,
      selectedTagIds,
      isFlagged,
      clinicalImageWebp,
      imageUrl,
      imageCitation,
      rawOcrText,
    ]
  );

  const {
    status: autosaveStatus,
    lastSavedAt: autosaveLastSavedAt,
    resetBaseline: resetQuestionDraftBaseline,
    clearCurrentDraft: clearQuestionSqliteDraft,
  } = useAutosaveDraft({
    enabled: autosaveEnabled,
    entityType: "question",
    targetId: editingQuestion?.id ?? null,
    initialDraftId: externalDraft?.id ?? null,
    hasContent: hasDraftContent,
    titlePreview:
      clinicalSummary.trim() ||
      title.trim() ||
      stemEn.trim().slice(0, 90) ||
      "Question",
    serializedPayload: serializedQuestionDraft,
    debounceMs: 1500,
    onDraftsChanged,
  });

  useEffect(() => {
    if (externalDraft) {
      resetQuestionDraftBaseline(externalDraft.payloadJson, externalDraft.id);
    } else if (editingQuestion) {
      resetQuestionDraftBaseline(serializedQuestionDraft, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingQuestion?.id, externalDraft?.id]);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const dt = e.clipboardData;
      if (!dt) return;
      const hasImageFile = Array.from(dt.items || []).some(
        (i) => i.kind === "file" && i.type.startsWith("image/")
      );
      const hasHtml = Boolean(dt.getData("text/html"));
      const plain = dt.getData("text/plain") || "";
      const looksLikeImgText =
        /^data:image\/|^https?:\/\/\S+\.(png|jpe?g|webp|gif|bmp|svg)/i.test(
          plain.trim()
        );
      if (!hasImageFile && !hasHtml && !looksLikeImgText) return;

      // Let text inputs/textareas receive plain text unless clipboard actually carries an image blob
      const activeEl = document.activeElement;
      const isTextField =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement;
      if (isTextField && !hasImageFile) return;

      e.preventDefault();
      void (async () => {
        const extracted = await extractImageFromDataTransfer(dt);
        if (!extracted) return;

        let blob: Blob | null =
          extracted.kind === "blob" ? extracted.blob : null;
        if (!blob && extracted.kind === "url") {
          try {
            const res = await fetch(extracted.url, { mode: "cors" });
            if (res.ok) blob = await res.blob();
          } catch {
            // If manual/link tab and CORS blocked, store as External URL
            if (tab === "manual" || tab === "link") {
              setImageUrl(extracted.url);
            }
            return;
          }
        }
        if (!blob) return;

        if (tab === "screenshot") {
          await processScreenshotFile(blob);
        } else if (tab === "ai_generate") {
          await handleAddAiFiles([blob]);
        } else {
          // On Manual or URL tab, pasting an image from WhatsApp/social attaches it directly to the question
          try {
            const compressed = await compressImageHighQuality(blob, "balanced");
            setClinicalImageWebp(compressed.dataUrl);
          } catch {
            // Ignore decode failures
          }
        }
      })();
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [tab]);

  const processScreenshotFile = async (file: File | Blob) => {
    if (tempImageUrl) {
      URL.revokeObjectURL(tempImageUrl);
    }
    const objUrl = URL.createObjectURL(file);
    setTempImageUrl(objUrl);
    setCropRect(null);
    setCropMode(false);
    setOcrError(null);
    setOcrNotice(null);
    setOcrProgress(5);
    setOcrStatus("Starting offline OCR...");

    try {
      const result = await runOfflineOcr(file, (pct, label) => {
        setOcrProgress(pct);
        setOcrStatus(label);
      });
      setRawOcrText(result.rawText || "");
      setOcrNotice(
        result.wasInvertedDarkMode
          ? "Dark mode detected and inverted automatically. Raw OCR text placed in the provisional box — click 'Pre-fill from OCR' to extract only fields present in the capture."
          : "OCR complete. All text placed in the provisional box below so other fields stay empty until you extract or complete with AI."
      );
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : "Could not transcribe screenshot."
      );
    } finally {
      setOcrProgress(null);
    }
  };

  const discardTempScreenshot = () => {
    if (tempImageUrl) {
      URL.revokeObjectURL(tempImageUrl);
    }
    setTempImageUrl(null);
    setRawOcrText("");
    setCropRect(null);
    setCropMode(false);
  };

  const handleAiVisionOcrScreenshot = async () => {
    if (!tempImageUrl) return;
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    setOcrError(null);
    setOcrNotice(null);
    setAiVisionLoading(true);
    try {
      const resp = await fetch(tempImageUrl);
      const blob = await resp.blob();
      const imageBase64 = await blobToBase64(blob);
      const mimeType = blob.type || "image/png";
      const res = await authFetch("/api/gemini/vision-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          preferredLang: targetLang,
        }),
      });
      const data = (await res.json()) as {
        rawText?: string;
        stemEn?: string;
        labsText?: string;
        options?: Array<{ letter: string; text: string }>;
        clinicalSummary?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "AI Vision OCR failed.");
      }
      const assembled = [
        data.rawText || data.stemEn || "",
        data.labsText ? `\n\nLabs:\n${data.labsText}` : "",
        data.options?.length
          ? `\n\n${data.options.map((o) => `${o.letter}. ${o.text}`).join("\n")}`
          : "",
      ]
        .join("")
        .trim();
      if (assembled) {
        setRawOcrText(assembled);
        setOcrNotice(
          "AI Vision OCR (Handwriting) completed. Review the extracted text below or click 'Pre-fill from OCR' to populate fields."
        );
      } else {
        setOcrError("AI Vision did not detect readable text in this image.");
      }
    } catch (err) {
      setOcrError(
        err instanceof Error ? err.message : "AI Vision OCR failed."
      );
    } finally {
      setAiVisionLoading(false);
    }
  };

  const handleImagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setCropStart({ x, y });
    setCropRect({ x, y, w: 0, h: 0 });
  };

  const handleImagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !cropStart || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const cy = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setCropRect({
      x: Math.min(cropStart.x, cx),
      y: Math.min(cropStart.y, cy),
      w: Math.abs(cx - cropStart.x),
      h: Math.abs(cy - cropStart.y),
    });
  };

  const handleImagePointerUp = async () => {
    if (!cropMode || !cropStart || !cropRect || !tempImageUrl) {
      setCropStart(null);
      return;
    }
    setCropStart(null);
    if (cropRect.w > 0.04 && cropRect.h > 0.04) {
      const webp = await cropClinicalImageToWebp(tempImageUrl, cropRect);
      setClinicalImageWebp(webp);
      setCropMode(false);
    }
  };

  const handleCopyCroppedImage = async () => {
    if (!clinicalImageWebp) return;
    try {
      await copyImageToClipboard(clinicalImageWebp);
      setCopiedCrop(true);
      setTimeout(() => setCopiedCrop(false), 1800);
    } catch {
      // Ignore if clipboard write blocked
    }
  };

  const handleFetchFromUrl = async () => {
    if (!importUrl.trim()) return;
    setFetchingUrl(true);
    setUrlError(null);
    try {
      const res = await fetch("/api/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error importing URL.");
      }
      setSourceUrl(data.url || importUrl.trim());
      if (data.pageTitle && !clinicalSummary) {
        setClinicalSummary(data.pageTitle);
      }
      const parsed = parseUsmleRawText(data.extractedText || "");
      setStemEn(parsed.stemEn);
      if (parsed.labsText) setLabsText(parsed.labsText);
      if (parsed.options.some((o) => o.text)) {
        setOptions(parsed.options);
      }
    } catch (err) {
      setUrlError(
        err instanceof Error ? err.message : "Failed to import link."
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleAddInlineTag = async () => {
    const clean = newTagName.trim();
    if (!clean) return;
    const created = await onCreateTag(clean);
    if (!selectedTagIds.includes(created.id)) {
      setSelectedTagIds((prev) => [...prev, created.id]);
    }
    setNewTagName("");
  };

  const toggleTag = (id: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddAiFiles = async (files: FileList | File[] | Blob[]) => {
    const arr = Array.from(files);
    const added: AiAttachment[] = [];
    for (const f of arr) {
      const fileName =
        f instanceof File && f.name
          ? f.name
          : `camera_capture_${Date.now()}.jpg`;
      const mimeType = f.type || "application/octet-stream";
      const isTextDoc =
        mimeType.startsWith("text/") ||
        /\.(txt|md|csv|json|html|xml)$/i.test(fileName);

      if (isTextDoc) {
        const textContent = (await f.text()).slice(0, 24000);
        added.push({
          id: `${Date.now()}-${Math.random()}`,
          name: fileName,
          mimeType: mimeType || "text/plain",
          textContent,
        });
      } else {
        const dataBase64 = await blobToBase64(f);
        const previewUrl = mimeType.startsWith("image/")
          ? URL.createObjectURL(f)
          : undefined;
        added.push({
          id: `${Date.now()}-${Math.random()}`,
          name: fileName,
          mimeType,
          dataBase64,
          previewUrl,
        });
      }
    }
    if (added.length > 0) {
      setAiAttachments((prev) => [...prev, ...added].slice(0, 6));
    }
  };

  const handleApplyCameraVisualScan = (result: CameraScanResult) => {
    if (cameraTarget === "screenshot") {
      if (tempImageUrl) URL.revokeObjectURL(tempImageUrl);
      setTempImageUrl(URL.createObjectURL(result.file));
      setCropRect(null);
      setCropMode(false);
      setOcrError(null);

      const rawParts = [
        result.detectedText?.trim(),
        !result.detectedText?.trim() && result.stemEn?.trim()
          ? [
              result.stemEn.trim(),
              result.labsText?.trim(),
              result.options?.map((o) => `${o.letter}) ${o.text}`).join("\n"),
            ]
              .filter(Boolean)
              .join("\n\n")
          : "",
        result.visualFindings?.trim()
          ? `[Lens Visual Finding]: ${result.visualFindings.trim()}`
          : "",
      ].filter(Boolean);

      setRawOcrText(rawParts.join("\n\n"));
      setOcrNotice(
        "Visual content scanned into the provisional OCR box. Click 'Pre-fill from OCR' to extract only fields present in the capture."
      );
    } else {
      void handleAddAiFiles([result.file]);
      const extraText = [
        result.detectedText?.trim(),
        result.visualFindings?.trim()
          ? `Visual Finding: ${result.visualFindings.trim()}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      if (extraText) {
        setAiGenPrompt((prev) =>
          prev.trim() ? `${prev.trim()}\n\n${extraText}` : extraText
        );
      }
    }
  };

  const handleGenerateFullQuestion = async () => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    if (!aiGenPrompt.trim() && aiAttachments.length === 0) {
      setAiGenError(
        "Enter a prompt or attach at least one image, camera scan, or document."
      );
      return;
    }

    setAiGenLoading(true);
    setAiGenError(null);
    setAiGenNotice(null);

    try {
      const res = await authFetch("/api/gemini/generate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: aiGenPrompt.trim(),
          step,
          preferredLang: targetLang,
          availableTags: tags.map((t) => t.name),
          attachments: aiAttachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            dataBase64: a.dataBase64,
            textContent: a.textContent,
          })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        step?: string;
        clinicalSummary?: string;
        stemEn?: string;
        stemTranslated?: string;
        labsText?: string;
        correctOption?: string;
        hint?: string;
        explanation?: string;
        options?: Array<{ letter: string; text: string; explanation?: string }>;
        suggestedTags?: string[];
        newTagSuggestions?: string[];
        sourceAttribution?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate question.");
      }

      if (
        data.step === "Step 1" ||
        data.step === "Step 2 CK" ||
        data.step === "Step 3"
      ) {
        setStep(data.step);
      }
      if (data.clinicalSummary) setClinicalSummary(data.clinicalSummary);
      if (data.stemEn) setStemEn(data.stemEn);
      if (data.stemTranslated) {
        setStemTranslated(data.stemTranslated);
        setTranslatedLang(targetLang);
      }
      if (typeof data.labsText === "string") setLabsText(data.labsText);
      if (data.hint) setHint(data.hint);
      if (data.explanation) setExplanation(data.explanation);
      if (data.correctOption) {
        const cleanLetter = data.correctOption.trim().charAt(0).toUpperCase();
        if (["A", "B", "C", "D", "E"].includes(cleanLetter)) {
          setCorrectOption(cleanLetter);
          setAnswerConfirmedByUser(true);
        }
      }
      if (data.options && data.options.length >= 2) {
        const letters = ["A", "B", "C", "D", "E"];
        setOptions(
          letters.map((letter) => {
            const found = data.options?.find(
              (o) => o.letter?.trim().charAt(0).toUpperCase() === letter
            );
            return {
              letter,
              text: found?.text ?? "",
              explanation: found?.explanation ?? "",
            };
          })
        );
      }

      // Mention in Source field that question was generated with AI assistance
      setSourceUrl(
        data.sourceAttribution ||
          (targetLang.startsWith("pt")
            ? "Gerada com auxílio de IA (Gemini)"
            : "Generated with AI assistance (Gemini)")
      );

      // Match / create tags
      const matchedIds: number[] = [];
      for (const name of data.suggestedTags ?? []) {
        const found = tags.find(
          (t) => t.name.toLowerCase() === name.toLowerCase()
        );
        if (found && !matchedIds.includes(found.id)) {
          matchedIds.push(found.id);
        }
      }
      for (const newName of (data.newTagSuggestions ?? []).slice(0, 2)) {
        const clean = newName.trim();
        if (!clean) continue;
        const existing = tags.find(
          (t) => t.name.toLowerCase() === clean.toLowerCase()
        );
        if (existing) {
          if (!matchedIds.includes(existing.id)) matchedIds.push(existing.id);
        } else {
          const created = await onCreateTag(clean);
          if (!matchedIds.includes(created.id)) matchedIds.push(created.id);
        }
      }
      if (matchedIds.length > 0) setSelectedTagIds(matchedIds);

      setAiGenNotice(strings.register.aiGenReviewNotice);
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setAiGenError(
        err instanceof Error ? err.message : "AI question generation failed."
      );
    } finally {
      setAiGenLoading(false);
    }
  };

  const handleLocalOcrParse = () => {
    if (!rawOcrText.trim()) return;
    const parsed = parseUsmleRawText(rawOcrText);
    const extracted: string[] = [];
    if (!stemEn.trim() && parsed.stemEn.trim()) {
      setStemEn(parsed.stemEn.trim());
      extracted.push("Vignette");
    }
    if (!labsText.trim() && parsed.labsText.trim()) {
      setLabsText(parsed.labsText.trim());
      extracted.push("Labs");
    }
    if (parsed.options.some((o) => o.text.trim())) {
      const parsedMap = new Map(
        parsed.options.map((o) => [o.letter.toUpperCase(), o.text.trim()])
      );
      const updatedLetters: string[] = [];
      setOptions((prev) =>
        prev.map((opt) => {
          if (opt.text.trim()) return opt;
          const val = parsedMap.get(opt.letter);
          if (!val) return opt;
          updatedLetters.push(opt.letter);
          return { ...opt, text: val };
        })
      );
      if (updatedLetters.length > 0) {
        extracted.push(`Choices (${updatedLetters.join(", ")})`);
      }
    }
    setAiAssistError(null);
    setAiAssistNotice(
      extracted.length > 0
        ? `${strings.register.rawOcrExtractedPrefix} ${extracted.join(", ")}`
        : "No additional empty fields could be parsed locally."
    );
  };

  const handleAiAssist = async (
    action:
      | "tags"
      | "summary"
      | "hint"
      | "explanation"
      | "answer"
      | "extract_ocr"
      | "all"
  ) => {
    if (!isGoogleConnected) {
      onRequestGoogleSignIn();
      return;
    }
    if (action === "extract_ocr" && !rawOcrText.trim()) {
      setAiAssistError("Capture or paste raw OCR text first.");
      return;
    }
    if (!stemEn.trim() && !rawOcrText.trim()) {
      setAiAssistError(
        "Enter or transcribe the English clinical vignette (or OCR raw text) first."
      );
      return;
    }

    const activeOptions = options.filter(
      (o) => o.text.trim().length > 0 || (o.explanation ?? "").trim().length > 0
    );
    const filledOptionTextsCount = options.filter(
      (o) => o.text.trim().length > 0
    ).length;
    const missingOptionText =
      Boolean(rawOcrText.trim()) && filledOptionTextsCount < 5;
    const missingOptionExplanationLetters = activeOptions
      .filter((o) => o.text.trim().length > 0 && !(o.explanation ?? "").trim())
      .map((o) => o.letter);

    const missingFields: string[] = [];
    if (rawOcrText.trim() && !stemEn.trim()) {
      if (!titleEdited) missingFields.push("title");
      missingFields.push("stemEn");
      if (!labsText.trim()) missingFields.push("labsText");
      if (missingOptionText) missingFields.push("options");
    }
    if (selectedTagIds.length === 0) missingFields.push("tags");
    if (!clinicalSummary.trim()) missingFields.push("clinicalSummary");
    if (!hint.trim()) missingFields.push("hint");
    if (!answerConfirmedByUser) missingFields.push("suggestedCorrectOption");
    if (!explanation.trim()) missingFields.push("explanation");
    if (
      missingOptionExplanationLetters.length > 0 ||
      (!stemEn.trim() && rawOcrText.trim() && filledOptionTextsCount < 2)
    ) {
      missingFields.push("optionExplanations");
    }

    setAiAssistError(null);
    setAiAssistNotice(null);

    if (action === "all" && missingFields.length === 0) {
      setAiAssistNotice(strings.register.aiAllFilledNotice);
      return;
    }

    setAiAssistLoading(action);
    if (action === "answer") {
      setAiAnswerNote(null);
    }

    const selectedTagNames = tags
      .filter((t) => selectedTagIds.includes(t.id))
      .map((t) => t.name);

    const formSnapshot = {
      step,
      title: title.trim() || null,
      titleAutoGenerated: !titleEdited,
      clinicalSummary: clinicalSummary.trim() || null,
      stemEn: stemEn.trim() || undefined,
      rawOcrText:
        action === "extract_ocr" || !stemEn.trim()
          ? rawOcrText.trim() || null
          : null,
      labsText: labsText.trim() || null,
      hint: hint.trim() || null,
      explanation: explanation.trim() || null,
      notes: notes.trim() || null,
      sourceUrl: sourceUrl.trim() || null,
      selectedTags: selectedTagNames,
      answerConfirmedByUser,
      confirmedCorrectOption: answerConfirmedByUser ? correctOption : null,
      options: activeOptions.map((o) => ({
        letter: o.letter,
        text: o.text.trim(),
        explanation: o.explanation?.trim() || null,
      })),
    };

    try {
      const res = await authFetch("/api/gemini/register-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          formSnapshot,
          missingFields: action === "all" ? missingFields : undefined,
          missingOptionExplanationLetters:
            action === "all" ? missingOptionExplanationLetters : undefined,
          availableTags: tags.map((t) => t.name),
          preferredLang: targetLang,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        suggestedTitle?: string;
        detectedStep?: string;
        extractedSource?: string;
        suggestedStemEn?: string;
        suggestedLabsText?: string;
        extractedOptions?: { letter: string; text: string }[];
        extractedHint?: string;
        extractedCorrectOption?: string;
        extractedExplanation?: string;
        extractedOptionExplanations?: { letter: string; explanation: string }[];
        suggestedTags?: string[];
        newTagSuggestions?: string[];
        clinicalSummary?: string;
        hint?: string;
        suggestedCorrectOption?: string;
        answerReasoning?: string;
        explanation?: string;
        optionExplanations?: { letter: string; explanation: string }[];
      };
      if (!res.ok) {
        throw new Error(data.error || "AI assistant request failed.");
      }

      if (action === "extract_ocr") {
        const extractedLabels: string[] = [];

        if (
          data.detectedStep === "Step 1" ||
          data.detectedStep === "Step 2 CK" ||
          data.detectedStep === "Step 3"
        ) {
          setStep(data.detectedStep);
          extractedLabels.push(`Step (${data.detectedStep})`);
        }

        if (!titleEdited && data.suggestedTitle?.trim()) {
          setTitle(data.suggestedTitle.trim());
          setTitleEdited(true);
          extractedLabels.push("Title (OCR date)");
        }

        if (!sourceUrl.trim() && data.extractedSource?.trim()) {
          setSourceUrl(data.extractedSource.trim());
          extractedLabels.push("Source");
        }

        if (!stemEn.trim() && data.suggestedStemEn?.trim()) {
          setStemEn(data.suggestedStemEn.trim());
          extractedLabels.push("Vignette");
        }

        if (!labsText.trim() && data.suggestedLabsText?.trim()) {
          setLabsText(data.suggestedLabsText.trim());
          extractedLabels.push("Labs");
        }

        if (!hint.trim() && data.extractedHint?.trim()) {
          setHint(data.extractedHint.trim());
          extractedLabels.push("Hint");
        }

        if (!answerConfirmedByUser && data.extractedCorrectOption?.trim()) {
          const cleanOpt = data.extractedCorrectOption
            .trim()
            .charAt(0)
            .toUpperCase();
          if (options.some((o) => o.letter === cleanOpt)) {
            setCorrectOption(cleanOpt);
            setAnswerConfirmedByUser(true);
            extractedLabels.push(`Answer (${cleanOpt})`);
          }
        }

        if (!explanation.trim() && data.extractedExplanation?.trim()) {
          setExplanation(data.extractedExplanation.trim());
          extractedLabels.push("Explanation");
        }

        const extOpts = data.extractedOptions ?? [];
        const extOptExps = data.extractedOptionExplanations ?? [];
        if (extOpts.length > 0 || extOptExps.length > 0) {
          const textMap = new Map<string, string>();
          for (const item of extOpts) {
            if (item.letter && item.text?.trim()) {
              textMap.set(
                item.letter.trim().charAt(0).toUpperCase(),
                item.text.trim()
              );
            }
          }
          const expMap = new Map<string, string>();
          for (const item of extOptExps) {
            if (item.letter && item.explanation?.trim()) {
              expMap.set(
                item.letter.trim().charAt(0).toUpperCase(),
                item.explanation.trim()
              );
            }
          }
          const updatedTextLetters: string[] = [];
          const updatedExpLetters: string[] = [];
          setOptions((prev) =>
            prev.map((opt) => {
              let nextText = opt.text;
              let nextExp = opt.explanation ?? "";
              if (!opt.text.trim()) {
                const val = textMap.get(opt.letter);
                if (val) {
                  nextText = val;
                  updatedTextLetters.push(opt.letter);
                }
              }
              if (!nextExp.trim()) {
                const valExp = expMap.get(opt.letter);
                if (valExp) {
                  nextExp = valExp;
                  updatedExpLetters.push(opt.letter);
                }
              }
              return { ...opt, text: nextText, explanation: nextExp };
            })
          );
          if (updatedTextLetters.length > 0) {
            extractedLabels.push(`Choices (${updatedTextLetters.join(", ")})`);
          }
          if (updatedExpLetters.length > 0) {
            extractedLabels.push(
              `Option Explanations (${updatedExpLetters.join(", ")})`
            );
          }
        }

        setAiAssistNotice(
          extractedLabels.length > 0
            ? `${strings.register.rawOcrExtractedPrefix} ${extractedLabels.join(", ")}`
            : "No additional empty fields found inside the raw OCR text."
        );
        return;
      }

      const populatedLabels: string[] = [];

      if (
        action === "all" &&
        !titleEdited &&
        data.suggestedTitle?.trim()
      ) {
        setTitle(data.suggestedTitle.trim());
        setTitleEdited(true);
        populatedLabels.push("Title");
      }

      if (
        action === "all" &&
        !stemEn.trim() &&
        data.suggestedStemEn?.trim()
      ) {
        setStemEn(data.suggestedStemEn.trim());
        populatedLabels.push("Vignette");
      }

      if (
        action === "all" &&
        !labsText.trim() &&
        data.suggestedLabsText?.trim()
      ) {
        setLabsText(data.suggestedLabsText.trim());
        populatedLabels.push("Labs");
      }

      if (
        action === "tags" ||
        (action === "all" && missingFields.includes("tags"))
      ) {
        const matchedIds: number[] = [...selectedTagIds];
        for (const name of data.suggestedTags ?? []) {
          const found = tags.find(
            (t) => t.name.toLowerCase() === name.toLowerCase()
          );
          if (found && !matchedIds.includes(found.id)) {
            matchedIds.push(found.id);
          }
        }
        for (const newName of (data.newTagSuggestions ?? []).slice(0, 2)) {
          const clean = newName.trim();
          if (!clean) continue;
          const existing = tags.find(
            (t) => t.name.toLowerCase() === clean.toLowerCase()
          );
          if (existing) {
            if (!matchedIds.includes(existing.id)) matchedIds.push(existing.id);
          } else {
            const created = await onCreateTag(clean);
            if (!matchedIds.includes(created.id)) matchedIds.push(created.id);
          }
        }
        if (matchedIds.length > selectedTagIds.length) {
          setSelectedTagIds(matchedIds);
          populatedLabels.push("Tags");
        }
      }

      if (
        data.clinicalSummary &&
        (action === "summary" || (action === "all" && !clinicalSummary.trim()))
      ) {
        setClinicalSummary(data.clinicalSummary);
        populatedLabels.push("Summary");
      }

      if (
        data.hint &&
        (action === "hint" || (action === "all" && !hint.trim()))
      ) {
        setHint(data.hint);
        populatedLabels.push("Hint");
      }

      const extractOptionLetter = (raw?: string): string => {
        if (!raw) return "";
        const upper = raw.trim().toUpperCase();
        if (["A", "B", "C", "D", "E"].includes(upper)) return upper;
        const m =
          upper.match(/\b([A-E])\b/) ?? upper.match(/^([A-E])[).:\s]/);
        return m ? m[1] : upper.charAt(0);
      };

      if (
        data.suggestedCorrectOption &&
        (action === "answer" ||
          ((action === "all" || action === "explanation") &&
            !answerConfirmedByUser))
      ) {
        const cleanOpt = extractOptionLetter(data.suggestedCorrectOption);
        if (options.some((o) => o.letter === cleanOpt)) {
          setCorrectOption(cleanOpt);
          setAnswerConfirmedByUser(true);
          setAiAnswerNote(
            `Suggested Answer ${cleanOpt}: ${data.answerReasoning || ""}`
          );
          populatedLabels.push(`Answer (${cleanOpt})`);
        }
      }

      if (
        data.explanation &&
        (action === "explanation" || (action === "all" && !explanation.trim()))
      ) {
        setExplanation(data.explanation);
        populatedLabels.push("Explanation");
      }

      const hasExtractedOpts =
        action === "all" &&
        Array.isArray(data.extractedOptions) &&
        data.extractedOptions.length > 0;
      const hasOptExps =
        (action === "explanation" || action === "all") &&
        Array.isArray(data.optionExplanations) &&
        data.optionExplanations.length > 0;

      if (hasExtractedOpts || hasOptExps) {
        const textMap = new Map<string, string>();
        for (const item of data.extractedOptions ?? []) {
          const letter = extractOptionLetter(item.letter);
          if (letter && item.text?.trim()) {
            textMap.set(letter, item.text.trim());
          }
        }
        const expMap = new Map<string, string>();
        for (const item of data.optionExplanations ?? []) {
          const letter = extractOptionLetter(item.letter);
          if (letter && item.explanation?.trim()) {
            expMap.set(letter, item.explanation.trim());
          }
        }

        const updatedTextLetters: string[] = [];
        const updatedExpLetters: string[] = [];

        setOptions((prev) =>
          prev.map((opt) => {
            let nextText = opt.text;
            let nextExp = opt.explanation ?? "";

            if (hasExtractedOpts && !opt.text.trim()) {
              const aiText = textMap.get(opt.letter);
              if (aiText) {
                nextText = aiText;
                updatedTextLetters.push(opt.letter);
              }
            }

            if (hasOptExps) {
              const aiExp = expMap.get(opt.letter);
              if (aiExp && (action !== "all" || !nextExp.trim())) {
                nextExp = aiExp;
                updatedExpLetters.push(opt.letter);
              }
            }

            return { ...opt, text: nextText, explanation: nextExp };
          })
        );

        if (updatedTextLetters.length > 0) {
          populatedLabels.push(`Choices (${updatedTextLetters.join(", ")})`);
        }
        if (updatedExpLetters.length > 0) {
          populatedLabels.push(
            `Option Explanations (${updatedExpLetters.join(", ")})`
          );
        }
      }

      if (action === "all" && populatedLabels.length > 0) {
        setAiAssistNotice(
          `${strings.register.aiCompletedPrefix} ${populatedLabels.join(", ")}`
        );
      }
    } catch (err) {
      setAiAssistError(
        err instanceof Error ? err.message : "Could not reach Gemini AI."
      );
    } finally {
      setAiAssistLoading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!stemEn.trim()) {
      setFormError("English clinical vignette is required.");
      return;
    }
    const filledOptions = options.filter((o) => o.text.trim().length > 0);
    if (filledOptions.length < 2) {
      setFormError("Provide at least 2 answer choices.");
      return;
    }

    setSaving(true);
    try {
      const savedResult = await onSave({
        id: editingQuestion?.id,
        title: title.trim() || formatAutoQuestionTitle(step),
        clinicalSummary: clinicalSummary.trim(),
        step,
        stemEn: stemEn.trim(),
        stemTranslated: stemTranslated.trim(),
        translatedLang: translatedLang || targetLang,
        labsText: labsText.trim(),
        options: filledOptions,
        correctOption,
        hint: hint.trim(),
        explanation: explanation.trim(),
        notes: notes.trim(),
        sourceUrl: sourceUrl.trim(),
        clinicalImageWebp,
        imageUrl: imageUrl.trim(),
        imageCitation: imageCitation.trim(),
        errorReason,
        isFlagged,
        tagIds: selectedTagIds,
      });
      const resolvedQId =
        editingQuestion?.id ??
        (savedResult && typeof savedResult === "object" && "id" in savedResult
          ? savedResult.id
          : undefined);
      if (resolvedQId) {
        await saveQuestionFlashcardRule({
          questionId: resolvedQId,
          releaseMode,
          maxCardsToRelease,
          optionCardMap,
          applyToExistingCards: true,
        });
      }
      discardTempScreenshot();
      await clearQuestionSqliteDraft();
      clearRegisterDraft();
    } finally {
      setSaving(false);
    }
  };

  const handleCancelDraft = () => {
    onCancel();
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCancelDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            {strings.register.back}
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                {editingQuestion
                  ? strings.register.editTitle
                  : strings.register.newTitle}
              </h1>
              <AutosaveStatusBadge
                enabled={autosaveEnabled}
                state={autosaveStatus}
                lastSavedAt={autosaveLastSavedAt}
                timezone={timezone}
                strings={strings.drafts}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.register.subtitle}
            </p>
          </div>
        </div>

        {!editingQuestion && (
          <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab("screenshot")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === "screenshot"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              {strings.register.tabScreenshot}
            </button>
            <button
              type="button"
              onClick={() => setTab("ai_generate")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === "ai_generate"
                  ? "bg-white text-sky-700 shadow-xs dark:bg-slate-950 dark:text-sky-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {strings.register.tabAiGenerate}
            </button>
            <button
              type="button"
              onClick={() => setTab("link")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === "link"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              {strings.register.tabLink}
            </button>
            <button
              type="button"
              onClick={() => setTab("manual")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === "manual"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <FileEdit className="h-3.5 w-3.5" />
              {strings.register.tabManual}
            </button>
          </div>
        )}
      </div>

      {tab === "ai_generate" && !editingQuestion && (
        <div className="max-w-4xl rounded-xl border border-sky-200 bg-white p-5 sm:p-6 dark:border-sky-900/60 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                {strings.register.aiGenTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {strings.register.aiGenDesc}
              </p>
            </div>
          </div>

          <textarea
            rows={4}
            value={aiGenPrompt}
            onChange={(e) => setAiGenPrompt(e.target.value)}
            placeholder={strings.register.aiGenPromptPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          {/* Quick Prompt Starters */}
          <div className="flex flex-wrap gap-1.5">
            {[
              "Create a Step 1 clinical vignette based on the attached content with 5 plausible options and detailed explanations.",
              "Create a Step 2 CK management question ('What is the best next step?') with lab values and differential distractors.",
              "Extract and structure a complete USMLE question from the attached image/PDF, filling any missing explanations.",
            ].map((starter, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAiGenPrompt(starter)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              >
                {idx === 0
                  ? "Step 1 Vignette"
                  : idx === 1
                    ? "Step 2 CK Management"
                    : "Extract from Doc/Image"}
              </button>
            ))}
          </div>

          {/* Attachments Bar: Documents, Images & Smart Camera (Lens) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-sky-500 hover:bg-sky-50/50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
              <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>{strings.register.aiGenAttachHint}</span>
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.txt,.md,.csv,.json,.html,.docx"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleAddAiFiles(e.target.files);
                    e.target.value = "";
                  }
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setCameraTarget("ai_generate");
                setCameraOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/70 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <LensIcon className="h-4 w-4" />
              {strings.register.smartCameraBtn}
            </button>
          </div>

          {aiAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {aiAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-6 w-6 rounded object-cover"
                    />
                  ) : (
                    <FileText className="h-4 w-4 text-sky-600" />
                  )}
                  <span className="max-w-[160px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
                      setAiAttachments((prev) =>
                        prev.filter((x) => x.id !== att.id)
                      );
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {aiGenError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {aiGenError}
            </p>
          )}

          {aiGenNotice && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
              {aiGenNotice}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={aiGenLoading}
              onClick={() => void handleGenerateFullQuestion()}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
            >
              {aiGenLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              {isGoogleConnected
                ? strings.register.aiGenBtn
                : strings.auth.switchGoogle}
            </button>
          </div>
        </div>
      )}

      {tab === "link" && !editingQuestion && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <label className="mb-2 block text-sm font-semibold text-slate-900 dark:text-slate-100">
            Import open-access medical reference URL (PubMed, StatPearls, Wikipedia, etc.)
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="url"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="https://..."
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleFetchFromUrl}
              disabled={fetchingUrl || !importUrl.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {fetchingUrl && <Loader2 className="h-4 w-4 animate-spin" />}
              Extract Content
            </button>
          </div>
          {urlError && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              {urlError}
            </p>
          )}
        </div>
      )}

      <div
        className={`grid gap-6 ${
          tab === "screenshot" && !editingQuestion
            ? "lg:grid-cols-12"
            : "grid-cols-1"
        }`}
      >
        {tab === "screenshot" && !editingQuestion && (
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {strings.register.ocrTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {strings.register.ocrDesc}
                </p>
              </div>

              {!tempImageUrl ? (
                <div className="space-y-3">
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file && file.type.startsWith("image/")) {
                        void processScreenshotFile(file);
                      }
                    }}
                    className="flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center transition-colors hover:border-sky-600 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-sky-500"
                  >
                    <Upload className="mb-3 h-8 w-8 text-slate-400" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {strings.register.dropHint}
                    </span>
                    <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Tesseract WASM · Auto dark-mode inversion
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void processScreenshotFile(file);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setCameraTarget("screenshot");
                      setCameraOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <LensIcon className="h-4 w-4" />
                    {strings.register.smartCameraBtn}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCropMode((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          cropMode
                            ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                            : "border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <Crop className="h-3.5 w-3.5" />
                        {cropMode
                          ? strings.register.cropOcrDragHint
                          : strings.register.cropOcrBtn}
                      </button>

                      <button
                        type="button"
                        disabled={aiVisionLoading}
                        onClick={() => void handleAiVisionOcrScreenshot()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                      >
                        {aiVisionLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {aiVisionLoading
                            ? strings.register.aiVisionOcrRunning
                            : strings.register.aiVisionOcrBtn}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={discardTempScreenshot}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {strings.register.discardPrintBtn}
                    </button>
                  </div>

                  <div
                    onPointerDown={handleImagePointerDown}
                    onPointerMove={handleImagePointerMove}
                    onPointerUp={() => void handleImagePointerUp()}
                    className={`relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 select-none touch-none dark:border-slate-800 dark:bg-slate-950 ${
                      cropMode ? "cursor-crosshair ring-2 ring-sky-500/40" : ""
                    }`}
                  >
                    <img
                      ref={imgRef}
                      src={tempImageUrl}
                      alt="Temporary screenshot preview"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full object-contain max-h-[420px]"
                    />
                    {cropRect && (
                      <div
                        style={{
                          left: `${cropRect.x * 100}%`,
                          top: `${cropRect.y * 100}%`,
                          width: `${cropRect.w * 100}%`,
                          height: `${cropRect.h * 100}%`,
                        }}
                        className="pointer-events-none absolute border-2 border-sky-500 bg-sky-500/20"
                      />
                    )}
                  </div>
                </div>
              )}

              {ocrProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>{ocrStatus}</span>
                    <span className="font-mono tabular-nums">{ocrProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-sky-600 transition-all duration-150"
                      style={{ width: `${ocrProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {ocrNotice && (
                <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
                  {ocrNotice}
                </p>
              )}

              {ocrError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {ocrError}
                </p>
              )}

              {clinicalImageWebp && (
                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {strings.register.cropOcrAttachedMsg}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyCroppedImage()}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {copiedCrop ? (
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>
                          {copiedCrop
                            ? strings.media.copiedImageToast
                            : strings.register.copyCropBtn}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setClinicalImageWebp(null)}
                        className="text-xs text-red-600 hover:underline cursor-pointer dark:text-red-400"
                      >
                        {strings.media.removeImage}
                      </button>
                    </div>
                  </div>
                  <img
                    src={clinicalImageWebp}
                    alt="Compressed clinical crop"
                    referrerPolicy="no-referrer"
                    className="max-h-40 rounded-lg border border-slate-200 object-contain dark:border-slate-800"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className={`${
            tab === "screenshot" && !editingQuestion
              ? "lg:col-span-7"
              : "max-w-4xl w-full"
          } rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5`}
        >
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}

          {/* Gemini AI Registration Assistant Toolbar */}
          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900/60 dark:bg-sky-950/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-900 dark:text-sky-200">
                <Sparkles className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                <span>{strings.register.aiAssistTitle}</span>
              </div>
              <button
                type="button"
                disabled={Boolean(aiAssistLoading)}
                onClick={() => void handleAiAssist("all")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
              >
                {aiAssistLoading === "all" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                {isGoogleConnected
                  ? strings.register.aiFillAll
                  : strings.auth.switchGoogle}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["tags", strings.register.aiSuggestTags],
                  ["summary", strings.register.aiGenerateSummary],
                  ["hint", strings.register.aiGenerateHint],
                  ["answer", strings.register.aiSuggestAnswer],
                  ["explanation", strings.register.aiGenerateExplanation],
                ] as const
              ).map(([act, label]) => (
                <button
                  key={act}
                  type="button"
                  disabled={Boolean(aiAssistLoading)}
                  onClick={() => void handleAiAssist(act)}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1 text-xs font-medium text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200 dark:hover:bg-slate-800"
                >
                  {aiAssistLoading === act && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  {label}
                </button>
              ))}
            </div>

            {aiAnswerNote && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                {aiAnswerNote}
              </div>
            )}

            {aiAssistNotice && (
              <div className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-medium text-sky-900 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200">
                {aiAssistNotice}
              </div>
            )}

            {aiAssistError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {aiAssistError}
              </div>
            )}
          </div>

          {rawOcrText.trim().length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-xs font-bold text-amber-900 dark:text-amber-200">
                    {strings.register.rawOcrLabel}
                  </span>
                  <span className="block text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    {strings.register.rawOcrHint}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(aiAssistLoading)}
                    onClick={() => void handleAiAssist("extract_ocr")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50 cursor-pointer dark:bg-amber-600"
                  >
                    {aiAssistLoading === "extract_ocr" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    {isGoogleConnected
                      ? strings.register.rawOcrExtractBtn
                      : strings.auth.switchGoogle}
                  </button>
                  <button
                    type="button"
                    onClick={handleLocalOcrParse}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
                  >
                    {strings.register.rawOcrLocalParse}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRawOcrText("")}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {strings.register.rawOcrDiscard}
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={rawOcrText}
                onChange={(e) => setRawOcrText(e.target.value)}
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-800 focus:border-amber-600 focus:outline-none dark:border-amber-900/60 dark:bg-slate-950 dark:text-slate-200"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.stepLabel}
              </label>
              <select
                value={step}
                onChange={(e) => setStep(e.target.value as USMLEStep)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {STEPS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-8">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.titleLabel}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitleEdited(true);
                  setTitle(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.summaryLabel}
              </label>
              <input
                type="text"
                value={clinicalSummary}
                onChange={(e) => setClinicalSummary(e.target.value)}
                placeholder="Ex: Acute interstitial nephritis vs prerenal AKI"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.sourceLabel}
              </label>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="Ex: UWorld #4120 or https://pubmed..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.stemEnLabel}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      try {
                        const txt = await readTextFromSystemClipboard();
                        if (txt) {
                          setStemEn((prev) =>
                            prev.trim() ? `${prev.trim()}\n${txt}` : txt
                          );
                        }
                      } catch {
                        // Clipboard read denied
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  <span>{strings.media.pasteTextBtn}</span>
                </button>
                {stemEn.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      void (async () => {
                        const ok = await copyTextToClipboard(stemEn);
                        if (ok) {
                          setCopiedStem(true);
                          setTimeout(() => setCopiedStem(false), 1600);
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {copiedStem ? (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedStem
                        ? strings.media.copiedTextToast
                        : strings.media.copyTextBtn}
                    </span>
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={5}
              required
              value={stemEn}
              onChange={(e) => setStemEn(e.target.value)}
              placeholder="A 58-year-old man presents to the emergency department..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.labsLabel}
              </label>
              <textarea
                rows={3}
                value={labsText}
                onChange={(e) => setLabsText(e.target.value)}
                placeholder={"Sodium: 138 mEq/L\nPotassium: 5.8 mEq/L"}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.translatedLabel} ({translatedLang || targetLang})
              </label>
              <textarea
                rows={3}
                value={stemTranslated}
                onChange={(e) => {
                  setStemTranslated(e.target.value);
                  setTranslatedLang(targetLang);
                }}
                placeholder="Optional: leave blank to translate on demand during blocks..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Unified Clinical Image & Citation Picker (available on all tabs & Edit) */}
          <ImageAttachmentField
            value={{
              imageWebp: clinicalImageWebp,
              imageUrl,
              imageCitation,
            }}
            onChange={(next) => {
              setClinicalImageWebp(next.imageWebp);
              setImageUrl(next.imageUrl);
              setImageCitation(next.imageCitation);
            }}
            strings={strings.media}
          />

          {/* Question Hint (tracked as used if revealed during block) */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {strings.register.hintLabel}
            </label>
            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder={strings.register.hintPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.optionsLabel}
              </span>
              {!answerConfirmedByUser && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  {strings.register.answerNotConfirmedHint}
                </span>
              )}
            </div>
            {options.map((opt, idx) => {
              const isCorrect = answerConfirmedByUser && correctOption === opt.letter;
              return (
                <div
                  key={opt.letter}
                  className={`rounded-lg border p-3 space-y-2 ${
                    isCorrect
                      ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                      : "border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectOption(opt.letter);
                        setAnswerConfirmedByUser(true);
                      }}
                      title={`Mark ${opt.letter} as correct`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        isCorrect
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {isCorrect ? <Check className="h-4 w-4" /> : opt.letter}
                    </button>
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOptions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, text: val } : item
                          )
                        );
                      }}
                      placeholder={`Option ${opt.letter}...`}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={opt.explanation ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOptions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, explanation: val } : item
                        )
                      );
                    }}
                    placeholder={
                      isCorrect
                        ? `Why ${opt.letter} is CORRECT (optional, or use AI Assistant)...`
                        : `Why ${opt.letter} is INCORRECT (optional, or use AI Assistant)...`
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  />
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.tagsLabel}
              </label>
              {onOpenTagManager && (
                <button
                  type="button"
                  onClick={onOpenTagManager}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer whitespace-nowrap dark:text-sky-400"
                >
                  <TagIcon className="h-3 w-3" />
                  {strings.tagsManager.openBtn}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => {
                const active = selectedTagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTag(t.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddInlineTag();
                  }
                }}
                placeholder="New custom tag..."
                className="w-56 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddInlineTag}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                <Plus className="h-3.5 w-3.5" />
                {strings.register.addTag}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.explanationLabel}
              </label>
              <textarea
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.notesLabel}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 items-center">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {strings.register.errorReasonLabel}
              </label>
              <select
                value={errorReason}
                onChange={(e) => setErrorReason(e.target.value as ErrorReason)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">None</option>
                {ERROR_REASONS.filter(Boolean).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 pt-4 text-sm font-medium text-slate-700 cursor-pointer dark:text-slate-300">
              <input
                type="checkbox"
                checked={isFlagged}
                onChange={(e) => setIsFlagged(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              {strings.register.flagLabel}
            </label>
          </div>

          {/* Question <-> Flashcard FSRS Conditional Unlock Configurator */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>{strings.flashcardRules.releaseModeLabel}</span>
              </div>
              {editingQuestion && (
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {linkedFlashcards.length} cards
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={releaseMode}
                onChange={(e) =>
                  setReleaseMode(e.target.value as FlashcardReleaseMode)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="immediate">{strings.flashcardRules.immediate}</option>
                <option value="on_solve_all">{strings.flashcardRules.on_solve_all}</option>
                <option value="on_solve_limit">{strings.flashcardRules.on_solve_limit}</option>
                <option value="on_incorrect">{strings.flashcardRules.on_incorrect}</option>
                <option value="by_option">{strings.flashcardRules.by_option}</option>
              </select>

              {releaseMode === "on_solve_limit" && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    {strings.flashcardRules.limitLabel}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxCardsToRelease}
                    onChange={(e) =>
                      setMaxCardsToRelease(
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {releaseMode === "by_option" && linkedFlashcards.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {strings.flashcardRules.optionsTriggerLabel}
                </div>
                {linkedFlashcards.map((fc) => (
                  <div
                    key={fc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-700 dark:text-slate-300">
                      {fc.front}
                    </span>
                    <div className="flex items-center gap-1">
                      {options
                        .filter((o) => o.text.trim())
                        .map((o) => {
                          const mapped = (
                            optionCardMap[o.letter] ?? []
                          ).includes(fc.id);
                          return (
                            <button
                              key={o.letter}
                              type="button"
                              onClick={() =>
                                setOptionCardMap((prev) => {
                                  const cur = prev[o.letter] ?? [];
                                  const next = mapped
                                    ? cur.filter((id) => id !== fc.id)
                                    : [...cur, fc.id];
                                  return { ...prev, [o.letter]: next };
                                })
                              }
                              className={`h-6 w-6 rounded border text-[10px] font-bold cursor-pointer ${
                                mapped
                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                              }`}
                            >
                              {o.letter}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bi-directional Cross-Links & Backlinks (when editing saved question) */}
          {editingQuestion && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <Link className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                  <span>{strings.notes.backlinksTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" />
                  <span>{strings.notes.linkEntityBtn}</span>
                </button>
              </div>

              {linkPickerOpen && (
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900 space-y-2">
                  <input
                    type="text"
                    value={linkSearch}
                    onChange={(e) => setLinkSearch(e.target.value)}
                    placeholder={strings.notes.linkSearchPlaceholder}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {allNotes
                      .filter(
                        (n) =>
                          !linkSearch.trim() ||
                          `${n.title} ${n.referenceCode}`
                            .toLowerCase()
                            .includes(linkSearch.toLowerCase())
                      )
                      .slice(0, 6)
                      .map((n) => (
                        <button
                          key={`ln-${n.id}`}
                          type="button"
                          onClick={() =>
                            void addContentLink({
                              sourceType: "question",
                              sourceId: editingQuestion.id,
                              targetType: "note",
                              targetId: n.id,
                              contextLabel: n.referenceCode || n.title,
                            }).then(async () => {
                              setEntityLinks(
                                await getLinksForEntity("question", editingQuestion.id)
                              );
                            })
                          }
                          className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            Nota: {n.title}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {n.referenceCode}
                          </span>
                        </button>
                      ))}
                    {allQuestions
                      .filter(
                        (q) =>
                          q.id !== editingQuestion.id &&
                          (!linkSearch.trim() ||
                            `${q.title} ${q.clinicalSummary}`
                              .toLowerCase()
                              .includes(linkSearch.toLowerCase()))
                      )
                      .slice(0, 5)
                      .map((q) => (
                        <button
                          key={`lq-${q.id}`}
                          type="button"
                          onClick={() =>
                            void addContentLink({
                              sourceType: "question",
                              sourceId: editingQuestion.id,
                              targetType: "question",
                              targetId: q.id,
                              contextLabel: q.title,
                            }).then(async () => {
                              setEntityLinks(
                                await getLinksForEntity("question", editingQuestion.id)
                              );
                            })
                          }
                          className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            Q: {q.title}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {q.step}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {(entityLinks.outgoing.length > 0 ||
                entityLinks.backlinks.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {entityLinks.outgoing.map((lnk) => (
                    <span
                      key={`out-${lnk.id}`}
                      className="inline-flex items-center gap-1 rounded border border-sky-200 bg-white px-2 py-0.5 text-[11px] font-medium text-sky-900 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReference?.(
                            lnk.targetType,
                            String(lnk.targetId)
                          )
                        }
                        className="hover:underline cursor-pointer"
                      >
                        {lnk.targetType}:{lnk.contextLabel || `#${lnk.targetId}`}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void removeContentLink(lnk.id).then(async () => {
                            setEntityLinks(
                              await getLinksForEntity("question", editingQuestion.id)
                            );
                          })
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  {entityLinks.backlinks.map((lnk) => (
                    <button
                      key={`in-${lnk.id}`}
                      type="button"
                      onClick={() =>
                        onOpenReference?.(lnk.sourceType, String(lnk.sourceId))
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <span>
                        ← {lnk.sourceType}:{lnk.contextLabel || `#${lnk.sourceId}`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCancelDraft}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
            >
              {strings.register.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              {saving
                ? "Saving..."
                : tempImageUrl
                  ? strings.register.saveDeletePrint
                  : strings.register.saveSqlite}
            </button>
          </div>
        </form>
      </div>

      <SmartCameraModal
        open={cameraOpen}
        isGoogleConnected={isGoogleConnected}
        targetLang={targetLang}
        lensLabel={strings.register.lensScanBtn}
        onClose={() => setCameraOpen(false)}
        onCapturePhoto={(blob) => {
          if (cameraTarget === "screenshot") {
            void processScreenshotFile(blob);
          } else {
            void handleAddAiFiles([blob]);
          }
        }}
        onApplyVisualScan={handleApplyCameraVisualScan}
      />
    </div>
  );
};
