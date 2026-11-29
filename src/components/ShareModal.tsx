import React, { useState } from "react";
import {
  X,
  Copy,
  Check,
  Download,
  Share2,
  MessageCircle,
} from "lucide-react";
import type { ColabShareBundle, Flashcard, Question } from "../types/qbank";

export type SharePayload =
  | { kind: "question"; question: Question }
  | {
      kind: "note";
      question?: Question;
      title?: string;
      step?: string;
      noteText: string;
    }
  | { kind: "flashcard"; card: Flashcard };

interface ShareModalProps {
  payload: SharePayload | null;
  onClose: () => void;
}

function buildShareContent(payload: SharePayload): {
  heading: string;
  text: string;
  shortText: string;
  bundle: ColabShareBundle | null;
  filename: string;
} {
  const appUrl =
    typeof window !== "undefined" ? window.location.origin : "https://usmle-colab-qbank.app";

  if (payload.kind === "question") {
    const q = payload.question;
    const opts = q.options.map((o) => `${o.letter}) ${o.text}`).join("\n");
    const tags = q.tags.map((t) => `#${t.name.replace(/\s+/g, "")}`).join(" ");
    const stars = q.rating > 0 ? `Rating: ${"★".repeat(q.rating)}${"☆".repeat(5 - q.rating)} (${q.rating}/5)` : "";
    const reviewer = q.lastReviewedBy ? `Reviewed by: ${q.lastReviewedBy}` : "";
    const text = [
      `[USLME-Colab-Q-bank] ${q.title}`,
      q.stemEn,
      q.labsText ? `\nLabs:\n${q.labsText}` : "",
      `\n${opts}`,
      q.hint ? `\nHint: ${q.hint}` : "",
      q.imageCitation ? `\nFigure Source: ${q.imageCitation}` : "",
      stars || reviewer ? `\n${[stars, reviewer].filter(Boolean).join(" · ")}` : "",
      tags ? `\n${tags}` : "",
      `\n${appUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    const bundle: ColabShareBundle = {
      schemaVersion: 1,
      app: "USLME-Colab-Q-bank",
      exportedAt: new Date().toISOString(),
      questions: [
        {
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
          reviewComment: q.reviewComment,
          lastReviewedBy: q.lastReviewedBy,
          lastReviewedAt: q.lastReviewedAt,
          tags: q.tags.map((t) => ({ name: t.name, category: t.category })),
        },
      ],
    };

    return {
      heading: `Share Question: ${q.title}`,
      text,
      shortText: `USMLE ${q.step}: ${q.clinicalSummary || q.stemEn.slice(0, 180)}...`,
      bundle,
      filename: `usmle_question_${q.id}.json`,
    };
  }

  if (payload.kind === "note") {
    const q = payload.question;
    const noteTitle = q?.title || payload.title || "USMLE Study Note";
    const stepLabel = q?.step || payload.step || "USMLE";
    const text = [
      `[USMLE Study Note] ${noteTitle}`,
      q?.clinicalSummary ? `Topic: ${q.clinicalSummary}` : "",
      `\n${payload.noteText}`,
      q?.reviewComment ? `\nReview Note: ${q.reviewComment}` : "",
      `\nShared via USLME-Colab-Q-bank · ${appUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    return {
      heading: `Share Study Note: ${noteTitle}`,
      text,
      shortText: `USMLE Study Note (${stepLabel}): ${payload.noteText.slice(0, 200)}`,
      bundle: null,
      filename: `usmle_note_${q?.id ?? "study"}.txt`,
    };
  }

  const c = payload.card;
  const text = [
    `[USMLE Flashcard · ${c.deckName || "USMLE High-Yield"}]`,
    `Q: ${c.front}`,
    c.back ? `A: ${c.back}` : "",
    c.imageCitation ? `Figure Source: ${c.imageCitation}` : "",
    `\nShared via USLME-Colab-Q-bank · ${appUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  const bundle: ColabShareBundle = {
    schemaVersion: 1,
    app: "USLME-Colab-Q-bank",
    exportedAt: new Date().toISOString(),
    decks: [{ name: c.deckName || "USMLE High-Yield", description: "" }],
    flashcards: [
      {
        deckName: c.deckName || "USMLE High-Yield",
        questionTitle: c.questionTitle ?? null,
        sourceExcerpt: c.sourceExcerpt,
        sourceType: c.sourceType,
        cardType: c.cardType,
        front: c.front,
        back: c.back,
        imageWebp: c.imageWebp,
        imageUrl: c.imageUrl,
        imageCitation: c.imageCitation,
      },
    ],
  };

  return {
    heading: "Share Flashcard",
    text,
    shortText: `USMLE Flashcard: ${c.front.slice(0, 200)}`,
    bundle,
    filename: `usmle_flashcard_${c.id}.json`,
  };
}

export const ShareModal: React.FC<ShareModalProps> = ({ payload, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!payload) return null;

  const { heading, text, shortText, bundle, filename } =
    buildShareContent(payload);

  const pageUrl =
    typeof window !== "undefined"
      ? window.location.href
      : "https://usmle-colab-qbank.app";

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shortText
  )}&url=${encodeURIComponent(pageUrl)}`;
  const linkedinUrl = `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodeURIComponent(
    text
  )}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    pageUrl
  )}&quote=${encodeURIComponent(text)}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = bundle ? JSON.stringify(bundle, null, 2) : text;
    const blob = new Blob([content], {
      type: bundle ? "application/json" : "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: heading,
          text,
          url: pageUrl,
        });
      } catch {
        // User cancelled native share
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="h-4 w-4 text-sky-700 dark:text-sky-400 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <pre className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
          {text}
        </pre>

        {/* Social Share Targets */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>

          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            X (Twitter)
          </a>

          <a
            href={linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300"
          >
            LinkedIn
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
          >
            Facebook
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied!" : "Copy Text"}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {bundle ? "Download .json" : "Download .txt"}
            </button>
          </div>

          {typeof navigator !== "undefined" && "share" in navigator && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share...
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
