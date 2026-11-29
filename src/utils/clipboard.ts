export type ExtractedClipboardImage =
  | { kind: "blob"; blob: Blob }
  | { kind: "url"; url: string };

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function renderImageToPngBlob(src: string): Promise<Blob> {
  const img = new Image();
  if (!/^data:/i.test(src) && !/^blob:/i.test(src)) {
    img.crossOrigin = "anonymous";
  }
  const loaded = await new Promise<boolean>((resolve) => {
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
  if (!loaded || !img.naturalWidth || !img.naturalHeight) {
    throw new Error("Unable to load image for clipboard copy.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable.");
  }
  ctx.drawImage(img, 0, 0);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      canvas.width = 0;
      canvas.height = 0;
      if (blob) resolve(blob);
      else reject(new Error("Could not encode PNG for clipboard."));
    }, "image/png");
  });
}

/**
 * Copies an image (data URL, blob URL, or CORS-enabled HTTP URL) to the device clipboard as PNG.
 * Uses a Promise inside ClipboardItem so Safari/iOS/Chrome retain the user-gesture context.
 */
export async function copyImageToClipboard(src: string): Promise<void> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error(
      "Image clipboard copy is not supported in this browser context."
    );
  }

  const pngPromise = renderImageToPngBlob(src);
  const item = new ClipboardItem({ "image/png": pngPromise });
  await navigator.clipboard.write([item]);
}

function extractImageUrlFromHtml(html: string): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!match?.[1]) return null;
  const candidate = match[1].replace(/&amp;/g, "&").trim();
  if (/^(https?:\/\/|data:image\/)/i.test(candidate)) {
    return candidate;
  }
  return null;
}

function looksLikeDirectImageUrlOrDataUrl(text: string): string | null {
  const clean = (text || "").trim();
  if (!clean) return null;
  if (/^data:image\/[a-z0-9+.-]+;base64,/i.test(clean)) return clean;
  if (
    /^https?:\/\/\S+\.(png|jpe?g|webp|gif|bmp|svg)(\?\S*)?$/i.test(clean) ||
    /^https?:\/\/(pbs\.twimg\.com|scontent|media\.tenor\.com|upload\.wikimedia\.org|i\.imgur\.com)\S+/i.test(
      clean
    )
  ) {
    return clean;
  }
  return null;
}

export type ClipboardImageReadResult =
  | { status: "ok"; media: ExtractedClipboardImage }
  | { status: "empty" }
  | { status: "permission_blocked" }
  | { status: "unsupported" };

function isImageFilename(name: string): boolean {
  return /\.(png|jpe?g|webp|gif|bmp|svg|heic|heif|avif|tiff?)$/i.test(name || "");
}

/**
 * Extracts pasted images from ClipboardEvent DataTransfer, supporting:
 * 1) Raw image blobs (screenshots, WhatsApp, Photos, right-click Copy Image)
 * 2) Rich text/html <img src="..."> payloads from social media / web browsers
 * 3) Direct image URLs or data:image URLs in plain text
 */
export async function extractImageFromDataTransfer(
  dt: DataTransfer | null
): Promise<ExtractedClipboardImage | null> {
  if (!dt) return null;

  if (dt.items) {
    for (const item of Array.from(dt.items)) {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (
          file &&
          (item.type.startsWith("image/") ||
            file.type.startsWith("image/") ||
            isImageFilename(file.name))
        ) {
          return { kind: "blob", blob: file };
        }
      }
    }
  }

  if (dt.files && dt.files.length > 0) {
    for (const f of Array.from(dt.files)) {
      if (f.type.startsWith("image/") || isImageFilename(f.name)) {
        return { kind: "blob", blob: f };
      }
    }
  }

  const html = dt.getData("text/html");
  const htmlImg = extractImageUrlFromHtml(html);
  if (htmlImg) {
    if (htmlImg.startsWith("data:image/")) {
      const res = await fetch(htmlImg);
      return { kind: "blob", blob: await res.blob() };
    }
    return { kind: "url", url: htmlImg };
  }

  const text = dt.getData("text/plain");
  const direct = looksLikeDirectImageUrlOrDataUrl(text);
  if (direct) {
    if (direct.startsWith("data:image/")) {
      const res = await fetch(direct);
      return { kind: "blob", blob: await res.blob() };
    }
    return { kind: "url", url: direct };
  }

  return null;
}

/**
 * Reads an image from the system clipboard with explicit status differentiating
 * empty clipboard vs mobile browser permission blocks vs unsupported APIs.
 */
export async function readImageFromSystemClipboardWithStatus(): Promise<ClipboardImageReadResult> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return { status: "unsupported" };
  }

  try {
    if (typeof navigator.clipboard.read === "function") {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          return { status: "ok", media: { kind: "blob", blob } };
        }
      }
      for (const item of items) {
        if (item.types.includes("text/html")) {
          const blob = await item.getType("text/html");
          const html = await blob.text();
          const url = extractImageUrlFromHtml(html);
          if (url) {
            if (url.startsWith("data:image/")) {
              const res = await fetch(url);
              return { status: "ok", media: { kind: "blob", blob: await res.blob() } };
            }
            return { status: "ok", media: { kind: "url", url } };
          }
        }
        if (item.types.includes("text/plain")) {
          const blob = await item.getType("text/plain");
          const txt = await blob.text();
          const direct = looksLikeDirectImageUrlOrDataUrl(txt);
          if (direct) {
            if (direct.startsWith("data:image/")) {
              const res = await fetch(direct);
              return { status: "ok", media: { kind: "blob", blob: await res.blob() } };
            }
            return { status: "ok", media: { kind: "url", url: direct } };
          }
        }
      }
      return { status: "empty" };
    }

    if (typeof navigator.clipboard.readText === "function") {
      const txt = await navigator.clipboard.readText();
      const direct = looksLikeDirectImageUrlOrDataUrl(txt);
      if (direct) return { status: "ok", media: { kind: "url", url: direct } };
      return { status: "empty" };
    }

    return { status: "unsupported" };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (
      name === "NotAllowedError" ||
      name === "SecurityError" ||
      msg.includes("permission") ||
      msg.includes("denied") ||
      msg.includes("gesture")
    ) {
      return { status: "permission_blocked" };
    }
    return { status: "unsupported" };
  }
}

export async function readImageFromSystemClipboard(): Promise<ExtractedClipboardImage | null> {
  const res = await readImageFromSystemClipboardWithStatus();
  return res.status === "ok" ? res.media : null;
}

export async function readTextFromSystemClipboard(): Promise<string | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.readText !== "function"
  ) {
    return null;
  }
  const text = await navigator.clipboard.readText();
  return text || null;
}
