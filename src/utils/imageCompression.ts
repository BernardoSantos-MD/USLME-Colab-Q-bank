export type CompressionPreset = "balanced" | "high_detail";

export interface NormalizedCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  savedPct: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

interface PresetConfig {
  maxDim: number;
  targetBytes: number;
  minQuality: number;
  maxQuality: number;
}

const PRESETS: Record<CompressionPreset, PresetConfig> = {
  balanced: {
    maxDim: 1280,
    targetBytes: 105_000,
    minQuality: 0.56,
    maxQuality: 0.9,
  },
  high_detail: {
    maxDim: 1680,
    targetBytes: 215_000,
    minQuality: 0.68,
    maxQuality: 0.94,
  },
};

export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function resolveDisplayImage(
  imageWebp?: string | null,
  imageUrl?: string | null
): string | null {
  const local = imageWebp?.trim();
  if (local) return local;
  const remote = imageUrl?.trim();
  if (remote) return remote;
  return null;
}

let cachedEncodeMime: "image/webp" | "image/jpeg" | null = null;

function getPreferredEncodeMime(): "image/webp" | "image/jpeg" {
  if (cachedEncodeMime) return cachedEncodeMime;
  try {
    const testCanvas = document.createElement("canvas");
    testCanvas.width = 4;
    testCanvas.height = 4;
    const url = testCanvas.toDataURL("image/webp", 0.8);
    cachedEncodeMime = url.startsWith("data:image/webp")
      ? "image/webp"
      : "image/jpeg";
  } catch {
    cachedEncodeMime = "image/jpeg";
  }
  return cachedEncodeMime;
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  originalBytes: number;
  cleanup: () => void;
}

async function decodeImageSource(
  input: File | Blob | string
): Promise<DecodedSource> {
  if (typeof input !== "string") {
    const originalBytes = input.size;
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(input, {
          imageOrientation: "from-image",
        });
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          originalBytes,
          cleanup: () => bitmap.close(),
        };
      } catch {
        // Fallback to HTMLImageElement
      }
    }

    const objUrl = URL.createObjectURL(input);
    const img = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not decode image file."));
        img.src = objUrl;
      });
      return {
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        originalBytes,
        cleanup: () => URL.revokeObjectURL(objUrl),
      };
    } catch (err) {
      URL.revokeObjectURL(objUrl);
      throw err;
    }
  }

  const originalBytes = input.startsWith("data:")
    ? estimateDataUrlBytes(input)
    : 0;
  const img = new Image();
  if (!input.startsWith("data:") && !input.startsWith("blob:")) {
    img.crossOrigin = "anonymous";
  }
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not decode image source."));
    img.src = input;
  });

  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    originalBytes,
    cleanup: () => {},
  };
}

/**
 * Multi-pass progressive downscaling (max 0.5x per step) with high-quality smoothing.
 * Prevents aliasing/pixelation when shrinking 12-48 MP mobile photos.
 */
function downscaleProgressive(
  decoded: DecodedSource,
  cropRect: NormalizedCropRect | undefined,
  maxDim: number
): HTMLCanvasElement {
  const sx = cropRect
    ? Math.max(0, Math.round(cropRect.x * decoded.width))
    : 0;
  const sy = cropRect
    ? Math.max(0, Math.round(cropRect.y * decoded.height))
    : 0;
  const sw = cropRect
    ? Math.max(16, Math.min(decoded.width - sx, Math.round(cropRect.w * decoded.width)))
    : decoded.width;
  const sh = cropRect
    ? Math.max(16, Math.min(decoded.height - sy, Math.round(cropRect.h * decoded.height)))
    : decoded.height;

  const largest = Math.max(sw, sh);
  const scale = largest > maxDim ? maxDim / largest : 1;
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));

  // Step 0: draw source (or cropped region) onto working canvas
  let curCanvas = document.createElement("canvas");
  curCanvas.width = sw;
  curCanvas.height = sh;
  const curCtx = curCanvas.getContext("2d");
  if (!curCtx) {
    throw new Error("2D Canvas unavailable.");
  }
  curCtx.imageSmoothingEnabled = true;
  curCtx.imageSmoothingQuality = "high";
  curCtx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, sw, sh);

  if (targetW === sw && targetH === sh) {
    return curCanvas;
  }

  // Stepped halving while > 2x target dimension
  let curW = sw;
  let curH = sh;
  while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
    const nextW = Math.max(targetW, Math.round(curW * 0.5));
    const nextH = Math.max(targetH, Math.round(curH * 0.5));
    const nextCanvas = document.createElement("canvas");
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext("2d");
    if (!nextCtx) break;
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = "high";
    nextCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);

    // Free intermediate canvas immediately
    curCanvas.width = 0;
    curCanvas.height = 0;
    curCanvas = nextCanvas;
    curW = nextW;
    curH = nextH;
  }

  if (curW !== targetW || curH !== targetH) {
    const finalCanvas = document.createElement("canvas");
    finalCanvas.width = targetW;
    finalCanvas.height = targetH;
    const finalCtx = finalCanvas.getContext("2d");
    if (!finalCtx) return curCanvas;
    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = "high";
    finalCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, targetW, targetH);
    curCanvas.width = 0;
    curCanvas.height = 0;
    return finalCanvas;
  }

  return curCanvas;
}

