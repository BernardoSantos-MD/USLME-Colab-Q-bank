import QRCode from "qrcode";
import jsQR from "jsqr";
import type { StudyStation } from "../types/qbank";

export function buildStudyCheckinUrl(
  stationCode: string,
  method: "qr" | "nfc" | "url" = "qr"
): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://usmle-colab.local";
  const url = new URL(origin);
  url.searchParams.set("studyCheckin", stationCode.trim().toUpperCase());
  url.searchParams.set("method", method);
  return url.toString();
}

export function parseCheckinPayloadFromString(
  rawText: string
): { code: string; label?: string } | null {
  const trimmed = (rawText || "").trim();
  if (!trimmed) return null;

  // 1. Try URL with ?studyCheckin=...
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const u = new URL(trimmed);
      const code = u.searchParams.get("studyCheckin");
      if (code && code.trim()) {
        return { code: code.trim().toUpperCase() };
      }
    }
  } catch {
    // Ignore URL parse error
  }

  // 2. Try JSON payload { studyCheckin: "...", label?: "..." }
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        studyCheckin?: string;
        code?: string;
        label?: string;
      };
      const code = (parsed.studyCheckin || parsed.code || "").trim();
      if (code) {
        return { code: code.toUpperCase(), label: parsed.label };
      }
    } catch {
      // Ignore JSON error
    }
  }

  // 3. Try URN/prefix like "USMLE-CHECKIN:DESK-HOME"
  const prefixMatch = trimmed.match(/^USMLE[-_]CHECKIN[:/](.+)$/i);
  if (prefixMatch?.[1]) {
    return { code: prefixMatch[1].trim().toUpperCase() };
  }

  // 4. Plain short station code
  if (/^[A-Za-z0-9_-]{2,40}$/.test(trimmed)) {
    return { code: trimmed.toUpperCase() };
  }

  return null;
}

export async function generateCheckinQrDataUrl(
  payloadUrl: string,
  width = 320
): Promise<string> {
  return QRCode.toDataURL(payloadUrl, {
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

export async function downloadPrintableQrStationCard(
  station: StudyStation,
  payloadUrl: string,
  subtitle = "Scan to Check-In / Check-Out"
): Promise<void> {
  const qrDataUrl = await generateCheckinQrDataUrl(payloadUrl, 520);
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
  ctx.setLineDash([]);

  ctx.fillStyle = "#0369a1";
  ctx.fillRect(60, 64, canvas.width - 120, 64);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("USLME-COLAB STUDY STATION", canvas.width / 2, 105);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 36px Inter, system-ui, sans-serif";
  ctx.fillText(station.label, canvas.width / 2, 185);

  ctx.fillStyle = "#475569";
  ctx.font = "600 22px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`CODE: ${station.code} · ${station.defaultActivity.toUpperCase()}`, canvas.width / 2, 224);

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("QR render error"));
    img.src = qrDataUrl;
  });
  ctx.drawImage(img, 120, 260, 480, 480);

  ctx.fillStyle = "#334155";
  ctx.font = "600 22px Inter, system-ui, sans-serif";
  ctx.fillText(subtitle, canvas.width / 2, 792);

  ctx.fillStyle = "#64748b";
  ctx.font = "16px ui-monospace, SFMono-Regular, monospace";
  const shortUrl =
    payloadUrl.length > 56 ? `${payloadUrl.slice(0, 53)}...` : payloadUrl;
  ctx.fillText(shortUrl, canvas.width / 2, 836);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `checkin-station-${station.code.toLowerCase()}.png`;
  link.click();
}

export async function decodeQrFromCanvas(
  canvas: HTMLCanvasElement
): Promise<string | null> {
  // 1. Try native BarcodeDetector first when available
  const win = window as unknown as {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => {
      detect: (src: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
    };
  };
  if (typeof win.BarcodeDetector === "function") {
    try {
      const detector = new win.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(canvas);
      const val = codes.find((c) => c.rawValue)?.rawValue;
      if (val) return val;
    } catch {
      // Fall back to jsQR
    }
  }

  // 2. Fallback to jsQR
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const res = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: "attemptBoth",
  });
  return res?.data ?? null;
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = url;
    });
    const maxSide = 1200;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await decodeQrFromCanvas(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function isWebNfcSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "NDEFReader" in window;
}

interface NdefReadingEventLike {
  message?: {
    records?: Array<{
      recordType?: string;
      data?: DataView;
      encoding?: string;
    }>;
  };
}

interface NdefReaderLike {
  scan: (opts?: { signal?: AbortSignal }) => Promise<void>;
  write: (msg: {
    records: Array<{ recordType: string; data: string }>;
  }) => Promise<void>;
  addEventListener: (
    type: string,
    listener: (ev: NdefReadingEventLike) => void
  ) => void;
}

export async function writeCheckinNfcTag(
  payloadUrl: string,
  stationCode: string
): Promise<void> {
  const NdefCtor = (
    window as unknown as { NDEFReader?: new () => NdefReaderLike }
  ).NDEFReader;
  if (!NdefCtor) {
    throw new Error("Web NFC is not supported on this browser/device.");
  }
  const ndef = new NdefCtor();
  await ndef.write({
    records: [
      { recordType: "url", data: payloadUrl },
      { recordType: "text", data: `USMLE-CHECKIN:${stationCode}` },
    ],
  });
}

export async function startNfcScan(
  onPayload: (rawText: string) => void,
  onError: (msg: string) => void
): Promise<() => void> {
  const NdefCtor = (
    window as unknown as { NDEFReader?: new () => NdefReaderLike }
  ).NDEFReader;
  if (!NdefCtor) {
    throw new Error("Web NFC is not supported on this browser/device.");
  }
  const controller = new AbortController();
  const ndef = new NdefCtor();

  ndef.addEventListener("reading", (event) => {
    const records = event.message?.records ?? [];
    for (const rec of records) {
      if (!rec.data) continue;
      const decoder = new TextDecoder(rec.encoding || "utf-8");
      const text = decoder.decode(rec.data);
      if (text) {
        onPayload(text);
        return;
      }
    }
  });

  ndef.addEventListener("readingerror", () => {
    onError("Could not read NFC tag data. Hold tag steady against device back.");
  });

  await ndef.scan({ signal: controller.signal });
  return () => controller.abort();
}
