import React from "react";
import {
  BookOpen,
  EyeOff,
  Lightbulb,
  Monitor,
  Smartphone,
  Sparkles,
  Tablet,
} from "lucide-react";
import type { UILanguage } from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { getHelpCatalog } from "../data/helpGuides";
import type { DeviceFormat } from "../utils/deviceFormat";
import type {
  HelpExperienceLevel,
  HelpGuideId,
  HelpScreenId,
} from "../utils/helpState";

interface ContextualTipBannerProps {
  screenId: HelpScreenId;
  uiLang: UILanguage;
  deviceFormat: DeviceFormat;
  experienceLevel: HelpExperienceLevel;
  dismissedTipIds: HelpScreenId[];
  strings: UIStrings["help"];
  onOpenGuide: (guideId: HelpGuideId) => void;
  onDismissScreen: (screenId: HelpScreenId) => void;
  onSwitchAdvanced: () => void;
}

export const ContextualTipBanner: React.FC<ContextualTipBannerProps> = ({
  screenId,
  uiLang,
  deviceFormat,
  experienceLevel,
  dismissedTipIds,
  strings,
  onOpenGuide,
  onDismissScreen,
  onSwitchAdvanced,
}) => {
  if (
    experienceLevel === "advanced" ||
    dismissedTipIds.includes(screenId)
  ) {
    return null;
  }

  const catalog = getHelpCatalog(uiLang);
  const tip = catalog.screenTips[screenId];
  if (!tip) return null;

  const isBeginner = experienceLevel === "beginner";
  const title = isBeginner ? tip.beginnerTitle : tip.intermediateTitle;
  const body = isBeginner ? tip.beginnerBody : tip.intermediateBody;
  const deviceHint = tip.deviceHint?.[deviceFormat];
  const deviceLabel =
    deviceFormat === "mobile"
      ? strings.deviceMobile
      : deviceFormat === "tablet"
        ? strings.deviceTablet
        : strings.deviceDesktop;
  const DeviceIcon =
    deviceFormat === "mobile"
      ? Smartphone
      : deviceFormat === "tablet"
        ? Tablet
        : Monitor;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-8">
      <div className="flex flex-col gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-sky-900/60 dark:bg-sky-950/30">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
            {isBeginner ? (
              <Lightbulb className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              <span>{title}</span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                <DeviceIcon className="h-3 w-3" />
                {deviceLabel}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {body}
              {deviceHint ? (
                <span className="block mt-0.5 text-[11px] font-medium text-sky-900/85 dark:text-sky-200/90">
                  {deviceHint}
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pl-3">
          <button
            type="button"
            onClick={() => onOpenGuide(tip.guideId)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 border border-sky-200 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{strings.tipOpenGuide}</span>
          </button>

          <button
            type="button"
            onClick={() => onDismissScreen(screenId)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>{strings.tipDismissScreen}</span>
          </button>

          <button
            type="button"
            onClick={onSwitchAdvanced}
            className="min-h-[34px] px-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:underline cursor-pointer dark:text-slate-400 dark:hover:text-slate-200"
          >
            {strings.tipSwitchAdvanced}
          </button>
        </div>
      </div>
    </div>
  );
};