/**
 * Compresses any local photo, pasted screenshot, or crop into a compact WebP data URL
 * using EXIF-aware decoding, stepped progressive downscaling, and adaptive byte-budget
 * quality binary search.
 */
export async function compressImageHighQuality(
  input: File | Blob | string,
  preset: CompressionPreset = "balanced",
  cropRect?: NormalizedCropRect
): Promise<CompressedImageResult> {
  const cfg = PRESETS[preset];
  const decoded = await decodeImageSource(input);
  let canvas: HTMLCanvasElement | null = null;

  try {
    canvas = downscaleProgressive(decoded, cropRect, cfg.maxDim);
    const mimeType = getPreferredEncodeMime();

    // First try maxQuality
    let bestUrl = canvas.toDataURL(mimeType, cfg.maxQuality);
    let bestBytes = estimateDataUrlBytes(bestUrl);

    if (bestBytes > cfg.targetBytes) {
      let low = cfg.minQuality;
      let high = cfg.maxQuality;
      let fallbackMinUrl = canvas.toDataURL(mimeType, cfg.minQuality);
      let fallbackMinBytes = estimateDataUrlBytes(fallbackMinUrl);

      if (fallbackMinBytes >= cfg.targetBytes) {
        bestUrl = fallbackMinUrl;
        bestBytes = fallbackMinBytes;
      } else {
        bestUrl = fallbackMinUrl;
        bestBytes = fallbackMinBytes;
        for (let iter = 0; iter < 6; iter++) {
          const mid = (low + high) / 2;
          const candidate = canvas.toDataURL(mimeType, Number(mid.toFixed(3)));
          const bytes = estimateDataUrlBytes(candidate);
          if (bytes <= cfg.targetBytes) {
            bestUrl = candidate;
            bestBytes = bytes;
            low = mid;
          } else {
            high = mid;
          }
        }
      }
    }

    const originalBytes = decoded.originalBytes || bestBytes;
    const savedPct =
      originalBytes > 0
        ? Math.max(0, Math.round((1 - bestBytes / originalBytes) * 100))
        : 0;

    return {
      dataUrl: bestUrl,
      mimeType,
      originalBytes,
      compressedBytes: bestBytes,
      savedPct,
      width: canvas.width,
      height: canvas.height,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    decoded.cleanup();
  }
}

/**
 * Downloads an external image URL (when CORS permits) and compresses it locally
 * for offline SQLite persistence.
 */
export async function fetchAndCompressImageUrl(
  url: string,
  preset: CompressionPreset = "balanced"
): Promise<CompressedImageResult> {
  const cleanUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error("Provide a valid http:// or https:// image URL.");
  }
  let res: Response;
  try {
    res = await fetch(cleanUrl, { mode: "cors" });
  } catch {
    throw new Error(
      "Remote server blocked direct download (CORS). You can still save the URL with citation."
    );
  }
  if (!res.ok) {
    throw new Error(`Image server returned HTTP ${res.status}.`);
  }
  const blob = await res.blob();
  if (!blob.type.startsWith("image/") && blob.size === 0) {
    throw new Error("URL did not return a valid image.");
  }
  return compressImageHighQuality(blob, preset);
}
