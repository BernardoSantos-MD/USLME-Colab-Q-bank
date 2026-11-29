import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  Crop,
  Download,
  Image as ImageIcon,
  Link2,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import type { UIStrings } from "../i18n/translations";
import {
  compressImageHighQuality,
  estimateDataUrlBytes,
  fetchAndCompressImageUrl,
  formatBytes,
  resolveDisplayImage,
  type CompressionPreset,
  type NormalizedCropRect,
} from "../utils/imageCompression";
import {
  copyImageToClipboard,
  extractImageFromDataTransfer,
  readImageFromSystemClipboardWithStatus,
  type ExtractedClipboardImage,
} from "../utils/clipboard";
import { ResilientClinicalImage } from "./ClinicalImageLightbox";

export interface ImageAttachmentValue {
  imageWebp: string | null;
  imageUrl: string;
  imageCitation: string;
}

interface ImageAttachmentFieldProps {
  value: ImageAttachmentValue;
  onChange: (next: ImageAttachmentValue) => void;
  strings: UIStrings["media"];
  compact?: boolean;
  multiple?: boolean;
  onAddMultipleImages?: (items: Array<{ imageWebp: string; title?: string }>) => void;
}

interface CompressionTelemetry {
  originalBytes: number;
  compressedBytes: number;
  savedPct: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

export const ImageAttachmentField: React.FC<ImageAttachmentFieldProps> = ({
  value,
  onChange,
  strings,
  compact = false,
  multiple = false,
  onAddMultipleImages,
}) => {
  const [mode, setMode] = useState<"local" | "url">(
    !value.imageWebp && value.imageUrl.trim() ? "url" : "local"
  );
  const [preset, setPreset] = useState<CompressionPreset>("balanced");
  const [compressing, setCompressing] = useState(false);
  const [downloadingUrl, setDownloadingUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [telemetry, setTelemetry] = useState<CompressionTelemetry | null>(null);

  // Interactive crop state on attached local WebP image
  const [cropMode, setCropMode] = useState(false);
  const [cropStart, setCropStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [cropRect, setCropRect] = useState<NormalizedCropRect | null>(null);
  const [showMobilePastePrompt, setShowMobilePastePrompt] = useState(false);
  const cropImgRef = useRef<HTMLImageElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pasteBoxRef = useRef<HTMLDivElement | null>(null);

  const storedBytes = value.imageWebp
    ? estimateDataUrlBytes(value.imageWebp)
    : 0;

  const handleCompressBlob = async (
    blob: Blob | File,
    chosenPreset: CompressionPreset = preset
  ) => {
    setError(null);
    setCompressing(true);
    try {
      const res = await compressImageHighQuality(blob, chosenPreset);
      setTelemetry({
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        savedPct: res.savedPct,
        width: res.width,
        height: res.height,
        originalWidth: res.originalWidth,
        originalHeight: res.originalHeight,
      });
      setCropMode(false);
      setCropRect(null);
      onChange({
        ...value,
        imageWebp: res.dataUrl,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not compress image."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleCompressMultipleFiles = async (files: Array<File | Blob>) => {
    const imgFiles = files.filter((f) => {
      if (f.type && f.type.startsWith("image/")) return true;
      if ("name" in f && typeof f.name === "string") {
        return /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(f.name);
      }
      return false;
    });
    if (imgFiles.length === 0) return;

    if (!onAddMultipleImages || (imgFiles.length === 1 && !multiple)) {
      await handleCompressBlob(imgFiles[0]);
      return;
    }

    setError(null);
    setCompressing(true);
    try {
      const batch: Array<{ imageWebp: string; title?: string }> = [];
      for (const f of imgFiles) {
        const res = await compressImageHighQuality(f, preset);
        const rawName =
          "name" in f && typeof f.name === "string"
            ? f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim()
            : "";
        batch.push({ imageWebp: res.dataUrl, title: rawName || undefined });
      }
      if (batch.length > 0) {
        onAddMultipleImages(batch);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not compress selected images."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handlePresetChange = async (nextPreset: CompressionPreset) => {
    setPreset(nextPreset);
    // If there is already a local compressed image, re-compressing from dataUrl could lower resolution if shrinking,
    // so only re-run cleanly if upgrading isn't lossy OR if user picks balanced; let users re-upload for higher detail if needed.
    if (value.imageWebp && nextPreset === "balanced") {
      setCompressing(true);
      try {
        const res = await compressImageHighQuality(value.imageWebp, nextPreset);
        setTelemetry((prev) => ({
          originalBytes: prev?.originalBytes || res.originalBytes,
          compressedBytes: res.compressedBytes,
          savedPct: prev?.originalBytes
            ? Math.max(
                0,
                Math.round((1 - res.compressedBytes / prev.originalBytes) * 100)
              )
            : res.savedPct,
          width: res.width,
          height: res.height,
          originalWidth: prev?.originalWidth || res.originalWidth,
          originalHeight: prev?.originalHeight || res.originalHeight,
        }));
        onChange({ ...value, imageWebp: res.dataUrl });
      } catch {
        // Keep existing image
      } finally {
        setCompressing(false);
      }
    }
  };

  const applyExtractedClipboardImage = async (
    extracted: ExtractedClipboardImage
  ) => {
    if (extracted.kind === "blob") {
      setMode("local");
      await handleCompressBlob(extracted.blob);
      return;
    }
    // External image URL extracted from clipboard HTML/text (e.g. WhatsApp/Social/Browser)
    setError(null);
    setDownloadingUrl(true);
    try {
      const res = await fetchAndCompressImageUrl(extracted.url, preset);
      setTelemetry({
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        savedPct: res.savedPct,
        width: res.width,
        height: res.height,
        originalWidth: res.originalWidth,
        originalHeight: res.originalHeight,
      });
      setMode("local");
      onChange({
        ...value,
        imageWebp: res.dataUrl,
        imageUrl: value.imageUrl || extracted.url,
      });
    } catch {
      // Host blocked CORS download; attach as External URL cleanly instead of failing
      setMode("url");
      onChange({
        ...value,
        imageUrl: extracted.url,
      });
    } finally {
      setDownloadingUrl(false);
    }
  };

  const handlePasteButton = async () => {
    setError(null);
    const res = await readImageFromSystemClipboardWithStatus();
    if (res.status === "ok") {
      setShowMobilePastePrompt(false);
      await applyExtractedClipboardImage(res.media);
      return;
    }
    if (res.status === "permission_blocked" || res.status === "unsupported") {
      // On iOS/Android mobile browsers navigator.clipboard.read() is frequently blocked;
      // focus the native OS paste zone so a simple Tap -> Paste works cleanly!
      setShowMobilePastePrompt(true);
      setTimeout(() => {
        pasteBoxRef.current?.focus();
      }, 40);
      return;
    }
    setError(strings.clipboardNoImage);
  };

  const handlePasteZone = (
    e: React.ClipboardEvent<HTMLDivElement | HTMLInputElement>
  ) => {
    const dt = e.clipboardData;
    if (!dt) return;
    const hasImageFile = Array.from(dt.items || []).some(
      (i) => i.kind === "file" && i.type.startsWith("image/")
    );
    const hasFiles = Array.from(dt.files || []).some(
      (f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(f.name)
    );
    const hasHtml = Boolean(dt.getData("text/html"));
    const plain = dt.getData("text/plain") || "";
    const looksLikeImgText =
      /^data:image\/|^https?:\/\/\S+\.(png|jpe?g|webp|gif|bmp|svg)/i.test(
        plain.trim()
      );
    if (!hasImageFile && !hasFiles && !hasHtml && !looksLikeImgText) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    void (async () => {
      const pastedImgFiles = Array.from(dt.files || []).filter(
        (f) =>
          f.type.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(f.name)
      );
      if (multiple && onAddMultipleImages && pastedImgFiles.length > 0) {
        setShowMobilePastePrompt(false);
        await handleCompressMultipleFiles(pastedImgFiles);
        return;
      }
      const extracted = await extractImageFromDataTransfer(dt);
      if (extracted) {
        setShowMobilePastePrompt(false);
        if (multiple && onAddMultipleImages && extracted.kind === "blob") {
          await handleCompressMultipleFiles([extracted.blob]);
        } else {
          await applyExtractedClipboardImage(extracted);
        }
      } else {
        setError(strings.clipboardNoImage);
      }
    })();
  };

  const handleCopyAttachedImage = async () => {
    const src = resolveDisplayImage(value.imageWebp, value.imageUrl);
    if (!src) return;
    setError(null);
    try {
      await copyImageToClipboard(src);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not copy image to clipboard."
      );
    }
  };

  const handleDownloadAndCompressUrl = async () => {
    if (!value.imageUrl.trim()) return;
    setError(null);
    setDownloadingUrl(true);
    try {
      const res = await fetchAndCompressImageUrl(value.imageUrl, preset);
      setTelemetry({
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        savedPct: res.savedPct,
        width: res.width,
        height: res.height,
        originalWidth: res.originalWidth,
        originalHeight: res.originalHeight,
      });
      onChange({
        ...value,
        imageWebp: res.dataUrl,
      });
      setMode("local");
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes("CORS")
          ? strings.corsDownloadError
          : err instanceof Error
          ? err.message
          : strings.corsDownloadError
      );
    } finally {
      setDownloadingUrl(false);
    }
  };

  // Pointer cropper helpers (mouse + touch)
  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = cropImgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    if (!pt) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    setCropStart(pt);
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !cropStart) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    if (!pt) return;
    setCropRect({
      x: Math.min(cropStart.x, pt.x),
      y: Math.min(cropStart.y, pt.y),
      w: Math.abs(pt.x - cropStart.x),
      h: Math.abs(pt.y - cropStart.y),
    });
  };

  const handlePointerUp = async () => {
    if (!cropMode || !cropStart || !cropRect || !value.imageWebp) {
      setCropStart(null);
      return;
    }
    setCropStart(null);
    if (cropRect.w > 0.04 && cropRect.h > 0.04) {
      setCompressing(true);
      try {
        const res = await compressImageHighQuality(
          value.imageWebp,
          preset,
          cropRect
        );
        setTelemetry((prev) => ({
          originalBytes: prev?.originalBytes || res.originalBytes,
          compressedBytes: res.compressedBytes,
          savedPct: prev?.originalBytes
            ? Math.max(
                0,
                Math.round((1 - res.compressedBytes / prev.originalBytes) * 100)
              )
            : res.savedPct,
          width: res.width,
          height: res.height,
          originalWidth: prev?.originalWidth || res.originalWidth,
          originalHeight: prev?.originalHeight || res.originalHeight,
        }));
        onChange({ ...value, imageWebp: res.dataUrl });
      } finally {
        setCompressing(false);
        setCropMode(false);
        setCropRect(null);
      }
    }
  };

  const hasAnyMedia = Boolean(value.imageWebp || value.imageUrl.trim());

  return (
    <div
      onPaste={handlePasteZone}
      className={`rounded-xl border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/60 ${
        compact ? "p-3 space-y-3" : "p-4 space-y-3.5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-sky-700 dark:text-sky-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {strings.sectionTitle}
          </span>
        </div>

        <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode("local")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
              mode === "local"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Upload className="h-3 w-3" />
            <span>{strings.localTab}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("url")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
              mode === "url"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Link2 className="h-3 w-3" />
            <span>{strings.urlTab}</span>
          </button>
        </div>
      </div>

      {mode === "local" ? (
        <div className="space-y-3">
          {/* Compression preset + actions row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>{strings.uploadBtn}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple={multiple}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) {
                    void handleCompressMultipleFiles(files);
                  }
                  e.target.value = "";
                }}
              />

              <button
                type="button"
                disabled={compressing}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Camera className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>{strings.cameraBtn}</span>
              </button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleCompressBlob(file);
                  e.target.value = "";
                }}
              />

              <button
                type="button"
                disabled={compressing}
                onClick={() => void handlePasteButton()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>{strings.pasteBtn}</span>
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => void handlePresetChange("balanced")}
                className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  preset === "balanced"
                    ? "bg-sky-700 text-white dark:bg-sky-600"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {strings.presetBalanced}
              </button>
              <button
                type="button"
                onClick={() => void handlePresetChange("high_detail")}
                className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  preset === "high_detail"
                    ? "bg-sky-700 text-white dark:bg-sky-600"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {strings.presetHighDetail}
              </button>
            </div>
          </div>

          {(!value.imageWebp || showMobilePastePrompt) && !compressing && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const files = Array.from(e.dataTransfer.files || []).filter(
                  (f) =>
                    f.type.startsWith("image/") ||
                    /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp)$/i.test(f.name)
                );
                if (files.length > 0) {
                  void handleCompressMultipleFiles(files);
                }
              }}
              className={`space-y-2 rounded-lg border border-dashed p-2.5 text-[11px] transition ${
                showMobilePastePrompt
                  ? "border-sky-500 bg-sky-50/70 text-sky-900 dark:border-sky-600 dark:bg-sky-950/40 dark:text-sky-100"
                  : "border-slate-300 bg-white/70 text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400"
              }`}
            >
              <p>
                {showMobilePastePrompt
                  ? strings.clipboardMobileFallbackHint || strings.pasteClipboardHint
                  : strings.pasteClipboardHint}
              </p>
              <div
                ref={pasteBoxRef}
                role="textbox"
                tabIndex={0}
                contentEditable
                suppressContentEditableWarning
                onInput={(e) => {
                  // Prevent stray typed characters if user types instead of pasting
                  e.currentTarget.textContent = "";
                }}
                onPaste={handlePasteZone}
                aria-label={strings.pasteBoxPlaceholder}
                className="min-h-[36px] w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-700 empty:before:content-[attr(aria-label)] empty:before:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={value.imageUrl}
              onChange={(e) =>
                onChange({ ...value, imageUrl: e.target.value })
              }
              placeholder={strings.urlPlaceholder}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={!value.imageUrl.trim() || downloadingUrl}
              onClick={() => void handleDownloadAndCompressUrl()}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300"
            >
              {downloadingUrl ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {downloadingUrl
                  ? strings.downloadingToDb
                  : strings.downloadToDbBtn}
              </span>
            </button>
          </div>
        </div>
      )}

      {compressing && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>{strings.downloadingToDb}</span>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          {error}
        </p>
      )}

      {/* Preview + Compression Metrics + Crop + Remove */}
      {hasAnyMedia && (
        <div className="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {value.imageWebp ? (
                <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                  {strings.savedInDbBadge}
                </span>
              ) : (
                <span className="font-sans font-semibold text-sky-700 dark:text-sky-400">
                  {strings.externalUrlBadge}
                </span>
              )}
              {telemetry && value.imageWebp && (
                <span>
                  · {formatBytes(telemetry.originalBytes)} →{" "}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatBytes(telemetry.compressedBytes)}
                  </strong>{" "}
                  ({telemetry.savedPct > 0 ? `-${telemetry.savedPct}%` : "WebP"}) ·{" "}
                  {telemetry.width}×{telemetry.height}px
                </span>
              )}
              {!telemetry && value.imageWebp && (
                <span>· {formatBytes(storedBytes)}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyAttachedImage()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {copiedImg ? (
                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>
                  {copiedImg ? strings.copiedImageToast : strings.copyImageBtn}
                </span>
              </button>

              {value.imageWebp && (
                <button
                  type="button"
                  onClick={() => {
                    setCropMode((v) => !v);
                    setCropRect(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    cropMode
                      ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  <Crop className="h-3 w-3" />
                  <span>{cropMode ? strings.cropHint : strings.cropBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setTelemetry(null);
                  setCropMode(false);
                  setCropRect(null);
                  onChange({
                    imageWebp: null,
                    imageUrl: "",
                    imageCitation: "",
                  });
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline cursor-pointer dark:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
                <span>{strings.removeImage}</span>
              </button>
            </div>
          </div>

          {value.imageWebp && cropMode ? (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={() => void handlePointerUp()}
              className="relative inline-block max-w-full touch-none overflow-hidden rounded-lg border-2 border-sky-500 bg-slate-100 select-none cursor-crosshair dark:bg-slate-900"
            >
              <img
                ref={cropImgRef}
                src={value.imageWebp}
                alt="Crop target"
                draggable={false}
                className="max-h-64 w-auto max-w-full object-contain"
              />
              {cropRect && (
                <div
                  style={{
                    left: `${cropRect.x * 100}%`,
                    top: `${cropRect.y * 100}%`,
                    width: `${cropRect.w * 100}%`,
                    height: `${cropRect.h * 100}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-sky-500 bg-sky-500/20"
                />
              )}
            </div>
          ) : (
            <ResilientClinicalImage
              imageWebp={value.imageWebp}
              imageUrl={value.imageUrl}
              imageCitation={value.imageCitation}
              maxHeightClass={compact ? "max-h-40" : "max-h-52"}
              strings={strings}
            />
          )}

          {/* Citation / Source attribution input */}
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              {strings.citationLabel}
            </label>
            <input
              type="text"
              value={value.imageCitation}
              onChange={(e) =>
                onChange({ ...value, imageCitation: e.target.value })
              }
              placeholder={strings.citationPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
