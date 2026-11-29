import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import zlib from "zlib";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { fileURLToPath } from "url";
import {
  extractRoutingOptions,
  generateRoutedContent,
  getAiProvidersStatus,
  isGeminiConfigured,
  isOpenAiConfigured,
  transcribeAudioWithOpenAiFallback,
} from "./server/aiRouter";

dotenv.config();

// Zero-dependency DOCX ZIP reader for word/document.xml
function extractDocxTextFromBase64(base64: string): string {
  try {
    const buf = Buffer.from(base64, "base64");
    let offset = 0;
    while (offset + 30 < buf.length) {
      if (buf.readUInt32LE(offset) !== 0x04034b50) break;
      const compressionMethod = buf.readUInt16LE(offset + 8);
      const compressedSize = buf.readUInt32LE(offset + 18);
      const fileNameLen = buf.readUInt16LE(offset + 26);
      const extraLen = buf.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const fileName = buf.toString("utf8", nameStart, nameStart + fileNameLen);
      const dataStart = nameStart + fileNameLen + extraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buf.length) break;
      if (fileName === "word/document.xml") {
        const rawSlice = buf.subarray(dataStart, dataEnd);
        const xmlBuf =
          compressionMethod === 8 ? zlib.inflateRawSync(rawSlice) : rawSlice;
        return xmlBuf
          .toString("utf8")
          .replace(/<w:p[^>]*>/g, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/[ \t]+/g, " ")
          .replace(/\n\s+/g, "\n")
          .trim()
          .slice(0, 24000);
      }
      offset = dataEnd;
    }
  } catch {
    // Fallback below
  }
  return "";
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Short-TTL cache for verified Google OAuth access tokens and Firebase ID tokens
const tokenCache = new Map<string, { expiresAt: number; email?: string }>();

let firebaseApiKey = "";
let firebaseProjectId = "";
try {
  const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as {
      apiKey?: string;
      projectId?: string;
    };
    firebaseApiKey = parsed.apiKey || "";
    firebaseProjectId = parsed.projectId || "";
  }
} catch {
  // Ignore config read issues
}

async function verifyGoogleBearerToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error:
        "Google sign-in required to access AI features. Connect your Google account or switch from Anonymous mode.",
    });
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ error: "Missing Google access token." });
  }

  const cached = tokenCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return next();
  }

  try {
    // 1. Check if this is a Firebase ID token (persisted across app restarts)
    if (token.split(".").length === 3 && firebaseApiKey) {
      let audMatches = true;
      if (firebaseProjectId) {
        try {
          const payloadB64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
          const payload = JSON.parse(
            Buffer.from(payloadB64, "base64").toString("utf8")
          ) as { aud?: string };
          if (payload.aud && payload.aud !== firebaseProjectId) {
            audMatches = false;
          }
        } catch {
          audMatches = false;
        }
      }

      if (audMatches) {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
            firebaseApiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: token }),
          }
        );
        if (lookupRes.ok) {
          const lookupData = (await lookupRes.json()) as {
            users?: Array<{ localId?: string; email?: string }>;
          };
          if (lookupData.users && lookupData.users.length > 0) {
            tokenCache.set(token, {
              expiresAt: Date.now() + 5 * 60 * 1000,
              email: lookupData.users[0].email,
            });
            return next();
          }
        }
      }
      tokenCache.delete(token);
      return res.status(401).json({
        error:
          "Your Google session expired. Please sign in with Google again.",
      });
    }

    // 2. Otherwise verify Google OAuth2 access token
    const infoRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
        token
      )}`
    );
    if (!infoRes.ok) {
      tokenCache.delete(token);
      return res.status(401).json({
        error:
          "Your Google session expired. Please sign in with Google again.",
      });
    }
    const info = (await infoRes.json()) as {
      expires_in?: string;
      email?: string;
    };
    const ttlMs = Math.min(
      5 * 60 * 1000,
      Math.max(30_000, Number(info.expires_in || 60) * 1000)
    );
    tokenCache.set(token, {
      expiresAt: Date.now() + ttlMs,
      email: info.email,
    });
    return next();
  } catch (err) {
    console.error("[Google Token Verification Error]", err);
    return res
      .status(502)
      .json({ error: "Could not verify Google sign-in token." });
  }
}

function getGeminiClient(apiVersion?: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server (Settings > Secrets)."
    );
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
  "audio/flac",
]);

function normalizeAudioMimeType(raw?: string): string {
  if (!raw || typeof raw !== "string") return "audio/webm";
  const base = raw.split(";")[0].trim().toLowerCase();
  if (base === "audio/x-m4a" || base === "audio/m4a" || base === "video/mp4") {
    return "audio/mp4";
  }
  if (base === "audio/x-wav") return "audio/wav";
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  if (base.startsWith("audio/")) return base;
  return "audio/webm";
}

function extractReadableError(err: unknown): {
  status: number;
  message: string;
} {
  const raw =
    err instanceof Error ? err.message : "Error processing request with Gemini.";
  let parsedMessage = raw;
  let parsedCode = 0;

  try {
    const jsonStart = raw.indexOf("{");
    if (jsonStart >= 0) {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed.error?.message) parsedMessage = parsed.error.message;
      if (parsed.error?.code) parsedCode = parsed.error.code;
    }
  } catch {
    // Keep raw string
  }

  const status =
    parsedCode === 503 ||
    raw.includes("503") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("high demand")
      ? 503
      : parsedCode === 429 ||
          raw.includes("429") ||
          raw.includes("RESOURCE_EXHAUSTED")
        ? 429
        : parsedCode === 403 ||
            raw.includes("403") ||
            raw.includes("PERMISSION_DENIED")
          ? 403
          : parsedCode === 401 || raw.includes("(401)")
            ? 401
            : parsedCode === 400 ||
                raw.includes("API_KEY") ||
                raw.includes("API key not valid")
              ? 400
              : 500;

  if (
    parsedMessage.includes("API key not valid") ||
    raw.includes("API_KEY_INVALID") ||
    raw.includes("Incorrect API key")
  ) {
    parsedMessage = `${parsedMessage} Check GEMINI_API_KEY (or configure OPENAI_API_KEY / ANTHROPIC_API_KEY with Automatic Fallback) in Settings > Secrets.`;
  }

  return { status, message: parsedMessage };
}

function handleGeminiError(err: unknown, res: express.Response) {
  console.error("[Gemini API Error]", err);
  const { status, message } = extractReadableError(err);
  res.status(status).json({ error: message });
}

function isRetryableGeminiError(err: unknown): boolean {
  const { status } = extractReadableError(err);
  const raw = err instanceof Error ? err.message : String(err);
  return (
    status === 503 ||
    status === 429 ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("high demand") ||
    raw.includes("ECONNRESET") ||
    raw.includes("fetch failed")
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function hasValidOptionalGoogleToken(
  req: express.Request
): Promise<boolean> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return false;
  const cached = tokenCache.get(token);
  if (cached && cached.expiresAt > Date.now()) return true;
  try {
    const infoRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
        token
      )}`
    );
    if (!infoRes.ok) return false;
    const info = (await infoRes.json()) as {
      expires_in?: string;
      email?: string;
    };
    const ttlMs = Math.min(
      5 * 60 * 1000,
      Math.max(30_000, Number(info.expires_in || 60) * 1000)
    );
    tokenCache.set(token, {
      expiresAt: Date.now() + ttlMs,
      email: info.email,
    });
    return true;
  } catch {
    return false;
  }
}

async function translateViaPublicFallback(
  text: string,
  targetLang: string
): Promise<string> {
  const tl = targetLang === "zh-CN" ? "zh-CN" : targetLang;
  // Primary free endpoint (GTX)
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      tl
    )}&dt=t`;
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "User-Agent": "USLME-Colab-Q-bank/1.0",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: new URLSearchParams({ q: text.slice(0, 4500) }).toString(),
    });
    if (resp.ok) {
      const data = (await resp.json()) as unknown[];
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = (data[0] as unknown[][])
          .map((seg) => (typeof seg?.[0] === "string" ? seg[0] : ""))
          .join("")
          .trim();
        if (joined) return joined;
      }
    }
  } catch {
    // Fall through to MyMemory
  }

  // Secondary fallback (MyMemory)
  const mmLang = targetLang === "pt-BR" ? "pt-BR" : targetLang.slice(0, 2);
  const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text.slice(0, 500)
  )}&langpair=en|${encodeURIComponent(mmLang)}`;
  const mmResp = await fetch(mmUrl);
  if (mmResp.ok) {
    const mmData = (await mmResp.json()) as {
      responseData?: { translatedText?: string };
    };
    if (mmData.responseData?.translatedText) {
      return mmData.responseData.translatedText;
    }
  }
  throw new Error("Real-time translation service temporarily unavailable.");
}

