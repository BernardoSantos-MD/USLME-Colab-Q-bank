import Tesseract from "tesseract.js";
import type { QuestionOption } from "../types/qbank";

export interface OcrParseResult {
  rawText: string;
  stemEn: string;
  labsText: string;
  options: QuestionOption[];
  wasInvertedDarkMode: boolean;
}

/**
 * Preprocesses a screenshot on an offscreen canvas:
 * 1. Upscales low-res captures (1.5x)
 * 2. Detects dark mode screenshots (mean luminance < 118) and inverts them
 * 3. Converts to grayscale + mild contrast stretch for crisp medical OCR
 * The source image never touches persistent storage.
 */
async function preprocessImageForOcr(
  imageSource: File | Blob | string
): Promise<{ canvas: HTMLCanvasElement; wasInvertedDarkMode: boolean }> {
  const img = new Image();
  const url =
    typeof imageSource === "string"
      ? imageSource
      : URL.createObjectURL(imageSource);

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Falha ao decodificar a imagem."));
    img.src = url;
  });

  if (typeof imageSource !== "string") {
    URL.revokeObjectURL(url);
  }

  const scale = img.width < 1100 ? 1.5 : 1;
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível.");

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Sample luminance to detect dark-mode UI (UWorld/AMBOSS dark mode)
  let totalLuma = 0;
  let sampleCount = 0;
  for (let i = 0; i < data.length; i += 16) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    totalLuma += luma;
    sampleCount++;
  }
  const avgLuma = sampleCount > 0 ? totalLuma / sampleCount : 200;
  const isDark = avgLuma < 118;

  for (let i = 0; i < data.length; i += 4) {
    let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (isDark) {
      gray = 255 - gray;
    }
    // Gentle contrast curve centered at 128
    const contrasted = Math.min(255, Math.max(0, (gray - 128) * 1.28 + 128));
    data[i] = contrasted;
    data[i + 1] = contrasted;
    data[i + 2] = contrasted;
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, wasInvertedDarkMode: isDark };
}

/**
 * Heuristically splits raw OCR text into Vignette Stem, Lab Values, and Options A-E.
 */
export function parseUsmleRawText(rawText: string): {
  stemEn: string;
  labsText: string;
  options: QuestionOption[];
} {
  const cleaned = rawText
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const lines = cleaned.split("\n").map((l) => l.trim());
  const optionRegex = /^(?:[○◯()[\]]\s*)?([A-E])[).:\]-]\s+(.+)$/;

  const options: QuestionOption[] = [];
  const bodyLines: string[] = [];
  const labLines: string[] = [];

  let inOptions = false;
  for (const line of lines) {
    if (!line) {
      if (!inOptions) bodyLines.push("");
      continue;
    }

    const match = line.match(optionRegex);
    if (match) {
      inOptions = true;
      options.push({ letter: match[1], text: match[2].trim() });
      continue;
    }

    if (inOptions && options.length > 0) {
      // Continuation of previous option line
      options[options.length - 1].text += " " + line;
      continue;
    }

    // Detect simple lab-like lines (e.g., "Sodium 138 mEq/L", "Hemoglobin: 9.2 g/dL")
    const looksLikeLab =
      /\b(mEq\/L|mg\/dL|g\/dL|mm Hg|mmHg|U\/L|\/mm3|cells\/mm|mOsm|mmol\/L|pH|Pco2|Po2|HCO3)\b/i.test(
        line
      ) && line.length < 75;

    if (looksLikeLab) {
      labLines.push(line);
    } else {
      bodyLines.push(line);
    }
  }

  // Ensure standard A-E slots exist
  const letters = ["A", "B", "C", "D", "E"];
  const finalOptions: QuestionOption[] = letters.map((letter) => {
    const found = options.find((o) => o.letter === letter);
    return found ?? { letter, text: "" };
  });

  const stemEn = bodyLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    stemEn: stemEn || cleaned,
    labsText: labLines.join("\n"),
    options: finalOptions,
  };
}

/**
 * Runs 100% on-device OCR using Tesseract.js WASM worker.
 */
export async function runOfflineOcr(
  imageSource: File | Blob | string,
  onProgress?: (pct: number, statusLabel: string) => void
): Promise<OcrParseResult> {
  onProgress?.(10, "Pré-processando contraste da captura...");
  const { canvas, wasInvertedDarkMode } =
    await preprocessImageForOcr(imageSource);

  onProgress?.(25, "Carregando motor Tesseract WASM offline...");
  const result = await Tesseract.recognize(canvas, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text") {
        const pct = 35 + Math.round((m.progress || 0) * 60);
        onProgress?.(pct, "Transcrevendo vinheta médica no dispositivo...");
      } else if (m.status === "loading language traineddata") {
        onProgress?.(30, "Carregando pacote de idioma inglês (cache local)...");
      }
    },
  });

  // Free offscreen canvas immediately
  canvas.width = 0;
  canvas.height = 0;

  onProgress?.(98, "Estruturando vinheta e alternativas...");
  const parsed = parseUsmleRawText(result.data.text || "");
  onProgress?.(100, "Transcrição concluída");

  return {
    rawText: result.data.text || "",
    stemEn: parsed.stemEn,
    labsText: parsed.labsText,
    options: parsed.options,
    wasInvertedDarkMode,
  };
}

/**
 * Runs 100% on-device OCR for general study notes/images (no USMLE A-E parsing required).
 */
export async function runOfflineTextOcr(
  imageSource: File | Blob | string,
  onProgress?: (pct: number, statusLabel: string) => void
): Promise<{ rawText: string; wasInvertedDarkMode: boolean }> {
  onProgress?.(10, "Preparing image contrast...");
  const { canvas, wasInvertedDarkMode } =
    await preprocessImageForOcr(imageSource);

  onProgress?.(25, "Loading offline Tesseract WASM...");
  const result = await Tesseract.recognize(canvas, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text") {
        const pct = 35 + Math.round((m.progress || 0) * 60);
        onProgress?.(pct, "Recognizing text offline...");
      } else if (m.status === "loading language traineddata") {
        onProgress?.(30, "Loading language model...");
      }
    },
  });

  canvas.width = 0;
  canvas.height = 0;

  onProgress?.(100, "Completed");
  return {
    rawText: (result.data.text || "").trim(),
    wasInvertedDarkMode,
  };
}

/**
 * Crops a clinical region (e.g. ECG, X-ray, Histology) from the transient screenshot
 * and compresses it using the multi-pass high-quality WebP pipeline.
 */
export async function cropClinicalImageToWebp(
  imageUrl: string,
  cropRect: { x: number; y: number; w: number; h: number } // percentages 0..1
): Promise<string> {
  const { compressImageHighQuality } = await import("./imageCompression");
  const res = await compressImageHighQuality(imageUrl, "balanced", cropRect);
  return res.dataUrl;
}
