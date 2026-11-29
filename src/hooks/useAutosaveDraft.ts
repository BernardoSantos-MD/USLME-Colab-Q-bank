import { useCallback, useEffect, useRef, useState } from "react";
import type { DraftEntityType } from "../types/qbank";
import { deleteDraftForTarget, upsertDraft } from "../db/extendedDb";

export type AutosaveIndicatorState = "idle" | "editing" | "saving" | "saved";

interface UseAutosaveDraftOptions {
  enabled: boolean;
  entityType: DraftEntityType;
  targetId?: number | null;
  initialDraftId?: number | null;
  hasContent: boolean;
  titlePreview: string;
  serializedPayload: string;
  debounceMs?: number;
  onDraftsChanged?: () => void;
}

export function useAutosaveDraft({
  enabled,
  entityType,
  targetId = null,
  initialDraftId = null,
  hasContent,
  titlePreview,
  serializedPayload,
  debounceMs = 1500,
  onDraftsChanged,
}: UseAutosaveDraftOptions) {
  const [draftId, setDraftId] = useState<number | null>(initialDraftId);
  const [status, setStatus] = useState<AutosaveIndicatorState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string>("");

  const draftIdRef = useRef<number | null>(initialDraftId);
  const lastSavedPayloadRef = useRef<string>("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    draftIdRef.current = draftId;
  }, [draftId]);

  useEffect(() => {
    if (initialDraftId !== undefined) {
      setDraftId(initialDraftId);
      draftIdRef.current = initialDraftId;
    }
  }, [initialDraftId]);

  // Reset baseline when target item changes
  const resetBaseline = useCallback((baselinePayload?: string, newDraftId?: number | null) => {
    lastSavedPayloadRef.current = baselinePayload ?? "";
    if (newDraftId !== undefined) {
      setDraftId(newDraftId);
      draftIdRef.current = newDraftId;
    }
    setStatus("idle");
  }, []);

  const clearCurrentDraft = useCallback(async () => {
    const idToClear = draftIdRef.current;
    draftIdRef.current = null;
    setDraftId(null);
    lastSavedPayloadRef.current = "";
    setStatus("idle");
    if (idToClear || targetId !== null) {
      await deleteDraftForTarget(entityType, targetId, idToClear);
      onDraftsChanged?.();
    }
  }, [entityType, onDraftsChanged, targetId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (!hasContent) {
      return;
    }
    if (serializedPayload === lastSavedPayloadRef.current) {
      return;
    }

    setStatus("editing");
    const timer = window.setTimeout(() => {
      void (async () => {
        if (!mountedRef.current) return;
        setStatus("saving");
        try {
          const saved = await upsertDraft({
            id: draftIdRef.current,
            entityType,
            targetId,
            titlePreview,
            payloadJson: serializedPayload,
            status: "active",
          });
          if (!mountedRef.current) return;
          draftIdRef.current = saved.id;
          setDraftId(saved.id);
          lastSavedPayloadRef.current = serializedPayload;
          setLastSavedAt(saved.updatedAt);
          setStatus("saved");
          onDraftsChanged?.();
        } catch {
          if (mountedRef.current) {
            setStatus("idle");
          }
        }
      })();
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [
    debounceMs,
    enabled,
    entityType,
    hasContent,
    onDraftsChanged,
    serializedPayload,
    targetId,
    titlePreview,
  ]);

  return {
    draftId,
    setDraftId,
    status,
    lastSavedAt,
    resetBaseline,
    clearCurrentDraft,
  };
}