async function translateBatchViaPublicFallback(
  segments: string[],
  targetLang: string
): Promise<string[]> {
  if (segments.length === 0) return [];
  if (segments.length === 1) {
    return [await translateViaPublicFallback(segments[0], targetLang)];
  }

  // Pack all segments using numeric triple-bracket sentinel markers ([[[0]]], [[[1]]], ...)
  // Unlike JSON (where keys get translated) or plain CSV (which collides with medical commas),
  // numeric bracket markers pass untouched through non-AI machine translators in 1 single call.
  const taggedPayload = segments
    .map((seg, idx) => `[[[${idx}]]]\n${seg}`)
    .join("\n");

  if (taggedPayload.length <= 4500) {
    try {
      const translatedBlock = await translateViaPublicFallback(
        taggedPayload,
        targetLang
      );
      const markerRegex = /\[\s*\[\s*\[\s*(\d+)\s*\]\s*\]\s*\]/g;
      const matches = [...translatedBlock.matchAll(markerRegex)];
      if (matches.length >= segments.length) {
        const parsed = new Array<string>(segments.length).fill("");
        for (let i = 0; i < matches.length; i++) {
          const segIdx = Number(matches[i][1]);
          if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx >= segments.length) {
            continue;
          }
          const start = (matches[i].index ?? 0) + matches[i][0].length;
          const end =
            i + 1 < matches.length
              ? (matches[i + 1].index ?? translatedBlock.length)
              : translatedBlock.length;
          parsed[segIdx] = translatedBlock.slice(start, end).trim();
        }
        if (parsed.every((p) => p.length > 0)) {
          return parsed;
        }
      }
    } catch {
      // Fallback below if single batch fails or exceeds MyMemory limit
    }
  }

  return Promise.all(
    segments.map(async (seg) => {
      try {
        return await translateViaPublicFallback(seg, targetLang);
      } catch {
        return seg;
      }
    })
  );
}

