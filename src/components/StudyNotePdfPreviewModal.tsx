import React, { useEffect, useMemo, useState } from "react";
import {
  FileText,
  LayoutGrid,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import type { NoteAttachmentLayout, StudyNote } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  DEFAULT_STUDY_BOOKLET_CONFIG,
  generateSingleStudyNotePdf,
  type CompiledStudyChapter,
  type StudyBookletConfig,
  buildStudyNotesPrintableHtml,
} from "../utils/studyNotesExport";
import { parseTagsList } from "../utils/noteReference";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "../utils/timezone";
import { parseVideoEmbedInfo, sanitizeExternalHttpUrl } from "../utils/sessionContinuity";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface StudyNotePdfPreviewModalProps {
  open: boolean;
  note: StudyNote | null;
  strings: UIStrings;
  author?: string;
  timezone?: string;
  onClose: () => void;
}

export const StudyNotePdfPreviewModal: React.FC<StudyNotePdfPreviewModalProps> = ({
  open,
  note,
  strings,
  author,
  timezone,
  onClose,
}) => {
  const [paperSize, setPaperSize] = useState<"a4" | "letter">("a4");
  const [layout, setLayout] = useState<NoteAttachmentLayout>(
    note?.attachmentLayout || "below"
  );
  const [includeImages, setIncludeImages] = useState(true);
  const [includeCitations, setIncludeCitations] = useState(true);
  const [includeAttachmentMeta, setIncludeAttachmentMeta] = useState(true);
  const [includeAudioTranscripts, setIncludeAudioTranscripts] = useState(true);
  const [includeTimestampsAndLocation, setIncludeTimestampsAndLocation] = useState(true);
  const [includeLinkedContext, setIncludeLinkedContext] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !note) return;
    setLayout(note.attachmentLayout || "below");
    setError(null);
  }, [open, note]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const activeTz = timezone || getConfiguredTimezone();

  const previewChapter = useMemo<CompiledStudyChapter | null>(() => {
    if (!note) return null;
    const imgs =
      note.images && note.images.length > 0
        ? note.images
        : note.imageWebp || note.imageUrl
        ? [
            {
              imageWebp: note.imageWebp ?? null,
              imageUrl: note.imageUrl || "",
              imageCitation: note.imageCitation || "",
            },
          ]
        : [];
    return {
      id: `sn_${note.id}`,
      kind: "standalone",
      title: note.title.trim() || `Study Note #${note.id}`,
      referenceCode: note.referenceCode || "",
      step: note.step,
      tags: note.tagsText,
      tagList: parseTagsList(note.tagsText),
      content: note.content,
      linkedQuestionTitle: note.questionTitle ?? undefined,
      images: imgs,
      attachments: note.attachments ?? [],
      coverImageIndex: note.coverImageIndex ?? 0,
      createdAt: note.createdAt,
      createdLocation: note.createdLocation || "",
      attachmentLayout: layout,
      audioClips: note.audioClips ?? [],
      updatedAt: note.updatedAt || note.createdAt,
    };
  }, [note, layout]);

  if (!open || !note || !previewChapter) return null;

  const configOverrides: Partial<StudyBookletConfig> = {
    paperSize,
    attachmentLayout: layout,
    includeImages,
    includeCitations,
    includeAttachmentMeta,
    includeAudioTranscripts,
    includeTimestampsAndLocation,
    includeLinkedContext,
    timezone: activeTz,
  };

  const handleDownloadPdf = async () => {
    setGenerating(true);
    setError(null);
    try {
      const blob = await generateSingleStudyNotePdf({
        note,
        strings,
        author,
        configOverrides,
      });
      const slug = (note.referenceCode || note.title || `note_${note.id}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, "_")
        .replace(/^_+|_+$/g, "");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug || "study_note"}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate PDF.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePrint = () => {
    const html = buildStudyNotesPrintableHtml({
      chapters: [previewChapter],
      config: {
        ...DEFAULT_STUDY_BOOKLET_CONFIG,
        bookTitle: previewChapter.title,
        author: author || "",
        includeCover: false,
        includeToc: false,
        ...configOverrides,
      },
      strings,
    });
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.className = "fixed right-0 bottom-0 h-0 w-0 border-0 opacity-0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 250);
  };

  const imgAtts = (note.attachments ?? []).filter((a) => a.kind === "image");
  const previewImages =
    imgAtts.length > 0
      ? imgAtts.map((a) => ({
          src: a.mediaWebp || a.mediaUrl || "",
          title: a.title || "",
          description: a.description || "",
          comments: a.comments || "",
          citation: a.sourceCitation || "",
        }))
      : previewChapter.images.map((im) => ({
          src: im.imageWebp || im.imageUrl || "",
          title: im.title || "",
          description: im.description || im.caption || "",
          comments: im.comments || "",
          citation: im.imageCitation || "",
        }));
  const validPreviewImgs = previewImages.filter((x) => Boolean(x.src));
  const nonImgAtts = (note.attachments ?? []).filter(
    (a) => a.kind !== "image" && Boolean(sanitizeExternalHttpUrl(a.mediaUrl))
  );
  const transcribedClips = (note.audioClips ?? []).filter((c) =>
    Boolean((c.transcript || "").trim())
  );

  const renderPreviewImages = () => {
    if (!includeImages || validPreviewImgs.length === 0) return null;
    const isGrid = layout === "grid" && validPreviewImgs.length > 1;
    return (
      <div
        className={
          isGrid
            ? "grid grid-cols-1 sm:grid-cols-2 gap-3"
            : "space-y-3"
        }
      >
        {validPreviewImgs.map((im, idx) => (
          <figure
            key={`prev-img-${idx}`}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 space-y-1"
          >
            <img
              src={im.src}
              alt={im.title || previewChapter.title}
              referrerPolicy="no-referrer"
              className="max-h-52 w-full rounded object-contain bg-white"
            />
            {includeAttachmentMeta && im.title.trim() && (
              <div className="text-[11px] font-bold text-slate-900">
                {im.title}
              </div>
            )}
            {includeAttachmentMeta && im.description.trim() && (
              <p className="text-[11px] text-slate-600">{im.description}</p>
            )}
            {includeAttachmentMeta && im.comments.trim() && (
              <p className="text-[11px] text-sky-900 bg-sky-50/70 rounded px-2 py-1">
                {im.comments}
              </p>
            )}
            {includeCitations && im.citation.trim() && (
              <figcaption className="text-[10px] italic text-slate-500">
                Fig. {idx + 1} · {strings.media.sourcePrefix}: {im.citation}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.notes.pdfPreviewTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 truncate dark:text-slate-100">
              <FileText className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
              <span className="truncate">{strings.notes.pdfPreviewTitle}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate dark:text-slate-400">
              {strings.notes.pdfPreviewSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.pdfExport.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Controls */}
          <div className="w-full lg:w-[320px] shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/80 p-4 space-y-4 dark:border-slate-800 dark:bg-slate-950/60 max-h-[40vh] lg:max-h-none">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <LayoutGrid className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>{strings.notesView.attachmentLayoutLabel}</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["below", strings.notesView.layoutBelow],
                    ["grid", strings.notesView.layoutGrid],
                    ["list_right", strings.notesView.layoutListRight],
                    ["list_left", strings.notesView.layoutListLeft],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setLayout(val)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium text-left cursor-pointer ${
                      layout === val
                        ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {strings.notesBooklet.paperSizeLabel}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                {(["a4", "letter"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPaperSize(sz)}
                    className={`min-h-[30px] rounded-md text-xs font-medium uppercase cursor-pointer ${
                      paperSize === sz
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeImages}
                  onChange={(e) => setIncludeImages(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeImagesOption}</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeAttachmentMeta}
                  onChange={(e) => setIncludeAttachmentMeta(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeAttachmentMeta}</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeCitations}
                  onChange={(e) => setIncludeCitations(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeCitationsOption}</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeAudioTranscripts}
                  onChange={(e) => setIncludeAudioTranscripts(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeAudioTranscripts}</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeTimestampsAndLocation}
                  onChange={(e) =>
                    setIncludeTimestampsAndLocation(e.target.checked)
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeTimestampsLocation}</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeLinkedContext}
                  onChange={(e) => setIncludeLinkedContext(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-700"
                />
                <span>{strings.notes.includeLinkedContextOption}</span>
              </label>
            </div>
          </div>

          {/* Paper Live Preview */}
          <div className="flex-1 overflow-y-auto bg-slate-100/90 p-3 sm:p-6 dark:bg-slate-950">
            <article className="mx-auto max-w-[700px] rounded-lg border border-slate-300 bg-white p-5 sm:p-8 shadow-sm text-slate-900 space-y-4">
              <div className="border-b border-slate-200 pb-3 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-sky-700">
                  <span>{note.step}</span>
                  {note.referenceCode && (
                    <span className="font-mono text-slate-500 normal-case">
                      · {note.referenceCode}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {previewChapter.title}
                </h3>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                  {includeLinkedContext && note.tagsText && (
                    <span className="font-sans">Tags: {note.tagsText}</span>
                  )}
                  {includeTimestampsAndLocation && (
                    <span>
                      · {formatDateTimeInTimezone(note.createdAt, activeTz)}
                    </span>
                  )}
                  {includeTimestampsAndLocation && note.createdLocation && (
                    <span className="font-sans">· {note.createdLocation}</span>
                  )}
                  {includeLinkedContext && note.questionTitle && (
                    <span className="font-sans">· Ref: {note.questionTitle}</span>
                  )}
                </div>
              </div>

              {(layout === "list_right" || layout === "list_left") &&
              includeImages &&
              validPreviewImgs.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div
                    className={`md:col-span-7 min-w-0 ${
                      layout === "list_left" ? "md:order-2" : ""
                    }`}
                  >
                    <MarkdownRenderer content={note.content} className="text-slate-800" />
                  </div>
                  <div
                    className={`md:col-span-5 min-w-0 ${
                      layout === "list_left" ? "md:order-1" : ""
                    }`}
                  >
                    {renderPreviewImages()}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <MarkdownRenderer content={note.content} className="text-slate-800" />
                  {renderPreviewImages()}
                </div>
              )}

              {nonImgAtts.length > 0 && (
                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <div className="text-xs font-bold text-sky-900">
                    {strings.notes.attachmentsSectionTitle}
                  </div>
                  {nonImgAtts.map((att, idx) => {
                    const safeUrl = sanitizeExternalHttpUrl(att.mediaUrl)!;
                    const vid = att.kind === "video" ? parseVideoEmbedInfo(safeUrl) : null;
                    return (
                      <div
                        key={`ext-${idx}`}
                        className="flex flex-col sm:flex-row gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                      >
                        {includeImages && vid?.thumbnailUrl && (
                          <img
                            src={vid.thumbnailUrl}
                            alt={att.title || "Video thumbnail"}
                            referrerPolicy="no-referrer"
                            className="h-16 w-28 shrink-0 rounded object-cover border border-slate-200"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {includeAttachmentMeta && att.title && (
                            <div className="font-semibold text-slate-900">
                              {att.title}
                              {att.timestampLabel ? ` (${att.timestampLabel})` : ""}
                            </div>
                          )}
                          {includeAttachmentMeta && att.description && (
                            <p className="text-[11px] text-slate-600">{att.description}</p>
                          )}
                          {includeAttachmentMeta && att.comments && (
                            <p className="text-[11px] text-sky-900">{att.comments}</p>
                          )}
                          {includeCitations && att.sourceCitation && (
                            <p className="text-[10px] italic text-slate-500">
                              {strings.media.sourcePrefix}: {att.sourceCitation}
                            </p>
                          )}
                          <div className="truncate font-mono text-[10px] text-sky-700">
                            {safeUrl}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {includeAudioTranscripts && transcribedClips.length > 0 && (
                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <div className="text-xs font-bold text-sky-900">
                    {strings.notesView.voiceClipsLabel}
                  </div>
                  {transcribedClips.map((clip) => (
                    <div
                      key={clip.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1"
                    >
                      <div className="font-mono text-[10px] text-slate-500">
                        {formatDateTimeInTimezone(clip.createdAt, activeTz)} ·{" "}
                        {clip.durationSec}s
                      </div>
                      <p className="text-slate-800 whitespace-pre-wrap">
                        {clip.transcript}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-red-600 dark:text-red-400">
            {error || ""}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{strings.notes.printPdfBtn}</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer dark:bg-sky-600"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>
                {generating
                  ? strings.notesBooklet.generatingPdf
                  : strings.notes.downloadPdfBtn}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
