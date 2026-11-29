import type { DeviceFormat } from "./deviceFormat";

export type HelpExperienceLevel = "beginner" | "intermediate" | "advanced";

export type HelpScreenId =
  | "bank"
  | "register"
  | "blocks"
  | "simulator"
  | "flashcards"
  | "notes"
  | "analytics"
  | "settings";

export type HelpGuideId =
  | "capture_ocr_media"
  | "blocks_tutor_translate"
  | "flashcards_notes_pdf"
  | "offline_drive_restore"
  | "checkin_tags_analytics";

export type HelpDeviceOverride = "auto" | DeviceFormat;

export interface HelpState {
  experienceLevel: HelpExperienceLevel;
  dismissedTipIds: HelpScreenId[];
  manualQuickStartIds: string[];
  quickStartCollapsed: boolean;
  devicePreviewOverride: HelpDeviceOverride;
}

const HELP_STORAGE_KEY = "usmle_colab_help_state_v1";

export const DEFAULT_HELP_STATE: HelpState = {
  experienceLevel: "beginner",
  dismissedTipIds: [],
  manualQuickStartIds: [],
  quickStartCollapsed: false,
  devicePreviewOverride: "auto",
};

export function loadHelpState(): HelpState {
  if (typeof window === "undefined") return DEFAULT_HELP_STATE;
  try {
    const raw = window.localStorage.getItem(HELP_STORAGE_KEY);
    if (!raw) return DEFAULT_HELP_STATE;
    const parsed = JSON.parse(raw) as Partial<HelpState>;
    const level: HelpExperienceLevel =
      parsed.experienceLevel === "intermediate" ||
      parsed.experienceLevel === "advanced"
        ? parsed.experienceLevel
        : "beginner";
    const deviceOverride: HelpDeviceOverride =
      parsed.devicePreviewOverride === "mobile" ||
      parsed.devicePreviewOverride === "tablet" ||
      parsed.devicePreviewOverride === "desktop"
        ? parsed.devicePreviewOverride
        : "auto";
    return {
      experienceLevel: level,
      dismissedTipIds: Array.isArray(parsed.dismissedTipIds)
        ? parsed.dismissedTipIds
        : [],
      manualQuickStartIds: Array.isArray(parsed.manualQuickStartIds)
        ? parsed.manualQuickStartIds
        : [],
      quickStartCollapsed: Boolean(parsed.quickStartCollapsed),
      devicePreviewOverride: deviceOverride,
    };
  } catch {
    return DEFAULT_HELP_STATE;
  }
}

export function saveHelpState(state: HelpState): HelpState {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HELP_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }
  return state;
}

export function setExperienceLevelState(
  prev: HelpState,
  experienceLevel: HelpExperienceLevel
): HelpState {
  return saveHelpState({ ...prev, experienceLevel });
}

export function setDevicePreviewOverrideState(
  prev: HelpState,
  devicePreviewOverride: HelpDeviceOverride
): HelpState {
  return saveHelpState({ ...prev, devicePreviewOverride });
}

export function dismissTipForScreenState(
  prev: HelpState,
  screenId: HelpScreenId
): HelpState {
  if (prev.dismissedTipIds.includes(screenId)) return prev;
  return saveHelpState({
    ...prev,
    dismissedTipIds: [...prev.dismissedTipIds, screenId],
  });
}

export function resetDismissedTipsState(prev: HelpState): HelpState {
  return saveHelpState({
    ...prev,
    dismissedTipIds: [],
  });
}

export function toggleManualQuickStartStepState(
  prev: HelpState,
  stepId: string
): HelpState {
  const exists = prev.manualQuickStartIds.includes(stepId);
  return saveHelpState({
    ...prev,
    manualQuickStartIds: exists
      ? prev.manualQuickStartIds.filter((id) => id !== stepId)
      : [...prev.manualQuickStartIds, stepId],
  });
}