const TARGET_LANG_LABELS: Record<string, string> = {
  "pt-BR": "Brazilian Portuguese (Português-BR)",
  es: "Spanish (Español)",
  fr: "French (Français)",
  de: "German (Deutsch)",
  it: "Italian (Italiano)",
  ja: "Japanese (日本語)",
  "zh-CN": "Simplified Chinese (简体中文)",
  ar: "Arabic (العربية)",
  "en-US": "Medical English (USMLE standard)",
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    const status = getAiProvidersStatus();
    res.json({
      ok: true,
      hasGeminiKey: isGeminiConfigured(),
      hasAnyAiProvider: status.hasAnyConfigured,
    });
  });

  app.get("/api/ai/providers", (_req, res) => {
    res.json(getAiProvidersStatus());
  });

  // 1. Contextual USMLE AI Tutor Chat (Authenticated via Google Bearer Token)
  app.post("/api/gemini/chat", verifyGoogleBearerToken, async (req, res) => {
    try {
      const {
        question,
        history,
        message,
        audioBase64,
        audioMimeType,
        mode,
        selectedText,
        preferredLang = "pt-BR",
      } = req.body as {
        question: {
          title: string;
          clinicalSummary?: string;
          step: string;
          stemEn: string;
          stemTranslated?: string;
          labsText?: string;
          options: { letter: string; text: string; explanation?: string }[];
          correctOption: string;
          selectedOption?: string | null;
          hint?: string;
          explanation?: string;
          notes?: string;
          errorReason?: string;
          tags?: string[];
          sourceUrl?: string;
          reviewComment?: string;
          difficultyFeedback?: string;
          clinicalImageWebp?: string | null;
          imageUrl?: string;
          imageCitation?: string;
          isRevealed?: boolean;
        };
        history?: { role: "user" | "assistant"; content: string }[];
        message?: string;
        audioBase64?: string;
        audioMimeType?: string;
        mode?:
          | "socratic"
          | "concepts"
          | "distractors"
          | "differentials"
          | "general";
        selectedText?: string;
        preferredLang?: string;
      };

      const trimmedMessage = (message ?? "").trim();
      const hasAudio = Boolean(audioBase64 && audioBase64.trim());
      if (!question || (!trimmedMessage && !hasAudio)) {
        return res
          .status(400)
          .json({ error: "Question context and a message or audio clip are required." });
      }

      const routing = extractRoutingOptions(req);
      const langDesc =
        TARGET_LANG_LABELS[preferredLang] ||
        "the student's preferred language alongside English medical terms";

      const isRevealed = Boolean(question.isRevealed);
      const spoilerGuard = isRevealed
        ? `Correct answer: ${question.correctOption}. ${
            question.selectedOption
              ? `Student selected: ${question.selectedOption}.`
              : ""
          }`
        : `IMPORTANT: The student has NOT revealed the official answer yet. Do NOT reveal the correct letter directly unless explicitly asked. Guide clinical reasoning without spoiling the final diagnosis or answer key.`;

      const modeDirective =
        mode === "socratic"
          ? "Use Socratic Tutor mode: ask short, targeted clinical questions about clues in the vignette to guide reasoning without giving away the answer."
          : mode === "concepts"
            ? "Provide a structured, high-yield summary of the core pathophysiologic, pharmacologic, or anatomic concepts needed to solve this question."
            : mode === "distractors"
              ? "Break down every option (A–E): explain why incorrect options are wrong here and what clinical change would make each distractor correct."
              : mode === "differentials"
                ? "Build a clear comparative differential diagnosis matrix (USMLE look-alikes) contrasting clinical clues, labs, and mechanisms."
                : "Respond clearly, concisely, and focused on USMLE clinical reasoning.";

      const optionsText = (question.options ?? [])
        .map((o) => {
          const base = `${o.letter}) ${o.text}`;
          if (isRevealed && o.explanation?.trim()) {
            return `${base}\n   [Recorded Option ${o.letter} Rationale]: ${o.explanation.trim()}`;
          }
          return base;
        })
        .join("\n");

      const metaContextLines: string[] = [];
      if (isRevealed && question.clinicalSummary?.trim()) {
        metaContextLines.push(`Clinical Summary (Spoiler): ${question.clinicalSummary.trim()}`);
      }
      if (question.tags?.length) {
        metaContextLines.push(`Tags/Topics: ${question.tags.join(", ")}`);
      }
      if (question.sourceUrl?.trim()) {
        metaContextLines.push(`Source Reference: ${question.sourceUrl.trim()}`);
      }
      if (question.hint?.trim()) {
        metaContextLines.push(`Question Hint: ${question.hint.trim()}`);
      }
      if (question.stemTranslated?.trim()) {
        metaContextLines.push(`Stored Vignette Translation: ${question.stemTranslated.trim()}`);
      }
      if (question.notes?.trim()) {
        metaContextLines.push(`Student Personal Notes:\n${question.notes.trim()}`);
      }
      if (isRevealed && question.errorReason?.trim()) {
        metaContextLines.push(`Error Journal Tag: ${question.errorReason.trim()}`);
      }
      if (isRevealed && question.difficultyFeedback?.trim()) {
        metaContextLines.push(`Difficulty Rating: ${question.difficultyFeedback.trim()}`);
      }
      if (isRevealed && question.reviewComment?.trim()) {
        metaContextLines.push(`Peer Review Comment: ${question.reviewComment.trim()}`);
      }
      if (question.imageCitation?.trim()) {
        metaContextLines.push(`Clinical Image Citation: ${question.imageCitation.trim()}`);
      }

      const systemInstruction = `You are a USMLE medical educator (Step 1, Step 2 CK, Step 3) tutoring bilingually: respond primarily in ${langDesc}, while keeping essential USMLE medical terminology in English (in parentheses or italics) so the student masters exam vocabulary.

${modeDirective}
${spoilerGuard}

Full registered question context:
Title: ${question.title} (${question.step})
Vignette (EN): ${question.stemEn}
${question.labsText ? `Labs/Vitals:\n${question.labsText}\n` : ""}Options:
${optionsText}
${isRevealed && question.explanation ? `Recorded Official Explanation:\n${question.explanation}\n` : ""}${metaContextLines.length ? `${metaContextLines.join("\n")}\n` : ""}${selectedText ? `\nHighlighted excerpt:\n"${selectedText}"` : ""}

If a clinical image is attached in this conversation, actively analyze its visual findings (e.g. ECG waves, radiographic opacities, histology, skin lesions) as part of your explanation. Keep responses well-structured with concise Markdown bullet points.`;

      // Resolve optional clinical image inlineData (base64 data URL or SSRF-safe HTTPS URL)
      let imageInlinePart: {
        inlineData: { mimeType: string; data: string };
      } | null = null;
      if (question.clinicalImageWebp?.startsWith("data:image/")) {
        const match = question.clinicalImageWebp.match(
          /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/
        );
        if (match) {
          imageInlinePart = {
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          };
        }
      } else if (question.imageUrl && /^https:\/\//i.test(question.imageUrl.trim())) {
        try {
          const parsedImgUrl = new URL(question.imageUrl.trim());
          const host = parsedImgUrl.hostname.toLowerCase();
          const isPrivateHost =
            host === "localhost" ||
            host.startsWith("127.") ||
            host.startsWith("10.") ||
            host.startsWith("192.168.") ||
            host.startsWith("169.254.") ||
            host === "::1";
          if (!isPrivateHost) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 3500);
            try {
              const imgResp = await fetch(parsedImgUrl.toString(), {
                signal: controller.signal,
                headers: { "User-Agent": "USLME-Colab-Q-bank/1.0" },
              });
              const ctype = imgResp.headers.get("content-type") || "";
              if (imgResp.ok && ctype.startsWith("image/")) {
                const ab = await imgResp.arrayBuffer();
                if (ab.byteLength > 0 && ab.byteLength <= 4 * 1024 * 1024) {
                  imageInlinePart = {
                    inlineData: {
                      mimeType: ctype.split(";")[0].trim(),
                      data: Buffer.from(ab).toString("base64"),
                    },
                  };
                }
              }
            } finally {
              clearTimeout(timeout);
            }
          }
        } catch {
          // Ignore external image fetch failures; text tutoring proceeds normally
        }
      }

      const priorHistory = (history ?? []).slice(-10).map((h) => ({
        role: h.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: h.content }],
      }));

      const userParts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (imageInlinePart) {
        userParts.push(imageInlinePart);
      }
      if (hasAudio && audioBase64) {
        userParts.push({
          inlineData: {
            mimeType: normalizeAudioMimeType(audioMimeType),
            data: audioBase64.trim(),
          },
        });
      }
      userParts.push({
        text: trimmedMessage
          ? trimmedMessage
          : "Listen carefully to the student's spoken question in the attached audio clip. First summarize what they asked in one brief quoted line (> \"...\"), then answer their medical question clearly.",
      });

      const contents = [
        ...priorHistory,
        { role: "user" as const, parts: userParts },
      ];

      const response = await generateRoutedContent({
        contents,
        systemInstruction,
        preferThinkingLow: true,
        routing,
      });

      res.setHeader("X-AI-Provider-Used", response.providerUsed);
      res.json({
        reply: response.text ?? "",
        providerUsed: response.providerUsed,
        fallbackFrom: response.fallbackFrom,
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 2. Real-Time Bilingual Translation (Works in Anonymous Mode AND Google Mode, including Answer Options!)
  app.post("/api/translate", async (req, res) => {
    try {
      const {
        text,
        options,
        targetLang = "pt-BR",
        context,
      } = req.body as {
        text: string;
        options?: { letter: string; text: string }[];
        targetLang?: string;
        context?: string;
      };

      if (!text?.trim()) {
        return res
          .status(400)
          .json({ error: "Text for translation is required." });
      }

      const cleanOptions = (options ?? []).filter((o) => o.text?.trim());
      const isAuthed = await hasValidOptionalGoogleToken(req);
      const hasAnyAi = getAiProvidersStatus().hasAnyConfigured;

      if (isAuthed && hasAnyAi) {
        try {
          const langLabel = TARGET_LANG_LABELS[targetLang] || targetLang;
          const optionsPrompt =
            cleanOptions.length > 0
              ? `\n\nAlso translate each answer option accurately:\n${cleanOptions
                  .map((o) => `${o.letter}) ${o.text}`)
                  .join("\n")}`
              : "";

          const response = await generateRoutedContent({
            contents: `Translate and clinically explain the following medical text into ${langLabel}:
"${text}"${optionsPrompt}
${context ? `\nClinical context: ${context.slice(0, 600)}` : ""}`,
            routing: extractRoutingOptions(req),
            systemInstruction: `You are a bilingual USMLE medical translator translating accurately into ${langLabel}. Provide faithful medical translation of the stem and every answer choice, a brief clinical pearl, and up to 4 key medical terms.`,
            preferThinkingLow: true,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translation: {
                  type: Type.STRING,
                  description: "Accurate medical translation in target language.",
                },
                translatedOptions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      letter: { type: Type.STRING },
                      translation: { type: Type.STRING },
                    },
                  },
                  description: "Translated text for each provided answer option.",
                },
                clinicalNote: {
                  type: Type.STRING,
                  description:
                    "Short 1-2 sentence clinical meaning for USMLE prep in target language.",
                },
                keyTerms: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      en: { type: Type.STRING },
                      translated: { type: Type.STRING },
                    },
                  },
                  description: "Up to 4 key medical terms from the excerpt.",
                },
              },
            },
          });

          const parsed = JSON.parse(response.text || "{}") as {
            translation?: string;
            translatedOptions?: { letter: string; translation: string }[];
            clinicalNote?: string;
            keyTerms?: { en: string; translated: string }[];
          };
          if (parsed.translation) {
            const optionMap: Record<string, string> = {};
            for (const item of parsed.translatedOptions ?? []) {
              if (item.letter && item.translation) {
                optionMap[item.letter.trim().toUpperCase()] =
                  item.translation.trim();
              }
            }
            return res.json({
              translation: parsed.translation,
              options: optionMap,
              clinicalNote: parsed.clinicalNote || "",
              keyTerms: parsed.keyTerms || [],
              provider: "gemini",
            });
          }
        } catch (geminiErr) {
          console.warn(
            "[Gemini Translate Fallback to Standard Translator]",
            geminiErr
          );
        }
      }

      const batchInputs = [text, ...cleanOptions.map((o) => o.text)];
      const batchOutputs = await translateBatchViaPublicFallback(
        batchInputs,
        targetLang
      );
      const translatedText = batchOutputs[0] || text;
      const translatedOptionPairs = cleanOptions.map((o, idx) => [
        o.letter,
        batchOutputs[idx + 1] || o.text,
      ]);

      return res.json({
        translation: translatedText,
        options: Object.fromEntries(translatedOptionPairs),
        clinicalNote: "",
        keyTerms: [],
        provider: "standard",
      });
    } catch (err) {
      const { status, message } = extractReadableError(err);
      res.status(status === 500 ? 502 : status).json({ error: message });
    }
  });

  // 2b. Non-Blocking Anonymous & Logged-In Text-to-Speech MP3 Endpoint
  app.get("/api/tts", async (req, res) => {
    try {
      const text = String(req.query.text || "").replace(/\s+/g, " ").trim();
      const rawLang = String(req.query.lang || "en-US").trim();
      if (!text) {
        return res.status(400).json({ error: "Text is required." });
      }

      const tl =
        rawLang.toLowerCase().startsWith("pt")
          ? "pt-BR"
          : rawLang.toLowerCase().startsWith("zh")
            ? "zh-CN"
            : rawLang.slice(0, 2) || "en";

      // Split into <= 180 character sentence chunks for reliable MP3 concatenation
      const sentences = text.slice(0, 1200).match(/[^.!?]+[.!?]*\s*/g) ?? [
        text.slice(0, 1200),
      ];
      const chunks: string[] = [];
      let current = "";
      for (const s of sentences) {
        const seg = s.trim();
        if (!seg) continue;
        if ((current + " " + seg).trim().length <= 180) {
          current = (current + " " + seg).trim();
        } else {
          if (current) chunks.push(current);
          if (seg.length <= 180) {
            current = seg;
          } else {
            const words = seg.split(" ");
            let part = "";
            for (const w of words) {
              if ((part + " " + w).trim().length <= 180) {
                part = (part + " " + w).trim();
              } else {
                if (part) chunks.push(part);
                part = w;
              }
            }
            current = part;
          }
        }
      }
      if (current) chunks.push(current);

      const audioBuffers: Buffer[] = [];
      for (const chunk of chunks) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
            tl
          )}&q=${encodeURIComponent(chunk)}`;
          const ttsRes = await fetch(url, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0",
            },
          });
          if (ttsRes.ok) {
            const ab = await ttsRes.arrayBuffer();
            if (ab.byteLength > 0) {
              audioBuffers.push(Buffer.from(ab));
            }
          }
        } finally {
          clearTimeout(timeout);
        }
      }

      if (audioBuffers.length === 0) {
        return res
          .status(502)
          .json({ error: "Text-to-speech stream unavailable." });
      }

      const combined = Buffer.concat(audioBuffers);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Length", String(combined.length));
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.send(combined);
    } catch (err) {
      console.error("[Anonymous TTS Error]", err);
      return res.status(502).json({ error: "Text-to-speech failed." });
    }
  });

  // Legacy alias kept authenticated for compatibility
  app.post(
    "/api/gemini/translate",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          text,
          targetLang = "pt-BR",
          context,
        } = req.body as {
          text: string;
          targetLang?: string;
          context?: string;
        };

        if (!text?.trim()) {
          return res
            .status(400)
            .json({ error: "Text for translation is required." });
        }

        const langLabel = TARGET_LANG_LABELS[targetLang] || targetLang;

        const response = await generateRoutedContent({
          contents: `Translate and clinically explain the following medical text into ${langLabel}:
"${text}"
${context ? `\nClinical context: ${context.slice(0, 600)}` : ""}`,
          routing: extractRoutingOptions(req),
          systemInstruction: `You are a bilingual USMLE medical translator translating accurately into ${langLabel}. Provide faithful medical translation, a brief clinical pearl, and up to 4 key medical terms.`,
          preferThinkingLow: true,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translation: {
                type: Type.STRING,
                description: "Accurate medical translation in target language.",
              },
              clinicalNote: {
                type: Type.STRING,
                description:
                  "Short 1-2 sentence clinical meaning for USMLE prep in target language.",
              },
              keyTerms: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    en: { type: Type.STRING },
                    translated: { type: Type.STRING },
                  },
                },
                description: "Up to 4 key medical terms from the excerpt.",
              },
            },
          },
        });

        const parsed = JSON.parse(response.text || "{}");
        res.json(parsed);
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 3. Smart Flashcard Generator
  app.post(
    "/api/gemini/flashcard",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          excerpt,
          sourceType,
          questionContext,
          preferredType,
          targetLang = "pt-BR",
        } = req.body as {
          excerpt: string;
          sourceType?: string;
          questionContext?: string;
          preferredType?: "basic" | "cloze";
          targetLang?: string;
        };

        if (!excerpt?.trim()) {
          return res
            .status(400)
            .json({ error: "Selected excerpt is required." });
        }

        const langLabel = TARGET_LANG_LABELS[targetLang] || targetLang;

        const response = await generateRoutedContent({
          contents: `Generate 2 high-yield USMLE flashcards (AnKing style, concise and atomic) from this ${
            sourceType || "question"
          } excerpt:
"${excerpt}"
${questionContext ? `\nQuestion context: ${questionContext.slice(0, 800)}` : ""}
Preferred format: ${
            preferredType === "cloze"
              ? "Cloze Deletion with {{c1::...}}"
              : "Basic Front/Back or Cloze"
          }. Language: ${langLabel} (keep key medical terms in English).`,
          systemInstruction:
            "Create atomic, high-yield USMLE flashcards. For cloze cards use {{c1::term}} syntax.",
          preferThinkingLow: true,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cardType: {
                      type: Type.STRING,
                      description: "'basic' or 'cloze'",
                    },
                    front: {
                      type: Type.STRING,
                      description:
                        "Short question or sentence with {{c1::...}} if cloze.",
                    },
                    back: {
                      type: Type.STRING,
                      description: "Direct answer and brief high-yield pearl.",
                    },
                  },
                },
              },
            },
          },
          routing: extractRoutingOptions(req),
        });

        const parsed = JSON.parse(response.text || '{"cards":[]}');
        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({ ...parsed, providerUsed: response.providerUsed });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 4. Non-spoiler Question Hint Generator
  app.post("/api/gemini/hint", verifyGoogleBearerToken, async (req, res) => {
    try {
      const { stemEn, labsText, preferredLang = "en" } = req.body as {
        stemEn: string;
        labsText?: string;
        preferredLang?: string;
      };
      if (!stemEn) {
        return res.status(400).json({ error: "Question stem is required." });
      }
      const langLabel = TARGET_LANG_LABELS[preferredLang] || "English";
      const response = await generateRoutedContent({
        contents: `Provide ONE short, non-spoiler clinical hint (1-2 sentences in ${langLabel}) that points the student to the key clue in this USMLE vignette without naming the final diagnosis or answer option:\n\n${stemEn}\n${labsText || ""}`,
        preferThinkingLow: true,
        routing: extractRoutingOptions(req),
      });
      res.setHeader("X-AI-Provider-Used", response.providerUsed);
      res.json({
        hint: (response.text ?? "").trim(),
        providerUsed: response.providerUsed,
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 4b. Question Registration AI Assistant (Context-aware single-call JSON completion for empty fields)
  app.post(
    "/api/gemini/register-assist",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        type AssistAction =
          | "tags"
          | "summary"
          | "hint"
          | "explanation"
          | "answer"
          | "extract_ocr"
          | "all";

        interface FormOptionSnapshot {
          letter: string;
          text: string;
          explanation?: string | null;
        }

        interface FormSnapshot {
          step?: string;
          title?: string | null;
          titleAutoGenerated?: boolean;
          clinicalSummary?: string | null;
          stemEn?: string;
          rawOcrText?: string | null;
          labsText?: string | null;
          hint?: string | null;
          explanation?: string | null;
          notes?: string | null;
          sourceUrl?: string | null;
          selectedTags?: string[];
          answerConfirmedByUser?: boolean;
          confirmedCorrectOption?: string | null;
          options?: FormOptionSnapshot[];
        }

        const {
          action = "all",
          stemEn: legacyStemEn,
          labsText: legacyLabsText,
          options: legacyOptions,
          correctOption: legacyCorrectOption,
          availableTags = [],
          preferredLang = "en",
          formSnapshot,
          missingFields,
          missingOptionExplanationLetters,
        } = req.body as {
          action: AssistAction;
          stemEn?: string;
          labsText?: string;
          options?: FormOptionSnapshot[];
          correctOption?: string;
          availableTags?: string[];
          preferredLang?: string;
          formSnapshot?: FormSnapshot;
          missingFields?: string[];
          missingOptionExplanationLetters?: string[];
        };

        const effectiveStem = (formSnapshot?.stemEn ?? legacyStemEn ?? "").trim();
        const effectiveRawOcr = (formSnapshot?.rawOcrText ?? "").trim();
        if (!effectiveStem && !effectiveRawOcr) {
          return res.status(400).json({
            error: "English clinical vignette or provisional OCR raw text is required first.",
          });
        }

        const effectiveOptions = (formSnapshot?.options ?? legacyOptions ?? []).filter(
          (o) => o.text?.trim() || o.explanation?.trim()
        );
        const answerConfirmed =
          formSnapshot?.answerConfirmedByUser ?? Boolean(legacyCorrectOption?.trim());
        const confirmedAnswer = answerConfirmed
          ? (formSnapshot?.confirmedCorrectOption ?? legacyCorrectOption ?? "")
              .trim()
              .charAt(0)
              .toUpperCase()
          : null;

        if (action === "extract_ocr") {
          if (!effectiveRawOcr) {
            return res
              .status(400)
              .json({ error: "Provisional OCR raw text is required." });
          }
          const routing = extractRoutingOptions(req);
          const extractPrompt = `You are a STRICT OCR field parser for a USMLE question form.
Your ONLY job is to extract content that is LITERALLY PRESENT in "rawOcrText" below and map it into the corresponding form fields.

CRITICAL RULES (STRICT EXTRACTION ONLY):
- NEVER invent, guess, deduce, or generate medical hints, clinical summaries, tags, answer keys, or explanations that are NOT literally written in rawOcrText.
- If a field is NOT present in rawOcrText, return "" (empty string) or [] (empty array) for that field.
- For "suggestedTitle": Look at currentAutoTitle ("${formSnapshot?.title || ""}") and titleAutoGenerated=${Boolean(formSnapshot?.titleAutoGenerated)}. If titleAutoGenerated is true AND rawOcrText contains a date/time (e.g. "2023-12-29", "2023-12-29, 11:06", "12/29/2023") or an explicit spoiler-free exam header (e.g. "USMLE Step 1 (2023-12-29, 11:06)" or "Block 2 Q7"), replace ONLY the auto-generated date/time (and step if detected) in currentAutoTitle with the date/time found in rawOcrText. If rawOcrText has NO date/time and NO explicit title header, return "". NEVER put medical diagnoses/spoilers in the title.
- For "detectedStep": return "Step 1", "Step 2 CK", or "Step 3" ONLY if explicitly mentioned in rawOcrText; otherwise "".
- For "extractedSource": return platform domain or question reference (e.g. "app.medall.org", "UWorld #4120") ONLY if visible in rawOcrText (and current sourceUrl is empty); otherwise "".
- For "suggestedStemEn": extract ONLY the clean English clinical vignette from rawOcrText (stripping UI noise like clock, battery percentage, Next/Previous buttons, "Question hint" button labels). Return "" if stemEn is already filled or not present.
- For "suggestedLabsText": extract vital signs / lab values ONLY if present in rawOcrText; otherwise "".
- For "extractedOptions": extract answer options A–E ONLY if present in rawOcrText.
- For "extractedHint": extract ONLY if an actual hint body text is explicitly printed in rawOcrText (ignore a bare "Question hint" button label!). Otherwise return "".
- For "extractedCorrectOption": extract single letter A–E ONLY if rawOcrText explicitly states the answer key (e.g. "Correct Answer: C" or "Answer: B"); otherwise return "". Do NOT solve the medical question!
- For "extractedExplanation" & "extractedOptionExplanations": extract ONLY if printed in rawOcrText; otherwise return "" and [].

Already filled fields (do NOT overwrite if non-empty):
${JSON.stringify(
  {
    stemEn: effectiveStem || null,
    labsText: formSnapshot?.labsText || null,
    hint: formSnapshot?.hint || null,
    sourceUrl: formSnapshot?.sourceUrl || null,
    explanation: formSnapshot?.explanation || null,
    options: effectiveOptions,
  },
  null,
  2
)}

rawOcrText:
"""
${effectiveRawOcr}
"""`;

          const extractResponse = await generateRoutedContent({
            contents: extractPrompt,
            systemInstruction:
              "You are a strict OCR text extractor. Extract ONLY text explicitly present in rawOcrText without inventing or inferring unmentioned fields.",
            preferThinkingLow: true,
            routing,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedTitle: { type: Type.STRING },
                detectedStep: { type: Type.STRING },
                extractedSource: { type: Type.STRING },
                suggestedStemEn: { type: Type.STRING },
                suggestedLabsText: { type: Type.STRING },
                extractedOptions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      letter: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                  },
                },
                extractedHint: { type: Type.STRING },
                extractedCorrectOption: { type: Type.STRING },
                extractedExplanation: { type: Type.STRING },
                extractedOptionExplanations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      letter: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          });

          const parsedExtract = JSON.parse(extractResponse.text || "{}");
          return res.json(parsedExtract);
        }

        const targetMissing = new Set<string>(
          action === "all" && Array.isArray(missingFields)
            ? missingFields
            : action === "tags"
              ? ["tags"]
              : action === "summary"
                ? ["clinicalSummary"]
                : action === "hint"
                  ? ["hint"]
                  : action === "answer"
                    ? ["suggestedCorrectOption"]
                    : action === "explanation"
                      ? answerConfirmed
                        ? ["explanation", "optionExplanations"]
                        : ["suggestedCorrectOption", "explanation", "optionExplanations"]
                      : [
                          "tags",
                          "clinicalSummary",
                          "hint",
                          "suggestedCorrectOption",
                          "explanation",
                          "optionExplanations",
                        ]
        );

        const missingOptLetters =
          action === "all" && Array.isArray(missingOptionExplanationLetters)
            ? missingOptionExplanationLetters
            : effectiveOptions.filter((o) => o.text?.trim()).map((o) => o.letter);

        if (targetMissing.size === 0) {
          return res.json({});
        }

        const schemaProperties: Record<string, unknown> = {};
        const requirementLines: string[] = [];

        const langLabel =
          preferredLang === "en"
            ? "English"
            : TARGET_LANG_LABELS[preferredLang] || preferredLang;

        if (targetMissing.has("title")) {
          schemaProperties.suggestedTitle = { type: Type.STRING };
          requirementLines.push(
            `- suggestedTitle: extract a clean, spoiler-free question title or block/question identifier ONLY if present in rawOcrText (e.g. "USMLE Step 1 - Block 2 Q7"); otherwise return empty string "". Never include the diagnosis in the title.`
          );
        }

        if (targetMissing.has("stemEn")) {
          schemaProperties.suggestedStemEn = { type: Type.STRING };
          requirementLines.push(
            `- suggestedStemEn: extract and cleanly reconstruct ONLY the English clinical vignette (without options or noisy UI chrome) from rawOcrText.`
          );
        }

        if (targetMissing.has("labsText")) {
          schemaProperties.suggestedLabsText = { type: Type.STRING };
          requirementLines.push(
            `- suggestedLabsText: extract vital signs and laboratory values from rawOcrText formatted one per line (or "" if none are present).`
          );
        }

        if (targetMissing.has("options")) {
          schemaProperties.extractedOptions = {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                letter: { type: Type.STRING },
                text: { type: Type.STRING },
              },
              required: ["letter", "text"],
            },
          };
          requirementLines.push(
            `- extractedOptions: extract the answer choice text { letter, text } for A–E from rawOcrText for any choices not yet filled.`
          );
        }

        // Order reasoning + answer + explanations FIRST so the model commits to clinical logic
        // before generating summaries, hints, and tags.
        if (targetMissing.has("suggestedCorrectOption")) {
          schemaProperties.suggestedCorrectOption = {
            type: Type.STRING,
            description:
              "Single uppercase letter A, B, C, D, or E of the single best answer.",
          };
          schemaProperties.answerReasoning = {
            type: Type.STRING,
            description:
              "1-2 concise sentences explaining why the chosen option is correct.",
          };
          requirementLines.push(
            `- suggestedCorrectOption: single uppercase letter (A-E) of the most medically accurate answer among the provided or extracted options.`
          );
          requirementLines.push(
            `- answerReasoning: 1-2 concise sentences in ${langLabel} explaining why that option is correct based on the vignette.`
          );
        }

        if (targetMissing.has("explanation")) {
          schemaProperties.explanation = {
            type: Type.STRING,
            description:
              "Comprehensive, structured high-yield overall medical explanation (non-empty).",
          };
          requirementLines.push(
            `- explanation: REQUIRED non-empty structured, high-yield overall explanation in ${langLabel} (keep core medical terms in English) covering the underlying pathophysiology, key vignette clue, and educational objective.`
          );
        }

        if (
          targetMissing.has("optionExplanations") &&
          (missingOptLetters.length > 0 || targetMissing.has("options"))
        ) {
          const lettersToExplain =
            missingOptLetters.length > 0
              ? missingOptLetters
              : effectiveOptions.filter((o) => o.text?.trim()).map((o) => o.letter);
          const finalLetters =
            lettersToExplain.length > 0
              ? lettersToExplain
              : ["A", "B", "C", "D", "E"];
          schemaProperties.optionExplanations = {
            type: Type.ARRAY,
            description:
              "Non-empty array containing an explanation for every requested option letter.",
            items: {
              type: Type.OBJECT,
              properties: {
                letter: {
                  type: Type.STRING,
                  description: "Single uppercase letter A, B, C, D, or E.",
                },
                explanation: {
                  type: Type.STRING,
                  description:
                    "2-3 concise sentences explaining why this specific option is CORRECT or INCORRECT.",
                },
              },
              required: ["letter", "explanation"],
            },
          };
          requirementLines.push(
            `- optionExplanations: REQUIRED non-empty array with one object { letter, explanation } for EVERY ONE of these option letters [${finalLetters.join(", ")}]. For each letter, write 2-3 concise sentences in ${langLabel} (keeping medical terms in English) explaining clearly why it is CORRECT or INCORRECT for this vignette.`
          );
        }

        if (targetMissing.has("clinicalSummary")) {
          schemaProperties.clinicalSummary = { type: Type.STRING };
          requirementLines.push(
            `- clinicalSummary: 1-line high-yield clinical summary / spoiler title in English (e.g. "NSAID + ACEi nephrotoxicity (Triple Whammy)").`
          );
        }

        if (targetMissing.has("hint")) {
          schemaProperties.hint = { type: Type.STRING };
          requirementLines.push(
            `- hint: 1-2 sentence NON-SPOILER clinical hint in ${langLabel} pointing to key clues in the vignette without naming the final diagnosis or correct option letter.`
          );
        }

        if (targetMissing.has("tags")) {
          schemaProperties.suggestedTags = {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          };
          schemaProperties.newTagSuggestions = {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          };
          requirementLines.push(
            `- suggestedTags: pick 2-4 exact tag names from the existing taxonomy (${availableTags.join(", ") || "Anatomy, Behavioral science, Biochemistry, Biostatistics, Embryology, Genetics, Histology, Immunology, Microbiology, Pathology, Pathophysiology, Pharmacology, Physiology, Biochemistry (General Principles), Genetics (General Principles), Microbiology (General Principles), Pathology (General Principles), Pharmacology (General Principles), Biostatistics & Epidemiology, Poisoning & Environmental Exposure, Psychiatric/Behavioral & Substance Use Disorder, Social Sciences (Ethics/Legal/Professional), Miscellaneous (Multisystem), Allergy & Immunology, Cardiovascular System, Dermatology, Ear, Nose & Throat (ENT), Endocrine, Diabetes & Metabolism, Female Reproductive System & Breast, Gastrointestinal & Nutrition, Hematology & Oncology, Infectious Diseases, Male Reproductive System, Nervous System, Ophthalmology, Pregnancy, Childbirth & Puerperium, Pulmonary & Critical Care, Renal, Urinary Systems & Electrolytes, Rheumatology/Orthopedics & Sports"}) that best match the vignette and choices.`
          );
          requirementLines.push(
            `- newTagSuggestions: up to 2 concise new USMLE topic tags only if needed and not already in the taxonomy.`
          );
        }

        const requiredKeys = Object.keys(schemaProperties);
        if (requiredKeys.length === 0) {
          return res.json({});
        }

        const contextSnapshot: FormSnapshot = {
          step: formSnapshot?.step || "Step 1",
          title: formSnapshot?.title || null,
          titleAutoGenerated: formSnapshot?.titleAutoGenerated,
          clinicalSummary: formSnapshot?.clinicalSummary || null,
          stemEn: effectiveStem || undefined,
          rawOcrText: !effectiveStem ? effectiveRawOcr || null : null,
          labsText: (formSnapshot?.labsText ?? legacyLabsText ?? "").trim() || null,
          hint: formSnapshot?.hint || null,
          explanation: formSnapshot?.explanation || null,
          notes: formSnapshot?.notes || null,
          sourceUrl: formSnapshot?.sourceUrl || null,
          selectedTags: formSnapshot?.selectedTags ?? [],
          answerConfirmedByUser: answerConfirmed,
          confirmedCorrectOption: confirmedAnswer,
          options: effectiveOptions,
        };

        const prompt = `You are completing ALL missing/requested fields of a USMLE question registration form in a single JSON response.
Base your medical analysis primarily on "stemEn" (Clinical Vignette) and "options" (plus "labsText" if present), staying consistent with any fields already filled in the JSON snapshot below.
${confirmedAnswer ? `Confirmed Answer Key: Option ${confirmedAnswer}` : "Answer key is NOT confirmed yet — evaluate the vignette and choices independently to determine the correct option."}
Student preferred explanation/hint language: ${langLabel} (keep core medical terminology in English).

Current Form Snapshot (JSON):
${JSON.stringify(contextSnapshot, null, 2)}

You MUST populate EVERY requested field below (do not omit "explanation" or "optionExplanations" when requested):
${requirementLines.join("\n")}`;

        const needsDeepReasoning =
          targetMissing.has("suggestedCorrectOption") ||
          targetMissing.has("explanation") ||
          targetMissing.has("optionExplanations");

        const response = await generateRoutedContent({
          contents: prompt,
          systemInstruction:
            "You are a senior USMLE board exam author and medical educator. Return strictly valid JSON containing EVERY property listed in the schema's required fields.",
          preferThinkingLow: !needsDeepReasoning,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: schemaProperties,
            required: requiredKeys,
            propertyOrdering: requiredKeys,
          },
          routing: extractRoutingOptions(req),
        });

        const parsed = JSON.parse(response.text || "{}");
        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({ ...parsed, providerUsed: response.providerUsed });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 4c. Study Note Generator (Authenticated)
  app.post(
    "/api/gemini/study-note",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          title,
          stemEn,
          explanation,
          options,
          correctOption,
          preferredLang = "en",
        } = req.body as {
          title?: string;
          stemEn: string;
          explanation?: string;
          options?: { letter: string; text: string; explanation?: string }[];
          correctOption?: string;
          preferredLang?: string;
        };
        if (!stemEn?.trim()) {
          return res.status(400).json({ error: "Question stem is required." });
        }

        const langLabel =
          preferredLang === "en"
            ? "English"
            : TARGET_LANG_LABELS[preferredLang] || preferredLang;

        const response = await generateRoutedContent({
          contents: `Create a concise, high-yield USMLE study note in Markdown (${langLabel}, preserving essential English medical terms) for this question:
Title: ${title || "USMLE Question"}
Vignette: ${stemEn}
${correctOption ? `Correct Answer: ${correctOption}` : ""}
${explanation ? `Explanation: ${explanation}` : ""}
${options?.length ? `Options:\n${options.map((o) => `${o.letter}) ${o.text}`).join("\n")}` : ""}

