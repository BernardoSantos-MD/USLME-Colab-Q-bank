import React, { useState } from "react";
import { X, Search } from "lucide-react";
import { USMLE_LAB_VALUES } from "../data/labValues";

interface LabValuesModalProps {
  open: boolean;
  onClose: () => void;
}

export const LabValuesModal: React.FC<LabValuesModalProps> = ({
  open,
  onClose,
}) => {
  const [query, setQuery] = useState("");

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = USMLE_LAB_VALUES.map((cat) => ({
    ...cat,
    items: cat.items.filter(
      (item) =>
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        cat.category.toLowerCase().includes(q)
    ),
  })).filter((cat) => cat.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Valores de Referência USMLE"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              USMLE Normal Laboratory Values
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Consulta rápida offline disponível durante o bloco
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-6 py-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar exame (ex: Potassium, TSH, pH, MCV)..."
              autoFocus
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Nenhum exame encontrado para "{query}".
            </p>
          ) : (
            filtered.map((cat) => (
              <div key={cat.category}>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                  {cat.category}
                </h3>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {cat.items.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.name}
                      </span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                        {item.reference}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
