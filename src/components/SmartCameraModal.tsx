import React, { useEffect, useRef, useState } from "react";
import {
  X,
  SwitchCamera,
  Loader2,
  Check,
  Copy,
  RotateCcw,
  Upload,
} from "lucide-react";
import { authFetch } from "../services/googleAuth";
import { runOfflineOcr } from "../utils/ocr";
import type { QuestionOption, TargetTranslationLanguage } from "../types/qbank";

export interface CameraScanResult {
  file: Blob;
  detectedText?: string;
  visualFindings?: string;
  stemEn?: string;
  labsText?: string;
  options?: QuestionOption[];
}

interface SmartCameraModalProps {
  open: boolean;
  isGoogleConnected: boolean;
  targetLang: TargetTranslationLanguage;
  lensLabel: string;
  onClose: () => void;
  onCapturePhoto: (file: Blob) => void;
  onApplyVisualScan: (result: CameraScanResult) => void;
}

/** Lens-style icon (rounded square frame with text/scan lines and center lens dot, matching iOS Live Text / Google Lens) */
export const LensIcon: React.FC<{ className?: string }> = ({
  className = "h-5 w-5",
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 8V6a2 2 0 0 1 2-2h2" />
    <path d="M16 4h2a2 2 0 0 1 2 2v2" />
    <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
    <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
    <line x1="8" y1="9" x2="16" y2="9" />
    <line x1="8" y1="12.5" x2="13.5" y2="12.5" />
    <circle cx="15" cy="14.5" r="2.2" />
  </svg>
);

export const SmartCameraModal: React.FC<SmartCameraModalProps> = ({
  open,
  isGoogleConnected,
  targetLang,
  lensLabel,
  onClose,
  onCapturePhoto,
  onApplyVisualScan,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const [scanningLens, setScanningLens] = useState(false);
  const [frozenPreviewUrl, setFrozenPreviewUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<CameraScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      if (frozenPreviewUrl) {
        URL.revokeObjectURL(frozenPreviewUrl);
        setFrozenPreviewUrl(null);
      }
      setScanResult(null);
      setScanError(null);
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setCameraReady(false);

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Camera stream not available in this browser. Use the native camera picker below."
        );
        return;
      }
      try {
        stopStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera permission denied or unavailable. You can still use the native camera/file picker below."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode]);

  const captureCurrentFrameBlob = async (): Promise<Blob | null> => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      return null;
    }
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const cropW = Math.round(vw / zoom);
    const cropH = Math.round(vh / zoom);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);

    canvas.width = cropW;
    canvas.height = cropH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

    return new Promise((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92)
    );
  };

  const handleStandardShutter = async () => {
    const blob = await captureCurrentFrameBlob();
    if (!blob) return;
    onCapturePhoto(blob);
    onClose();
  };

  const handleLensVisualScan = async () => {
    const blob = await captureCurrentFrameBlob();
    if (!blob) return;

    if (frozenPreviewUrl) URL.revokeObjectURL(frozenPreviewUrl);
    setFrozenPreviewUrl(URL.createObjectURL(blob));
    setScanningLens(true);
    setScanError(null);
    setScanResult(null);

    try {
      if (isGoogleConnected) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const str = String(reader.result || "");
            resolve(str.split(",")[1] || "");
          };
          reader.onerror = () => reject(new Error("Failed to encode capture."));
          reader.readAsDataURL(blob);
        });

        const res = await authFetch("/api/gemini/vision-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: "image/jpeg",
            preferredLang: targetLang,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          detectedText?: string;
          visualFindings?: string;
          stemEn?: string;
          labsText?: string;
          options?: QuestionOption[];
        };
        if (!res.ok) {
          throw new Error(data.error || "Visual recognition failed.");
        }
        setScanResult({
          file: blob,
          detectedText: data.detectedText || "",
          visualFindings: data.visualFindings || "",
          stemEn: data.stemEn || "",
          labsText: data.labsText || "",
          options:
            data.options && data.options.length >= 2 ? data.options : undefined,
        });
      } else {
        // Offline / Anonymous Mode local visual text extraction via Tesseract WASM
        const ocr = await runOfflineOcr(blob);
        setScanResult({
          file: blob,
          detectedText: ocr.rawText || ocr.stemEn,
          stemEn: ocr.stemEn,
          labsText: ocr.labsText,
          options: ocr.options,
        });
      }
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Could not scan image text."
      );
    } finally {
      setScanningLens(false);
    }
  };

  const handleResetScan = () => {
    if (frozenPreviewUrl) {
      URL.revokeObjectURL(frozenPreviewUrl);
      setFrozenPreviewUrl(null);
    }
    setScanResult(null);
    setScanError(null);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/70 backdrop-blur-xs z-10">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
          <LensIcon className="h-4 w-4 text-amber-400" />
          <span>{lensLabel}</span>
          <span className="text-[11px] text-slate-400">
            · {isGoogleConnected ? "Gemini Visual AI" : "Offline OCR Lens"}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close camera"
          className="rounded-full bg-white/15 p-2 hover:bg-white/25 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Live Camera Viewfinder / Frozen Scan Frame */}
      <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-slate-950">
        {cameraError ? (
          <div className="max-w-sm px-6 text-center space-y-4">
            <p className="text-sm text-slate-300">{cameraError}</p>
            <button
              type="button"
              onClick={() => nativeCameraInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Open Native Camera / Gallery
            </button>
          </div>
        ) : frozenPreviewUrl ? (
          <img
            src={frozenPreviewUrl}
            alt="Captured frame"
            className="h-full w-full object-contain"
          />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            style={{ transform: `scale(${zoom})` }}
            className="h-full w-full object-cover transition-transform duration-200"
          />
        )}

        {/* Corner framing brackets inspired by native camera */}
        {!cameraError && !scanResult && (
          <div className="pointer-events-none absolute inset-10 sm:inset-16">
            <div className="absolute left-0 top-0 h-6 w-6 border-l-2 border-t-2 border-amber-400/90 rounded-tl-md" />
            <div className="absolute right-0 top-0 h-6 w-6 border-r-2 border-t-2 border-amber-400/90 rounded-tr-md" />
            <div className="absolute left-0 bottom-0 h-6 w-6 border-l-2 border-b-2 border-amber-400/90 rounded-bl-md" />
            <div className="absolute right-0 bottom-0 h-6 w-6 border-r-2 border-b-2 border-amber-400/90 rounded-br-md" />
          </div>
        )}

        {scanningLens && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[1px] gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            <p className="text-xs font-semibold tracking-wide text-amber-200">
              Scanning text & clinical findings...
            </p>
          </div>
        )}

        {/* Zoom Pill Selector (matches native camera 1x / 1.5x / 2x) */}
        {!cameraError && !frozenPreviewUrl && cameraReady && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 backdrop-blur-xs">
            {([1, 1.5, 2] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold cursor-pointer transition-colors ${
                  zoom === z
                    ? "bg-amber-400 text-black"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lens Visual Recognition Result Sheet */}
      {(scanResult || scanError) && (
        <div className="max-h-[45vh] overflow-y-auto border-t border-slate-800 bg-slate-900 px-4 py-4 space-y-3">
          {scanError ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-red-400">{scanError}</p>
              <button
                type="button"
                onClick={handleResetScan}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : (
            scanResult && (
              <>
                {scanResult.visualFindings && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                    <strong>Visual Finding:</strong> {scanResult.visualFindings}
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Detected Text
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          scanResult.detectedText || scanResult.stemEn || ""
                        );
                        setCopiedToast(true);
                        setTimeout(() => setCopiedToast(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:underline cursor-pointer"
                    >
                      {copiedToast ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Text
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={scanResult.detectedText || scanResult.stemEn || ""}
                    onChange={(e) =>
                      setScanResult((prev) =>
                        prev ? { ...prev, detectedText: e.target.value } : prev
                      )
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleResetScan}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Scan Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyVisualScan(scanResult);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    Use Scanned Content
                  </button>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* Bottom Camera Control Bar (Matches IMG_1735 layout with Lens button on bottom-right) */}
      {!scanResult && (
        <div className="relative flex items-center justify-between px-6 py-5 bg-black/90">
          {/* Left: Native Camera / Gallery Upload */}
          <button
            type="button"
            onClick={() => nativeCameraInputRef.current?.click()}
            title="Native Camera / Photo Library"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <Upload className="h-5 w-5" />
          </button>

          {/* Center: Main Capture Shutter */}
          <button
            type="button"
            disabled={!cameraReady || scanningLens}
            onClick={() => void handleStandardShutter()}
            aria-label="Capture photo"
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white p-1 transition-transform active:scale-95 disabled:opacity-40 cursor-pointer"
          >
            <span className="h-full w-full rounded-full bg-white" />
          </button>

          {/* Right: Visual Recognition Lens Button + Switch Camera */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!cameraReady || scanningLens}
              onClick={() => void handleLensVisualScan()}
              title={lensLabel}
              aria-label={lensLabel}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/60 bg-amber-400/20 text-amber-300 hover:bg-amber-400/35 disabled:opacity-40 cursor-pointer"
            >
              <LensIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setFacingMode((m) =>
                  m === "environment" ? "user" : "environment"
                )
              }
              aria-label="Switch camera"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <SwitchCamera className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onCapturePhoto(file);
            onClose();
          }
        }}
      />

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