Format with:
- Core Concept / Diagnosis
- Key Vignette Clues
- Pathophysiology / Mechanism
- High-Yield Pearl / Differential Trap`,
          preferThinkingLow: true,
          routing: extractRoutingOptions(req),
        });

        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({
          note: (response.text ?? "").trim(),
          providerUsed: response.providerUsed,
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 4d. Smart Camera Visual Recognition (Google Lens / iOS Live Text style)
  app.post(
    "/api/gemini/vision-scan",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          imageBase64,
          mimeType = "image/jpeg",
          preferredLang = "en",
        } = req.body as {
          imageBase64?: string;
          mimeType?: string;
          preferredLang?: string;
        };
        if (!imageBase64) {
          return res
            .status(400)
            .json({ error: "Camera image payload is required." });
        }

        const langLabel =
          preferredLang === "en"
            ? "English"
            : TARGET_LANG_LABELS[preferredLang] || preferredLang;

        const response = await generateRoutedContent({
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
                  data: imageBase64,
                },
              },
              {
                text: `Perform intelligent visual text & clinical recognition (like Google Lens / iOS Live Text) on this camera capture.
1. detectedText: Transcribe ALL visible text accurately, preserving medical values, units, and line breaks.
2. visualFindings: Describe any clinical image, ECG, radiograph, dermatologic lesion, lab table, or diagram visible (in ${langLabel}, keeping medical terms in English). Return empty string if purely text.
3. If the image contains a multiple-choice USMLE/medical question, also parse stemEn (vignette in English), labsText (labs/vitals if separate), and options (array of { letter, text }).`,
              },
            ],
          },
          systemInstruction:
            "You are a precision medical optical text and visual clinical scanner. Return valid JSON matching the schema.",
          preferThinkingLow: true,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedText: { type: Type.STRING },
              visualFindings: { type: Type.STRING },
              stemEn: { type: Type.STRING },
              labsText: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    letter: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                },
              },
            },
          },
          routing: extractRoutingOptions(req),
        });

        const parsed = JSON.parse(response.text || "{}");
        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({
          ...parsed,
          providerUsed: response.providerUsed,
          fallbackFrom: response.fallbackFrom,
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 4e. Multimodal Full Question Generator (Prompt + Images + Camera + Documents -> Complete Reviewable Draft)
  app.post(
    "/api/gemini/generate-question",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          prompt = "",
          step = "Step 1",
          preferredLang = "en",
          availableTags = [],
          attachments = [],
        } = req.body as {
          prompt?: string;
          step?: string;
          preferredLang?: string;
          availableTags?: string[];
          attachments?: Array<{
            name: string;
            mimeType: string;
            dataBase64?: string;
            textContent?: string;
          }>;
        };

        if (!prompt.trim() && attachments.length === 0) {
          return res.status(400).json({
            error:
              "Provide a prompt or attach at least one image, camera scan, or document.",
          });
        }

        const routing = extractRoutingOptions(req);
        const langLabel =
          preferredLang === "en"
            ? "English"
            : TARGET_LANG_LABELS[preferredLang] || preferredLang;

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        const docNames: string[] = [];
        for (const att of attachments.slice(0, 6)) {
          docNames.push(att.name);
          if (att.textContent?.trim()) {
            parts.push({
              text: `\n[Attached Document: ${att.name}]\n${att.textContent.slice(
                0,
                24000
              )}\n`,
            });
          } else if (att.dataBase64) {
            if (
              att.mimeType ===
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
              att.name.toLowerCase().endsWith(".docx")
            ) {
              const extracted = extractDocxTextFromBase64(att.dataBase64);
              if (extracted) {
                parts.push({
                  text: `\n[Attached DOCX Document: ${att.name}]\n${extracted}\n`,
                });
              }
            } else if (
              att.mimeType.startsWith("image/") ||
              att.mimeType === "application/pdf"
            ) {
              parts.push({
                inlineData: {
                  mimeType: att.mimeType,
                  data: att.dataBase64,
                },
              });
            }
          }
        }

        parts.push({
          text: `Target Exam Level: ${step}
