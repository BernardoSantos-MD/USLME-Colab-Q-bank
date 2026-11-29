import React from "react";
import { BookOpen, Plus, X } from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type { UIStrings } from "../i18n/translations";

interface MarkdownGuideModalProps {
  open: boolean;
  onClose: () => void;
  onInsertSnippet: (snippet: string) => void;
  strings: UIStrings["notes"]["markdownGuideModal"];
}

export const MarkdownGuideModal: React.FC<MarkdownGuideModalProps> = ({
  open,
  onClose,
  onInsertSnippet,
  strings,
}) => {
  if (!open) return null;

  const sections: Array<{
    groupTitle: string;
    items: Array<{ label: string; syntax: string; preview: string }>;
  }> = [
    {
      groupTitle: strings.groupEmphasis,
      items: [
        { label: strings.boldLabel, syntax: "**texto em negrito**", preview: "**texto em negrito**" },
        { label: strings.italicLabel, syntax: "*texto em itálico*", preview: "*texto em itálico*" },
        { label: strings.underlineLabel, syntax: "<u>texto sublinhado</u>", preview: "<u>texto sublinhado</u>" },
        { label: strings.strikeLabel, syntax: "~~removido~~", preview: "~~removido~~" },
        { label: strings.inlineCodeLabel, syntax: "`pH < 7.35`", preview: "`pH < 7.35`" },
      ],
    },
    {
      groupTitle: strings.groupStructure,
      items: [
        { label: strings.h1Label, syntax: "# Título Principal", preview: "# Título Principal" },
        { label: strings.h2Label, syntax: "## Subtítulo", preview: "## Subtítulo" },
        { label: strings.bulletLabel, syntax: "- Ponto-chave", preview: "- Ponto-chave" },
        { label: strings.numberedLabel, syntax: "1. Primeiro passo", preview: "1. Primeiro passo" },
        { label: strings.checklistLabel, syntax: "- [ ] Revisar critério", preview: "- [ ] Revisar critério" },
        { label: strings.quoteLabel, syntax: "> Pérola clínica de alta incidência", preview: "> Pérola clínica de alta incidência" },
      ],
    },
    {
      groupTitle: strings.groupTablesLinks,
      items: [
        {
          label: strings.tableLabel,
          syntax: "| Achado | Causa |\n| --- | --- |\n| S3 | Sobrecarga de volume |",
          preview: "| Achado | Causa |\n| --- | --- |\n| S3 | Sobrecarga de volume |",
        },
        {
          label: strings.linkLabel,
          syntax: "[Referência](https://pubmed.ncbi.nlm.nih.gov/)",
          preview: "[Referência](https://pubmed.ncbi.nlm.nih.gov/)",
        },
        {
          label: strings.crossRefLabel,
          syntax: "[[Nota:#CAR202611250810]]",
          preview: "[[Nota:#CAR202611250810]]",
        },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-sky-700 shrink-0 dark:text-sky-400" />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-900 truncate dark:text-slate-100">
                {strings.title}
              </h2>
              <p className="text-[11px] text-slate-500 truncate dark:text-slate-400">
                {strings.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {sections.map((sec) => (
            <div key={sec.groupTitle} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {sec.groupTitle}
              </h3>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/40 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                {sec.items.map((item) => (
                  <div
                    key={item.label}
                    className="grid gap-3 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-5 space-y-1 min-w-0">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {item.label}
                      </div>
                      <pre className="overflow-x-auto rounded bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-100">
                        <code>{item.syntax}</code>
                      </pre>
                    </div>
                    <div className="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                      <MarkdownRenderer content={item.preview} compact />
                    </div>
                    <div className="sm:col-span-2 flex sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onInsertSnippet(item.syntax);
                          onClose();
                        }}
                        className="inline-flex w-fit items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{strings.insertBtn}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
