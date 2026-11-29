import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  FileCode2,
  FileText,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import type { NoteAttachmentLayout, Question, StudyNote } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  buildStudyNotesPrintableHtml,
  compileStudyChapters,
  generateStudyNotesBlogHtml,
  generateStudyNotesEpub,
  generateStudyNotesPdf,
  loadStudyBookletConfig,
  saveStudyBookletConfig,
  type NotesExportScope,
  type NotesSortOrder,
  type NotesStepFilter,
  type StudyBookletConfig,
} from "../utils/studyNotesExport";
import { parseTagsList } from "../utils/noteReference";
import { formatDateTimeInTimezone, getConfiguredTimezone } from "../utils/timezone";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface StudyNotesExportModalProps {
  open: boolean;
  studyNotes: StudyNote[];
  questions: Question[];
  strings: UIStrings;
  uiLang: string;
  defaultAuthor?: string;
  timezone?: string;
  onClose: () => void;
}

export const StudyNotesExportModal: React.FC<StudyNotesExportModalProps> = ({
  open,
  studyNotes,
  questions,
  strings,
  uiLang,
  defaultAuthor,
  timezone,
  onClose,
}) => {
  const [config, setConfig] = useState<StudyBookletConfig>(() =>
    loadStudyBookletConfig(defaultAuthor)
  );
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingEpub, setGeneratingEpub] = useState(false);
  const [generatingBlog, setGeneratingBlog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const availableTags = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of studyNotes) {
      for (const t of parseTagsList(n.tagsText)) {
        const key = t.toLowerCase();
        if (!map.has(key)) map.set(key, t);
      }
    }
    for (const q of questions) {
      if (!q.notes.trim()) continue;
      for (const t of q.tags) {
        const key = t.name.trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, t.name.trim());
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [studyNotes, questions]);

  const chapters = useMemo(
    () => compileStudyChapters({ studyNotes, questions, config }),
    [studyNotes, questions, config]
  );

  const selectedChapters = useMemo(
    () => chapters.filter((ch) => !excludedIds.has(ch.id)),
    [chapters, excludedIds]
  );

  if (!open) return null;

  const updateConfig = (patch: Partial<StudyBookletConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveStudyBookletConfig(next);
      return next;
    });
  };

  const toggleTagFilter = (tag: string) => {
    const lower = tag.toLowerCase();
    const exists = config.selectedTags.some((t) => t.toLowerCase() === lower);
    updateConfig({
      selectedTags: exists
        ? config.selectedTags.filter((t) => t.toLowerCase() !== lower)
        : [...config.selectedTags, tag],
    });
  };

  const toggleChapter = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allChaptersSelected =
    chapters.length > 0 && selectedChapters.length === chapters.length;

  const toggleSelectAllChapters = () => {
    if (allChaptersSelected) {
      setExcludedIds(new Set(chapters.map((c) => c.id)));
    } else {
      setExcludedIds(new Set());
    }
  };

  const nb = strings.notesBooklet;

  const safeFileSlug =
    config.bookTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_+|_+$/g, "") || "usmle_study_compendium";
  const activeTz = timezone || getConfiguredTimezone();
  const dateStr = formatDateTimeInTimezone(new Date(), activeTz, {
    dateOnly: true,
  });
  const effectiveConfig: StudyBookletConfig = {
    ...config,
    timezone: activeTz,
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPdf = async () => {
    if (selectedChapters.length === 0) return;
    setGeneratingPdf(true);
    setError(null);
    try {
      const blob = await generateStudyNotesPdf({
        chapters: selectedChapters,
        config: effectiveConfig,
        strings,
      });
      triggerDownload(blob, `${safeFileSlug}_${dateStr}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF generation failed.");
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDownloadEpub = async () => {
    if (selectedChapters.length === 0) return;
    setGeneratingEpub(true);
    setError(null);
    try {
      const blob = await generateStudyNotesEpub({
        chapters: selectedChapters,
        config: effectiveConfig,
        lang: uiLang,
      });
      triggerDownload(blob, `${safeFileSlug}_${dateStr}.epub`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "EPUB generation failed.");
    } finally {
      setGeneratingEpub(false);
    }
  };

  const handleDownloadBlogHtml = () => {
    if (selectedChapters.length === 0) return;
    setGeneratingBlog(true);
    setError(null);
    try {
      const blob = generateStudyNotesBlogHtml({
        chapters: selectedChapters,
        config: effectiveConfig,
        strings,
        lang: uiLang,
      });
      triggerDownload(blob, `${safeFileSlug}_${dateStr}_article.html`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Blog HTML generation failed."
      );
    } finally {
      setGeneratingBlog(false);
    }
  };

  const handlePrint = () => {
    if (selectedChapters.length === 0) return;
    const html = buildStudyNotesPrintableHtml({
      chapters: selectedChapters,
      config: effectiveConfig,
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

  const isBusy = generatingPdf || generatingEpub || generatingBlog;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={nb.modalTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-slate-900 truncate dark:text-slate-100">
              <BookOpen className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
              <span className="truncate">{nb.modalTitle}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {selectedChapters.length}/{chapters.length}
              </span>{" "}
              {nb.chaptersLabel} · {nb.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.pdfExport.close}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Left Settings */}
          <div className="w-full lg:w-[390px] shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4 dark:border-slate-800 dark:bg-slate-950/60 max-h-[45vh] lg:max-h-none">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {nb.bookTitleLabel}
              </label>
              <input
                type="text"
                value={config.bookTitle}
                onChange={(e) => updateConfig({ bookTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {nb.authorLabel}
              </label>
              <input
                type="text"
                value={config.author}
                onChange={(e) => updateConfig({ author: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {nb.scopeLabel}
              </label>
              <select
                value={config.scope}
                onChange={(e) =>
                  updateConfig({ scope: e.target.value as NotesExportScope })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{nb.scopeAll}</option>
                <option value="standalone">{nb.scopeStandalone}</option>
                <option value="question">{nb.scopeQuestion}</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {nb.stepFilterLabel}
                </label>
                <select
                  value={config.stepFilter}
                  onChange={(e) =>
                    updateConfig({
                      stepFilter: e.target.value as NotesStepFilter,
                    })
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="ALL">All Steps</option>
                  <option value="Step 1">Step 1</option>
                  <option value="Step 2 CK">Step 2 CK</option>
                  <option value="Step 3">Step 3</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {nb.sortByLabel}
                </label>
                <select
                  value={config.sortBy}
                  onChange={(e) =>
                    updateConfig({ sortBy: e.target.value as NotesSortOrder })
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="step">{nb.sortStep}</option>
                  <option value="title">{nb.sortTitle}</option>
                  <option value="recent">{nb.sortRecent}</option>
                </select>
              </div>
            </div>

            {/* Tag Filter */}
            {availableTags.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {nb.filterTagsLabel}
                  </span>
                  {config.selectedTags.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateConfig({ selectedTags: [] })}
                      className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer whitespace-nowrap dark:text-sky-400"
                    >
                      {nb.allTagsOption}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateConfig({ selectedTags: [] })}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                      config.selectedTags.length === 0
                        ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {nb.allTagsOption}
                  </button>
                  {availableTags.map((tag) => {
                    const active = config.selectedTags.some(
                      (t) => t.toLowerCase() === tag.toLowerCase()
                    );
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTagFilter(tag)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? "border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chapter Selection */}
            {chapters.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {nb.chaptersSelectionLabel} ({selectedChapters.length}/
                    {chapters.length})
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAllChapters}
                    className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer whitespace-nowrap dark:text-sky-400"
                  >
                    {nb.selectAllChapters}
                  </button>
                </div>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
                  {chapters.map((ch) => {
                    const checked = !excludedIds.has(ch.id);
                    return (
                      <label
                        key={ch.id}
                        className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-700 cursor-pointer hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChapter(ch.id)}
                          className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-sky-700"
                        />
                        <span className="min-w-0 flex-1 truncate">{ch.title}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          {ch.step}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {nb.paperSizeLabel}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                {(["a4", "letter"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateConfig({ paperSize: sz })}
                    className={`min-h-[32px] rounded-md text-xs font-medium uppercase cursor-pointer ${
                      config.paperSize === sz
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                {strings.notesView.attachmentLayoutLabel}
              </label>
              <select
                value={config.attachmentLayout || "below"}
                onChange={(e) =>
                  updateConfig({
                    attachmentLayout: e.target.value as NoteAttachmentLayout,
                  })
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="below">{strings.notesView.layoutBelow}</option>
                <option value="grid">{strings.notesView.layoutGrid}</option>
                <option value="list_right">{strings.notesView.layoutListRight}</option>
                <option value="list_left">{strings.notesView.layoutListLeft}</option>
              </select>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {nb.optionsLabel}
              </h3>
              {(
                [
                  ["includeCover", nb.includeCover],
                  ["includeToc", nb.includeToc],
                  ["includeImages", nb.includeImages],
                  ["includeCitations", nb.includeCitations],
                  ["includeAttachmentMeta", strings.notes.includeAttachmentMeta],
                  ["includeAudioTranscripts", strings.notes.includeAudioTranscripts],
                  ["includeTimestampsAndLocation", strings.notes.includeTimestampsLocation],
                  ["includeLinkedContext", nb.includeLinkedContext],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(config[key])}
                    onChange={(e) => updateConfig({ [key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex min-h-0 flex-1 flex-col bg-slate-100/80 dark:bg-slate-950">
            <div className="border-b border-slate-200 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-100">
              {nb.previewTitle}
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {selectedChapters.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  {nb.emptyWarning}
                </div>
              ) : (
                <div className="mx-auto max-w-[680px] space-y-5">
                  {config.includeCover && (
                    <div className="rounded-lg border border-slate-300 bg-white p-6 shadow-sm text-slate-900 dark:border-slate-700">
                      <div className="h-1.5 w-full rounded-sm bg-sky-900 mb-5" />
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        USLME-Colab-Q-bank · Compendium
                      </div>
                      <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                        {config.bookTitle || "USMLE Study Compendium"}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {config.author} · {selectedChapters.length}{" "}
                        {nb.chaptersLabel} · {dateStr}
                      </p>
                    </div>
                  )}

                  {config.includeToc && (
                    <div className="rounded-lg border border-slate-300 bg-white p-5 shadow-sm text-slate-900 dark:border-slate-700">
                      <h4 className="border-b border-slate-200 pb-2 text-sm font-bold text-sky-900">
                        {nb.tocHeading}
                      </h4>
                      <div className="mt-2 space-y-1.5">
                        {selectedChapters.slice(0, 12).map((ch, idx) => (
                          <div
                            key={ch.id}
                            className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1 text-xs"
                          >
                            <span className="truncate font-medium text-slate-800">
                              {String(idx + 1).padStart(2, "0")}. {ch.title}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-slate-500">
                              {[ch.referenceCode, ch.step]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </div>
                        ))}
                        {selectedChapters.length > 12 && (
                          <p className="pt-1 text-[11px] text-slate-500">
                            +{selectedChapters.length - 12} {nb.chaptersLabel}...
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* First 4 Chapters Preview with formatted Markdown & all images */}
                  {selectedChapters.slice(0, 4).map((ch, idx) => (
                    <article
                      key={ch.id}
                      className="rounded-lg border border-slate-300 bg-white p-5 shadow-sm text-slate-900 dark:border-slate-700 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-sky-700">
                        <span>
                          {String(idx + 1).padStart(2, "0")}. {ch.step}
                        </span>
                        {ch.referenceCode && (
                          <span className="font-mono text-slate-500 normal-case">
                            · {ch.referenceCode}
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-base font-bold text-slate-900">
                        {ch.title}
                      </h4>
                      {(ch.tags ||
                        (config.includeLinkedContext &&
                          ch.linkedQuestionTitle)) && (
                        <p className="text-[11px] text-slate-500">
                          {[
                            ch.tags ? `Tags: ${ch.tags}` : "",
                            config.includeLinkedContext &&
                            ch.linkedQuestionTitle
                              ? `Ref: ${ch.linkedQuestionTitle}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                      <div className="text-slate-800">
                        <MarkdownRenderer
                          content={
                            ch.content.length > 900
                              ? `${ch.content.slice(0, 900)}\n\n...`
                              : ch.content
                          }
                          compact
                        />
                      </div>
                      {config.includeImages && ch.images.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2 pt-1">
                          {ch.images.map((im, imgIdx) => {
                            const src = im.imageWebp || im.imageUrl;
                            if (!src) return null;
                            return (
                              <figure key={`${ch.id}-img-${imgIdx}`} className="space-y-1">
                                <img
                                  src={src}
                                  alt={`${ch.title} (${imgIdx + 1})`}
                                  referrerPolicy="no-referrer"
                                  className="max-h-40 rounded border border-slate-200 object-contain"
                                />
                                {config.includeCitations && im.imageCitation && (
                                  <figcaption className="text-[11px] italic text-slate-500">
                                    Fig. {imgIdx + 1} · {strings.media.sourcePrefix}:{" "}
                                    {im.imageCitation}
                                  </figcaption>
                                )}
                              </figure>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-red-600 dark:text-red-400">
            {error ? error : ""}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedChapters.length === 0}
              onClick={handlePrint}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{nb.printBtn}</span>
            </button>
            <button
              type="button"
              disabled={isBusy || selectedChapters.length === 0}
              onClick={handleDownloadBlogHtml}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {generatingBlog ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileCode2 className="h-3.5 w-3.5" />
              )}
              <span>
                {generatingBlog ? nb.generatingBlog : nb.downloadBlogHtml}
              </span>
            </button>
            <button
              type="button"
              disabled={isBusy || selectedChapters.length === 0}
              onClick={handleDownloadEpub}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-700 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200"
            >
              {generatingEpub ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BookOpen className="h-3.5 w-3.5" />
              )}
              <span>{generatingEpub ? nb.generatingEpub : nb.downloadEpub}</span>
            </button>
            <button
              type="button"
              disabled={isBusy || selectedChapters.length === 0}
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
            >
              {generatingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>{generatingPdf ? nb.generatingPdf : nb.downloadPdf}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