Existing Tag Taxonomy: ${
            availableTags.join(", ") ||
            "Anatomy, Behavioral science, Biochemistry, Biostatistics, Embryology, Genetics, Histology, Immunology, Microbiology, Pathology, Pathophysiology, Pharmacology, Physiology, Biochemistry (General Principles), Genetics (General Principles), Microbiology (General Principles), Pathology (General Principles), Pharmacology (General Principles), Biostatistics & Epidemiology, Poisoning & Environmental Exposure, Psychiatric/Behavioral & Substance Use Disorder, Social Sciences (Ethics/Legal/Professional), Miscellaneous (Multisystem), Allergy & Immunology, Cardiovascular System, Dermatology, Ear, Nose & Throat (ENT), Endocrine, Diabetes & Metabolism, Female Reproductive System & Breast, Gastrointestinal & Nutrition, Hematology & Oncology, Infectious Diseases, Male Reproductive System, Nervous System, Ophthalmology, Pregnancy, Childbirth & Puerperium, Pulmonary & Critical Care, Renal, Urinary Systems & Electrolytes, Rheumatology/Orthopedics & Sports"
          }
Student Preferred Language for Hint, Explanations & Optional Translation: ${langLabel} (keep core medical terms in English).
User Prompt / Instructions: ${
            prompt.trim() ||
            "Extract or create a high-yield USMLE board-style question based faithfully on the attached images/documents."
          }

