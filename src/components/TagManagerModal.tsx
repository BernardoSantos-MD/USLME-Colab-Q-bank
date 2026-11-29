import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tag as TagIcon,
  Trash2,
  X,
} from "lucide-react";
import type { TagCategory, TagWithUsage } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";

interface TagManagerModalProps {
  open: boolean;
  strings: UIStrings;
  onClose: () => void;
  loadTagsWithUsage: () => Promise<TagWithUsage[]>;
  onCreateTag: (name: string, category: TagCategory) => Promise<void>;
  onUpdateTag: (id: number, name: string, category: TagCategory) => Promise<void>;
  onDeleteTag: (id: number) => Promise<void>;
  onSyncOfficialTags?: () => Promise<void>;
}

const CATEGORIES: TagCategory[] = ["discipline", "system", "custom"];

export const TagManagerModal: React.FC<TagManagerModalProps> = ({
  open,
  strings,
  onClose,
  loadTagsWithUsage,
  onCreateTag,
  onUpdateTag,
  onDeleteTag,
  onSyncOfficialTags,
}) => {
  const [items, setItems] = useState<TagWithUsage[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"ALL" | TagCategory>("ALL");

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<TagCategory>("custom");
  const [busy, setBusy] = useState(false);
  const [syncingOfficial, setSyncingOfficial] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<TagCategory>("custom");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await loadTagsWithUsage();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDeleteId(null);
    setEditingId(null);
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const categoryLabel = (cat: TagCategory): string => {
    if (cat === "system") return strings.tagsManager.catSystem;
    if (cat === "discipline") return strings.tagsManager.catDiscipline;
    return strings.tagsManager.catCustom;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => {
      if (catFilter !== "ALL" && t.category !== catFilter) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, catFilter]);

  const grouped = useMemo(() => {
    const groups: Array<{ category: TagCategory; label: string; rows: TagWithUsage[] }> = [
      { category: "discipline", label: strings.tagsManager.groupSubjects, rows: [] },
      { category: "system", label: strings.tagsManager.groupSystems, rows: [] },
      { category: "custom", label: strings.tagsManager.groupCustom, rows: [] },
    ];
    for (const t of filtered) {
      const target = groups.find((g) => g.category === t.category) || groups[2];
      target.rows.push(t);
    }
    return groups.filter((g) => g.rows.length > 0);
  }, [filtered, strings.tagsManager]);

  if (!open) return null;

  const handleSyncOfficial = async () => {
    if (!onSyncOfficialTags) return;
    setSyncingOfficial(true);
    setError(null);
    setSyncSuccess(null);
    try {
      await onSyncOfficialTags();
      await refresh();
      setSyncSuccess(strings.tagsManager.syncOfficialSuccess);
      setTimeout(() => setSyncSuccess(null), 3500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSyncingOfficial(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      await onCreateTag(clean, newCategory);
      setNewName("");
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    const clean = editName.trim();
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      await onUpdateTag(id, clean, editCategory);
      setEditingId(null);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    setBusy(true);
    setError(null);
    try {
      await onDeleteTag(id);
      setConfirmDeleteId(null);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
              <TagIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {strings.tagsManager.modalTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {strings.tagsManager.modalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Create Tag Form */}
        <form
          onSubmit={handleCreate}
          className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60 space-y-2.5"
        >
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {strings.tagsManager.createLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={strings.tagsManager.namePlaceholder}
              className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="flex items-center gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as TagCategory)}
                aria-label={strings.tagsManager.categoryLabel}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy || !newName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {strings.tagsManager.saveBtn}
              </button>
            </div>
          </div>
          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}
          {onSyncOfficialTags && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200/70 bg-sky-50/70 px-3 py-2 dark:border-sky-900/50 dark:bg-sky-950/30">
              <div className="min-w-0 flex-1 text-[11px] text-slate-600 dark:text-slate-300">
                {syncSuccess ? (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {syncSuccess}
                  </span>
                ) : (
                  <span>{strings.tagsManager.syncOfficialDesc}</span>
                )}
              </div>
              <button
                type="button"
                disabled={syncingOfficial}
                onClick={() => void handleSyncOfficial()}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300"
              >
                {syncingOfficial ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                <span>{strings.tagsManager.syncOfficialBtn}</span>
              </button>
            </div>
          )}
        </form>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={strings.tagsManager.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto">
            {(["ALL", ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  catFilter === cat
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                }`}
              >
                {cat === "ALL" ? strings.tagsManager.allTagsFilter : categoryLabel(cat)}
              </button>
            ))}
          </div>
        </div>

        {/* Tags List (Grouped by Subjects, Systems, Custom) */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-500 gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {strings.tagsManager.emptyLabel}
            </div>
          ) : (
            grouped.map((grp) => (
              <div key={grp.category} className="pt-3">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 py-1.5 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-400">
                    {grp.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {grp.rows.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grp.rows.map((tag) => {
              const isEditing = editingId === tag.id;
              const isDeleting = confirmDeleteId === tag.id;
              return (
                <div
                  key={tag.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 min-w-[140px] rounded-md border border-sky-500 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as TagCategory)
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {categoryLabel(c)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy || !editName.trim()}
                        onClick={() => void handleSaveEdit(tag.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Check className="h-3 w-3" />
                        {strings.tagsManager.saveBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                      >
                        {strings.register.cancel}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {tag.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            · {categoryLabel(tag.category)}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {tag.questionCount}Q · {tag.flashcardCount} Cards ·{" "}
                          {tag.noteCount} Notes
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        {isDeleting ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-red-600 dark:text-red-400">
                              {strings.tagsManager.deleteConfirmTitle}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(tag.id)}
                              className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {strings.bank.yes}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                            >
                              {strings.bank.no}
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(tag.id);
                                setEditName(tag.name);
                                setEditCategory(tag.category);
                                setConfirmDeleteId(null);
                              }}
                              title={strings.tagsManager.editBtn}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(tag.id);
                                setEditingId(null);
                              }}
                              title={strings.tagsManager.deleteBtn}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
