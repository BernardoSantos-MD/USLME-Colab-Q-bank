import React, { useEffect, useState } from "react";
import {
  Camera,
  Check,
  Clock,
  Database,
  FileDown,
  FileText,
  Image as ImageIcon,
  Layers,
  Link2,
  Mic,
  Monitor,
  Nfc,
  Pause,
  Play,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Tag,
  Trash2,
} from "lucide-react";
import type { HelpGuideItem } from "../data/helpGuides";
import type { UIStrings } from "../i18n/translations";
import type { DeviceFormat } from "../utils/deviceFormat";
import type { HelpDeviceOverride } from "../utils/helpState";

interface HelpVisualStageProps {
  guide: HelpGuideItem;
  helpStrings: UIStrings["help"];
  deviceFormat: DeviceFormat;
  detectedDeviceFormat: DeviceFormat;
  deviceOverride: HelpDeviceOverride;
  onChangeDeviceOverride?: (override: HelpDeviceOverride) => void;
}

export const HelpVisualStage: React.FC<HelpVisualStageProps> = ({
  guide,
  helpStrings,
  deviceFormat,
  detectedDeviceFormat,
  deviceOverride,
  onChangeDeviceOverride,
}) => {
  const [visualMode, setVisualMode] = useState<"simulation" | "annotated">(
    "simulation"
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [activePin, setActivePin] = useState<number>(1);
  const [screenshotFailed, setScreenshotFailed] = useState(false);

  const screenshotSrc = guide.screenshots?.[deviceFormat] ?? "";

  useEffect(() => {
    setStepIdx(0);
    setActivePin(guide.simulationFrames[0]?.focusPin ?? 1);
  }, [guide.id, guide.simulationFrames]);

  useEffect(() => {
    setScreenshotFailed(false);
  }, [screenshotSrc]);

  useEffect(() => {
    if (visualMode !== "simulation" || !playing) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % guide.simulationFrames.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [visualMode, playing, guide.simulationFrames.length]);

  const currentFrame =
    guide.simulationFrames[stepIdx] ?? guide.simulationFrames[0];
  const highlightedPin =
    visualMode === "simulation" ? currentFrame.focusPin : activePin;

  const pinBadge = (pinNum: number) => {
    const active = highlightedPin === pinNum;
    return (
      <button
        type="button"
        onClick={() => {
          setActivePin(pinNum);
          const frameIdx = guide.simulationFrames.findIndex(
            (f) => f.focusPin === pinNum
          );
          if (frameIdx >= 0) setStepIdx(frameIdx);
        }}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold shadow-md transition-transform cursor-pointer ${
          active
            ? "scale-115 bg-sky-700 text-white ring-4 ring-sky-400/50 dark:bg-sky-500"
            : "bg-slate-900/90 text-white hover:bg-sky-700 dark:bg-slate-700"
        }`}
      >
        {pinNum}
      </button>
    );
  };

  const renderRealScreenshotFrame = () => {
    const pinPositions =
      guide.calloutsByDevice?.[deviceFormat] ??
      guide.callouts.map((c) => ({ pin: c.pin, xPct: c.xPct, yPct: c.yPct }));

    const frameContent = (
      <div className="relative w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
        <img
          src={screenshotSrc}
          alt={`${guide.title} (${deviceFormat})`}
          onError={() => setScreenshotFailed(true)}
          className="block w-full h-auto object-cover select-none"
          loading="lazy"
        />
        {/* Animated interactive callout pins over the real screenshot */}
        {pinPositions.map((pos) => {
          const isActive = highlightedPin === pos.pin;
          return (
            <div
              key={pos.pin}
              style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 transition-all duration-300 ${
                isActive ? "scale-110" : "opacity-85 hover:opacity-100"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full bg-sky-500/40 animate-ping"
                />
              )}
              <div className="relative">{pinBadge(pos.pin)}</div>
            </div>
          );
        })}
      </div>
    );

    if (deviceFormat === "mobile") {
      return (
        <div className="flex justify-center py-1">
          <div className="w-full max-w-[235px] overflow-hidden rounded-[24px] border-[5px] border-slate-800 bg-slate-900 shadow-xl dark:border-slate-700">
            <div className="flex items-center justify-center bg-slate-800 py-1 dark:bg-slate-700">
              <span className="h-1.5 w-12 rounded-full bg-slate-600" />
            </div>
            {frameContent}
          </div>
        </div>
      );
    }

    if (deviceFormat === "tablet") {
      return (
        <div className="flex justify-center py-1">
          <div className="w-full max-w-[380px] overflow-hidden rounded-[18px] border-[5px] border-slate-800 bg-slate-900 shadow-lg dark:border-slate-700">
            <div className="flex items-center justify-between bg-slate-800 px-3 py-1 text-[9px] font-mono text-slate-300 dark:bg-slate-700">
              <span>Tablet · 768×1024</span>
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
            </div>
            {frameContent}
          </div>
        </div>
      );
    }

    return (
      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
            USLME-Colab-Q-bank · Desktop 1440×900
          </span>
        </div>
        {frameContent}
      </div>
    );
  };

  const renderTrackReplica = () => {
    if (guide.id === "capture_ocr_media") {
      return (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div
            className={`sm:col-span-5 rounded-lg border p-2.5 transition-all space-y-2 ${
              highlightedPin === 1
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:border-sky-500 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Camera className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                OCR / Lens
              </span>
              {pinBadge(1)}
            </div>
            <div className="rounded border border-dashed border-slate-300 bg-slate-50 p-2 text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
              <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                Dark-mode auto-inverted · Crop figure
              </div>
              <div className="mt-1 line-clamp-2">
                "A 64-year-old man with substernal chest pain..."
              </div>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-2">
            <div
              className={`flex items-center justify-between rounded-lg border p-2 transition-all ${
                highlightedPin === 4
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:border-sky-500 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-900 dark:text-sky-200">
                <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                AI Assist (Empty Only)
              </span>
              {pinBadge(4)}
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all space-y-1.5 ${
                highlightedPin === 2
                  ? "border-sky-500 bg-emerald-50/60 ring-2 ring-sky-400/40 dark:border-sky-500 dark:bg-emerald-950/20"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                  Multi-Pass WebP
                </span>
                {pinBadge(2)}
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-600 dark:text-slate-300">
                <span>4.8 MB (4032×3024)</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  → 94 KB (-98%)
                </span>
              </div>
            </div>

            <div
              className={`rounded-lg border p-2 transition-all space-y-1 ${
                highlightedPin === 3
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:border-sky-500 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="h-3.5 w-3.5 text-sky-600" />
                  URL + Citation + Tags
                </span>
                {pinBadge(3)}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (guide.id === "blocks_tutor_translate") {
      return (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-7 space-y-2">
            <div
              className={`flex items-center justify-between rounded-lg border p-2 transition-all ${
                highlightedPin === 1
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                Item 4/40 · Tutor · Flag · Labs
              </span>
              {pinBadge(1)}
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all space-y-1 ${
                highlightedPin === 2
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <span>EN ⇄ PT-BR (Editable Cache)</span>
                {pinBadge(2)}
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">
                Cached locally · Zero repeat API cost
              </p>
            </div>

            <div
              className={`flex items-center justify-between rounded-lg border p-2 transition-all ${
                highlightedPin === 4
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                Figure Lightbox + Error Journal + Pin Note
              </span>
              {pinBadge(4)}
            </div>
          </div>

          <div
            className={`sm:col-span-5 rounded-lg border p-2.5 transition-all flex flex-col justify-between space-y-2 ${
              highlightedPin === 3
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Mic className="h-3.5 w-3.5 text-sky-600" />
                Multimodal Tutor
              </span>
              {pinBadge(3)}
            </div>
            <div className="rounded bg-slate-100 p-2 text-[10px] text-slate-700 dark:bg-slate-950 dark:text-slate-300">
              Reads stem, options, notes & image → + Card / + Note
            </div>
          </div>
        </div>
      );
    }

    if (guide.id === "flashcards_notes_pdf") {
      return (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6 space-y-2">
            <div
              className={`rounded-lg border p-2.5 transition-all space-y-1.5 ${
                highlightedPin === 1
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5 text-sky-600" />
                  FSRS + Custom Grid PDF + .apkg
                </span>
                {pinBadge(1)}
              </div>
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all space-y-1 ${
                highlightedPin === 2
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5 text-emerald-600" />
                  StackEdit Markdown + Multi-Image
                </span>
                {pinBadge(2)}
              </div>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-2">
            <div
              className={`rounded-lg border p-2 transition-all flex items-center justify-between ${
                highlightedPin === 3
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <Mic className="h-3.5 w-3.5 text-sky-600" />
                Offline Audio + Speed TTS
              </span>
              {pinBadge(3)}
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all space-y-1 ${
                highlightedPin === 4
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0F4C81] dark:text-sky-400">
                <span className="inline-flex items-center gap-1">
                  <FileDown className="h-3.5 w-3.5" />
                  Booklet PDF · EPUB · Blog HTML
                </span>
                {pinBadge(4)}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (guide.id === "checkin_tags_analytics") {
      return (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6 space-y-2">
            <div
              className={`rounded-lg border p-2.5 transition-all flex items-center justify-between ${
                highlightedPin === 1
                  ? "border-sky-500 bg-emerald-50/70 ring-2 ring-sky-400/40 dark:bg-emerald-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                <Clock className="h-3.5 w-3.5" />
                Stopwatch 00:42:18
              </span>
              {pinBadge(1)}
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all flex items-center justify-between ${
                highlightedPin === 2
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <QrCode className="h-3.5 w-3.5 text-sky-600" />
                <Nfc className="h-3.5 w-3.5 text-emerald-600" />
                QR Card + Web NFC
              </span>
              {pinBadge(2)}
            </div>
          </div>

          <div className="sm:col-span-6 space-y-2">
            <div
              className={`rounded-lg border p-2.5 transition-all flex items-center justify-between ${
                highlightedPin === 3
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                <Tag className="h-3.5 w-3.5 text-sky-600" />
                Tags: Q · Cards · Notes
              </span>
              {pinBadge(3)}
            </div>

            <div
              className={`rounded-lg border p-2.5 transition-all flex items-center justify-between ${
                highlightedPin === 4
                  ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                24h / 7d / 30d / 6m / 1y Period Stats
              </span>
              {pinBadge(4)}
            </div>
          </div>
        </div>
      );
    }

    // offline_drive_restore
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-5 space-y-2">
          <div
            className={`rounded-lg border p-2.5 transition-all space-y-1 ${
              highlightedPin === 1
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Offline + Drive 1-Click
              </span>
              {pinBadge(1)}
            </div>
          </div>

          <div
            className={`rounded-lg border p-2.5 transition-all space-y-1 ${
              highlightedPin === 4
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Database className="h-3.5 w-3.5 text-sky-600" />
                Colab .json & .sqlite
              </span>
              {pinBadge(4)}
            </div>
          </div>
        </div>

        <div className="sm:col-span-7 space-y-2">
          <div
            className={`rounded-lg border p-2.5 transition-all space-y-1.5 ${
              highlightedPin === 2
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              <span>Auto-Sync + 4 Restore Domains</span>
              {pinBadge(2)}
            </div>
            <div className="grid grid-cols-2 gap-1 text-[10px]">
              {["Questions", "Flashcards", "Notes", "Config"].map((d) => (
                <div
                  key={d}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span>{d}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`rounded-lg border p-2 transition-all flex items-center justify-between ${
              highlightedPin === 3
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/40 dark:bg-sky-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
              Delete / Clear Auto Snapshots
            </span>
            {pinBadge(3)}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/80 space-y-3">
      {/* Mode Switch + Device Switch + Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setVisualMode("simulation")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                visualMode === "simulation"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {helpStrings.simModeLabel}
            </button>
            <button
              type="button"
              onClick={() => setVisualMode("annotated")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                visualMode === "annotated"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {helpStrings.annotatedModeLabel}
            </button>
          </div>

          {onChangeDeviceOverride && (
            <div className="inline-flex items-center rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
              {(
                [
                  ["auto", helpStrings.deviceAuto, null],
                  ["mobile", helpStrings.deviceMobile, Smartphone],
                  ["tablet", helpStrings.deviceTablet, Tablet],
                  ["desktop", helpStrings.deviceDesktop, Monitor],
                ] as const
              ).map(([fmt, label, Icon]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeDeviceOverride(fmt)}
                  title={
                    fmt === "auto"
                      ? `${helpStrings.deviceAuto} (${detectedDeviceFormat})`
                      : label
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                    deviceOverride === fmt
                      ? "bg-white text-sky-800 shadow-xs dark:bg-slate-900 dark:text-sky-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {Icon ? <Icon className="h-3 w-3" /> : null}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {visualMode === "simulation" && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {playing ? (
                <>
                  <Pause className="h-3 w-3" />
                  <span>{helpStrings.pauseSim}</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span>{helpStrings.playSim}</span>
                </>
              )}
            </button>
            <div className="flex items-center gap-1">
              {guide.simulationFrames.map((f, idx) => (
                <button
                  key={f.step}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(idx);
                    setActivePin(f.focusPin);
                  }}
                  className={`h-6 w-6 rounded-md font-mono text-[11px] font-semibold cursor-pointer ${
                    idx === stepIdx
                      ? "bg-sky-700 text-white dark:bg-sky-600"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                  }`}
                >
                  {f.step}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Real Screenshot Stage with Automatic Replica Fallback */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
          <span>
            {!screenshotFailed && screenshotSrc
              ? helpStrings.realCaptureBadge
              : helpStrings.replicaFallbackBadge}
          </span>
          <span className="uppercase">
            {deviceFormat}
            {deviceOverride === "auto" ? ` (${helpStrings.deviceAuto})` : ""}
          </span>
        </div>

        {!screenshotFailed && screenshotSrc
          ? renderRealScreenshotFrame()
          : renderTrackReplica()}
      </div>

      {/* Active Caption or Clickable Legend */}
      {visualMode === "simulation" ? (
        <div className="rounded-lg border border-sky-200 bg-white px-3.5 py-2.5 dark:border-sky-900/60 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
            <span className="font-mono text-sky-700 dark:text-sky-400">
              {currentFrame.step}/{guide.simulationFrames.length}
            </span>
            <span>{currentFrame.title}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {currentFrame.caption}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {guide.callouts.map((c) => {
            const isSel = activePin === c.pin;
            return (
              <button
                key={c.pin}
                type="button"
                onClick={() => setActivePin(c.pin)}
                className={`flex items-start gap-2 rounded-lg border p-2.5 text-left transition cursor-pointer ${
                  isSel
                    ? "border-sky-500 bg-white ring-1 ring-sky-400/50 dark:bg-slate-900"
                    : "border-slate-200 bg-white/70 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60"
                }`}
              >
                <span
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white ${
                    isSel ? "bg-sky-700 dark:bg-sky-500" : "bg-slate-700"
                  }`}
                >
                  {c.pin}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                    {c.label}
                  </div>
                  <div className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {c.detail}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