Generate a COMPLETE, ready-to-review USMLE multiple-choice question with EVERY field populated:
- step: "Step 1", "Step 2 CK", or "Step 3"
- clinicalSummary: 1-line spoiler summary in English (e.g., "Acute intermittent porphyria (ALA dehydratase / PBG deaminase defect)")
- stemEn: Authentic USMLE clinical vignette in English (patient age, presentation, exam, diagnostic lead-in question).
- stemTranslated: Accurate translation of stemEn into ${langLabel} (or empty string if preferredLang is English).
- labsText: Pertinent vital signs / lab values formatted cleanly line-by-line (or empty string if none needed).
- options: Exactly 5 choices (A, B, C, D, E), each with { letter, text (in English), explanation (2-3 clear sentences in ${langLabel} explaining why that specific choice is right or wrong, preserving English medical terms) }.
- correctOption: Single uppercase letter ("A".."E").
- hint: 1-2 sentence non-spoiler clinical hint in ${langLabel}.
- explanation: High-yield overall educational objective & synthesis in ${langLabel}.
- suggestedTags: 2-4 exact matching tags from Existing Tag Taxonomy.
- newTagSuggestions: up to 2 concise new topic tags if helpful.`,
        });

        const response = await generateRoutedContent({
          contents: { parts },
          systemInstruction:
            "You are a senior USMLE board exam author and medical educator. Create or extract an accurate, high-yield USMLE question with all 5 options and individual explanations. Return strictly valid JSON matching the schema.",
          preferThinkingLow: true,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              step: { type: Type.STRING },
              clinicalSummary: { type: Type.STRING },
              stemEn: { type: Type.STRING },
              stemTranslated: { type: Type.STRING },
              labsText: { type: Type.STRING },
              correctOption: { type: Type.STRING },
              hint: { type: Type.STRING },
              explanation: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    letter: { type: Type.STRING },
                    text: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                },
              },
              suggestedTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              newTagSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
          routing,
        });

        const parsed = JSON.parse(response.text || "{}") as Record<
          string,
          unknown
        >;
        const providerName =
          response.providerUsed === "openai"
            ? "OpenAI"
            : response.providerUsed === "claude"
              ? "Claude"
              : "Gemini";
        const refSuffix = docNames.length
          ? ` · Refs: ${docNames.slice(0, 3).join(", ")}`
          : "";
        const sourceAttribution = preferredLang.startsWith("pt")
          ? `Gerada com auxílio de IA (${providerName})${refSuffix}`
          : `Generated with AI assistance (${providerName})${refSuffix}`;

        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({
          ...parsed,
          sourceAttribution,
          providerUsed: response.providerUsed,
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 5. Bilingual Audio Transcription (uses v1beta for gemini-3.5-transcribe + multimodal fallback)
  app.post(
    "/api/gemini/transcribe",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const { audioBase64, mimeType } = req.body as {
          audioBase64: string;
          mimeType?: string;
        };
        if (!audioBase64 || !audioBase64.trim()) {
          return res
            .status(400)
            .json({ error: "Audio base64 payload is required." });
        }

        const safeMimeType = normalizeAudioMimeType(mimeType);
        const audioPart = {
          inlineData: {
            mimeType: safeMimeType,
            data: audioBase64.trim(),
          },
        };
        const transcribePrompt = {
          text: "Transcribe verbatim what the medical student spoke (may mix languages such as English, Portuguese, or Spanish with USMLE medical terminology). Return ONLY the clean transcription text without extra commentary.",
        };

        const routing = extractRoutingOptions(req);
        if (routing.provider === "openai" && isOpenAiConfigured()) {
          const transcript = await transcribeAudioWithOpenAiFallback({
            audioBase64: audioBase64.trim(),
            mimeType: safeMimeType,
          });
          res.setHeader("X-AI-Provider-Used", "openai");
          return res.json({ transcript, providerUsed: "openai" });
        }

        let transcriptText = "";
        let providerUsed: "gemini" | "openai" = "gemini";

        if (isGeminiConfigured()) {
          const aiBeta = getGeminiClient("v1beta");
          let response: { text?: string } | undefined;
          let transcribeErr: unknown = null;

          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              response = await aiBeta.models.generateContent({
                model: "gemini-3.5-transcribe",
                contents: {
                  parts: [audioPart, transcribePrompt],
                },
              });
              transcribeErr = null;
              break;
            } catch (err) {
              transcribeErr = err;
              if (!isRetryableGeminiError(err)) break;
              await sleep(500 * (attempt + 1));
            }
          }

          if (!response && transcribeErr) {
            try {
              const routed = await generateRoutedContent({
                contents: {
                  parts: [audioPart, transcribePrompt],
                },
                preferThinkingLow: true,
                routing: { ...routing, provider: "gemini", autoFallback: false },
              });
              transcriptText = routed.text.trim();
            } catch (fallbackErr) {
              if (routing.autoFallback && isOpenAiConfigured()) {
                transcriptText = await transcribeAudioWithOpenAiFallback({
                  audioBase64: audioBase64.trim(),
                  mimeType: safeMimeType,
                });
                providerUsed = "openai";
              } else {
                throw fallbackErr;
              }
            }
          } else {
            transcriptText = (response?.text ?? "").trim();
          }
        } else if (isOpenAiConfigured()) {
          transcriptText = await transcribeAudioWithOpenAiFallback({
            audioBase64: audioBase64.trim(),
            mimeType: safeMimeType,
          });
          providerUsed = "openai";
        } else {
          throw new Error(
            "No audio transcription provider configured. Add GEMINI_API_KEY or OPENAI_API_KEY in Settings > Secrets."
          );
        }

        res.setHeader("X-AI-Provider-Used", providerUsed);
        res.json({ transcript: transcriptText, providerUsed });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 6. High-Fidelity Bilingual TTS
  app.post("/api/gemini/tts", verifyGoogleBearerToken, async (req, res) => {
    try {
      const { text, lang = "en-US" } = req.body as {
        text: string;
        lang?: string;
      };
      if (!text?.trim()) {
        return res.status(400).json({ error: "Text is required." });
      }

      const ai = getGeminiClient();
      let response;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: "gemini-3.8-flash-lite-tts",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: text.slice(0, 1500),
                    speechMetadata: {
                      style:
                        lang.startsWith("en")
                          ? "Clear, articulate US medical board exam narrator"
                          : "Clear, supportive medical tutor",
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: lang.startsWith("en") ? "Charon" : "Kore",
                  },
                },
              },
            },
          });
          break;
        } catch (err) {
          if (attempt === 1 || !isRetryableGeminiError(err)) throw err;
          await sleep(600);
        }
      }

      const base64Audio =
        response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: "Could not generate audio." });
      }
      res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Shared SSRF-safe public URL validation & metadata/text fetch helper
  const validateSafeExternalUrl = (rawUrl: string): URL | { error: string; status: number } => {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return { error: "Invalid URL format.", status: 400 };
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { error: "Only HTTP/HTTPS URLs are allowed.", status: 400 };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "::1"
    ) {
      return { error: "Host not permitted.", status: 403 };
    }
    return parsed;
  };

  const fetchSafePublicUrlSummary = async (
    targetUrl: string
  ): Promise<{ pageTitle: string; metaDescription: string; extractedText: string; url: string; authorName?: string } | null> => {
    const validated = validateSafeExternalUrl(targetUrl);
    if ("error" in validated) return null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      const isYoutube = /(?:youtube\.com|youtu\.be)$/i.test(validated.hostname.replace(/^www\./, ""));
      let authorName = "";
      let oembedTitle = "";
      if (isYoutube) {
        try {
          const oeRes = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(validated.toString())}&format=json`,
            { signal: controller.signal }
          );
          if (oeRes.ok) {
            const oe = (await oeRes.json()) as { title?: string; author_name?: string };
            oembedTitle = oe.title || "";
            authorName = oe.author_name || "";
          }
        } catch {
          // Ignore oembed fallback failure
        }
      }

      const resp = await fetch(validated.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent": "USLME-Colab-Q-bank/1.0",
          Accept: "text/html, text/plain, application/pdf",
        },
      });
      clearTimeout(timeout);
      if (!resp.ok) {
        return oembedTitle
          ? {
              pageTitle: oembedTitle,
              metaDescription: "",
              extractedText: "",
              url: validated.toString(),
              authorName,
            }
          : null;
      }
      const ctype = (resp.headers.get("content-type") || "").toLowerCase();
      if (!ctype.includes("text/") && !ctype.includes("html") && !ctype.includes("json")) {
        return {
          pageTitle: oembedTitle || validated.pathname.split("/").pop() || validated.hostname,
          metaDescription: "",
          extractedText: "",
          url: validated.toString(),
          authorName,
        };
      }
      const html = await resp.text();
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const metaDescMatch =
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
      const rawText = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 6000);
      return {
        pageTitle: oembedTitle || (titleMatch ? titleMatch[1].trim() : validated.hostname),
        metaDescription: metaDescMatch ? metaDescMatch[1].trim() : "",
        extractedText: rawText,
        url: validated.toString(),
        authorName,
      };
    } catch {
      return null;
    }
  };

  // 4f. Smart Attachment Analyzer (Title, Source, Description & Clinical Comments/Synopsis)
  app.post(
    "/api/gemini/analyze-attachment",
    verifyGoogleBearerToken,
    async (req, res) => {
      try {
        const {
          kind = "image",
          imageBase64,
          mimeType = "image/webp",
          mediaUrl = "",
          existingTitle = "",
          existingSource = "",
          existingDescription = "",
          noteContext = "",
          preferredLang = "en",
        } = req.body as {
          kind?: "image" | "video" | "document";
          imageBase64?: string;
          mimeType?: string;
          mediaUrl?: string;
          existingTitle?: string;
          existingSource?: string;
          existingDescription?: string;
          noteContext?: string;
          preferredLang?: string;
        };

        if (!imageBase64 && !mediaUrl.trim()) {
          return res.status(400).json({
            error: "Provide an image payload or external URL to analyze.",
          });
        }

        const routing = extractRoutingOptions(req);
        const langLabel =
          preferredLang === "en"
            ? "English"
            : TARGET_LANG_LABELS[preferredLang] || preferredLang;

        let urlMetadataContext = "";
        if (mediaUrl.trim()) {
          const fetched = await fetchSafePublicUrlSummary(mediaUrl.trim());
          if (fetched) {
            urlMetadataContext = `Fetched URL Metadata:
- URL: ${fetched.url}
- Page/Video Title: ${fetched.pageTitle}
- Author/Channel: ${fetched.authorName || "(unknown)"}
- Meta Description: ${fetched.metaDescription || "(none)"}
- Text Excerpt: ${fetched.extractedText.slice(0, 3500)}`;
          } else {
            urlMetadataContext = `External URL: ${mediaUrl.trim()} (direct fetch blocked or non-HTML resource — infer clean metadata from URL path/title/note context without fabricating unproven claims).`;
          }
        }

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        if (imageBase64) {
          parts.push({
            inlineData: {
              mimeType: mimeType || "image/webp",
              data: imageBase64,
            },
          });
        }

        parts.push({
          text: `Analyze this USMLE study attachment (kind: ${kind}) and generate concise, structured study metadata in ${langLabel} (keeping essential medical terminology in English).
${urlMetadataContext}
${existingTitle ? `Existing Title: ${existingTitle}` : ""}
${existingSource ? `Existing Source: ${existingSource}` : ""}
${existingDescription ? `Existing Description: ${existingDescription}` : ""}
${noteContext ? `Parent Note Context: ${noteContext.slice(0, 1200)}` : ""}

Return strictly valid JSON with:
1. suggestedTitle: Crisp, descriptive clinical title (4-10 words).
2. suggestedSource: Clean source/attribution (journal, textbook, radiopaedia, channel/publisher, or URL domain if identifiable; empty string if genuinely unknown).
3. suggestedDescription: 1-2 sentence factual summary of what this image, video, or document shows/covers.
4. suggestedCommentsSynopsis: 2-4 concise high-yield study bullets / clinical takeaway synopsis linking findings to USMLE exam pearls.`,
        });

        const response = await generateRoutedContent({
          contents: { parts },
          systemInstruction:
            "You are a senior USMLE medical educator organizing study note attachments. Never hallucinate patient values or unseen citations; stay grounded in the attached visual/URL context.",
          preferThinkingLow: true,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              suggestedSource: { type: Type.STRING },
              suggestedDescription: { type: Type.STRING },
              suggestedCommentsSynopsis: { type: Type.STRING },
            },
            required: [
              "suggestedTitle",
              "suggestedSource",
              "suggestedDescription",
              "suggestedCommentsSynopsis",
            ],
          },
          routing,
        });

        const parsed = JSON.parse(response.text || "{}");
        res.setHeader("X-AI-Provider-Used", response.providerUsed);
        res.json({
          ...parsed,
          providerUsed: response.providerUsed,
          fallbackFrom: response.fallbackFrom,
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 7. Safe Open Link Fetcher for URL Question Import
  app.post("/api/fetch-url", async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        return res.status(400).json({ error: "Invalid URL." });
      }
      const validated = validateSafeExternalUrl(url);
      if ("error" in validated) {
        return res.status(validated.status).json({ error: validated.error });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const resp = await fetch(validated.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent": "USLME-Colab-Q-bank/1.0",
          Accept: "text/html, text/plain",
        },
      });
      clearTimeout(timeout);

      if (!resp.ok) {
        return res.status(resp.status).json({
          error: `Site returned status ${resp.status}. Login-walled QBanks require offline Screenshot OCR (Ctrl+V).`,
        });
      }

      const html = await resp.text();
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const rawText = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 6000);

      res.json({
        pageTitle: titleMatch ? titleMatch[1].trim() : validated.hostname,
        extractedText: rawText,
        url: validated.toString(),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to fetch URL.";
      res.status(500).json({ error: msg });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: null,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found. Run npm run build.");
      }
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`USLME-Colab-Q-bank running on http://localhost:${PORT}`);
  });
}

startServer();
