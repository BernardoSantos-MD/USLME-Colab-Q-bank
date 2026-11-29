import type express from "express";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export type AIProviderId = "gemini" | "openai" | "claude";
export type AIProviderPreference = "auto" | AIProviderId;

export interface AIProviderStatus {
  id: AIProviderId;
  label: string;
  configured: boolean;
  defaultModel: string;
  capabilities: {
    text: boolean;
    vision: boolean;
    json: boolean;
    audio: boolean;
  };
}

export interface AIRoutingOptions {
  provider: AIProviderPreference;
  autoFallback: boolean;
  fallbackOrder: AIProviderId[];
}

export interface RoutedGenerationParams {
  contents: unknown;
  systemInstruction?: string;
  responseMimeType?: string;
  responseSchema?: unknown;
  preferThinkingLow?: boolean;
  routing?: AIRoutingOptions;
}

export interface RoutedGenerationResult {
  text: string;
  providerUsed: AIProviderId;
  modelUsed: string;
  fallbackFrom?: AIProviderId;
}

const DEFAULT_FALLBACK_ORDER: AIProviderId[] = ["gemini", "openai", "claude"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isKeyConfigured(val: string | undefined, placeholders: string[] = []): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !placeholders.includes(trimmed);
}

export function isGeminiConfigured(): boolean {
  return isKeyConfigured(process.env.GEMINI_API_KEY, [
    "MY_GEMINI_API_KEY",
    "YOUR_GEMINI_API_KEY",
  ]);
}

export function isOpenAiConfigured(): boolean {
  return isKeyConfigured(process.env.OPENAI_API_KEY, [
    "MY_OPENAI_API_KEY",
    "YOUR_OPENAI_API_KEY",
  ]);
}

export function isClaudeConfigured(): boolean {
  return isKeyConfigured(process.env.ANTHROPIC_API_KEY, [
    "MY_ANTHROPIC_API_KEY",
    "YOUR_ANTHROPIC_API_KEY",
  ]);
}

export function getAiProvidersStatus(): {
  providers: AIProviderStatus[];
  activeDefault: AIProviderId | null;
  hasAnyConfigured: boolean;
} {
  const providers: AIProviderStatus[] = [
    {
      id: "gemini",
      label: "Google Gemini",
      configured: isGeminiConfigured(),
      defaultModel: "gemini-4-hydrogen",
      capabilities: { text: true, vision: true, json: true, audio: true },
    },
    {
      id: "openai",
      label: "OpenAI",
      configured: isOpenAiConfigured(),
      defaultModel: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      capabilities: { text: true, vision: true, json: true, audio: true },
    },
    {
      id: "claude",
      label: "Anthropic Claude",
      configured: isClaudeConfigured(),
      defaultModel: process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514",
      capabilities: { text: true, vision: true, json: true, audio: false },
    },
  ];

  const firstConfigured = providers.find((p) => p.configured)?.id ?? null;
  return {
    providers,
    activeDefault: firstConfigured,
    hasAnyConfigured: firstConfigured !== null,
  };
}

function parseProviderId(raw: unknown): AIProviderId | null {
  if (raw === "gemini" || raw === "openai" || raw === "claude") return raw;
  return null;
}

export function extractRoutingOptions(req: express.Request): AIRoutingOptions {
  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
    string,
    unknown
  >;
  const rawProvider = String(
    body.aiProvider ?? req.headers["x-ai-provider"] ?? "auto"
  )
    .trim()
    .toLowerCase();

  const provider: AIProviderPreference =
    rawProvider === "gemini" ||
    rawProvider === "openai" ||
    rawProvider === "claude"
      ? rawProvider
      : "auto";

  const rawFallback = body.aiAutoFallback ?? req.headers["x-ai-fallback"];
  const autoFallback =
    rawFallback === false ||
    String(rawFallback ?? "true").trim().toLowerCase() === "false"
      ? false
      : true;

  const rawOrder = body.aiFallbackOrder ?? req.headers["x-ai-fallback-order"];
  const parsedOrder: AIProviderId[] = Array.isArray(rawOrder)
    ? rawOrder
        .map((x) => parseProviderId(String(x).trim().toLowerCase()))
        .filter((x): x is AIProviderId => x !== null)
    : typeof rawOrder === "string"
      ? rawOrder
          .split(",")
          .map((x) => parseProviderId(x.trim().toLowerCase()))
          .filter((x): x is AIProviderId => x !== null)
      : [];

  const fallbackOrder: AIProviderId[] =
    parsedOrder.length > 0
      ? [
          ...Array.from(new Set(parsedOrder)),
          ...DEFAULT_FALLBACK_ORDER.filter((p) => !parsedOrder.includes(p)),
        ]
      : [...DEFAULT_FALLBACK_ORDER];

  return { provider, autoFallback, fallbackOrder };
}

interface NormalizedPart {
  type: "text" | "image" | "audio" | "other_binary";
  text?: string;
  mimeType?: string;
  data?: string;
}

interface NormalizedMessage {
  role: "user" | "assistant";
  parts: NormalizedPart[];
}

function normalizeGeminiPart(part: unknown): NormalizedPart | null {
  if (typeof part === "string") {
    return { type: "text", text: part };
  }
  if (!part || typeof part !== "object") return null;
  const obj = part as Record<string, unknown>;
  if (typeof obj.text === "string") {
    return { type: "text", text: obj.text };
  }
  if (obj.inlineData && typeof obj.inlineData === "object") {
    const inline = obj.inlineData as { mimeType?: string; data?: string };
    const mime = (inline.mimeType || "application/octet-stream").toLowerCase();
    const data = inline.data || "";
    if (!data) return null;
    if (mime.startsWith("image/")) {
      return { type: "image", mimeType: mime, data };
    }
    if (mime.startsWith("audio/")) {
      return { type: "audio", mimeType: mime, data };
    }
    return { type: "other_binary", mimeType: mime, data };
  }
  return null;
}

function normalizeContentsToMessages(contents: unknown): NormalizedMessage[] {
  if (typeof contents === "string") {
    return [{ role: "user", parts: [{ type: "text", text: contents }] }];
  }

  if (Array.isArray(contents)) {
    const msgs: NormalizedMessage[] = [];
    for (const entry of contents) {
      if (typeof entry === "string") {
        msgs.push({ role: "user", parts: [{ type: "text", text: entry }] });
      } else if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>;
        if (Array.isArray(obj.parts)) {
          const role: "user" | "assistant" =
            obj.role === "model" || obj.role === "assistant"
              ? "assistant"
              : "user";
          const parts = obj.parts
            .map(normalizeGeminiPart)
            .filter((p): p is NormalizedPart => p !== null);
          if (parts.length > 0) msgs.push({ role, parts });
        } else {
          const p = normalizeGeminiPart(entry);
          if (p) msgs.push({ role: "user", parts: [p] });
        }
      }
    }
    return msgs;
  }

  if (contents && typeof contents === "object") {
    const obj = contents as Record<string, unknown>;
    if (Array.isArray(obj.parts)) {
      const parts = obj.parts
        .map(normalizeGeminiPart)
        .filter((p): p is NormalizedPart => p !== null);
      if (parts.length > 0) {
        return [{ role: "user", parts }];
      }
    }
  }

  return [{ role: "user", parts: [{ type: "text", text: String(contents ?? "") }] }];
}

function cleanJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function buildSchemaHint(schema: unknown): string {
  if (!schema || typeof schema !== "object") return "";
  try {
    return `\n\nRespond strictly with valid JSON matching this schema (no markdown fences, no extra prose):\n${JSON.stringify(
      schema
    )}`;
  } catch {
    return "\n\nRespond strictly with valid JSON (no markdown fences, no extra prose).";
  }
}

function getGeminiSdkClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!isGeminiConfigured() || !apiKey) {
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

function isTransientRetryable(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes("503") ||
    raw.includes("429") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("RESOURCE_EXHAUSTED") ||
    raw.includes("high demand") ||
    raw.includes("ECONNRESET") ||
    raw.includes("fetch failed")
  );
}

async function runGeminiProvider(
  params: RoutedGenerationParams
): Promise<RoutedGenerationResult> {
  const ai = getGeminiSdkClient();
  const models = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"] as const;
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const config: Record<string, unknown> = {};
        if (params.systemInstruction) {
          config.systemInstruction = params.systemInstruction;
        }
        if (params.responseMimeType) {
          config.responseMimeType = params.responseMimeType;
        }
        if (params.responseSchema) {
          config.responseSchema = params.responseSchema;
        }
        if (params.preferThinkingLow && model === "gemini-4-hydrogen") {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const response = await ai.models.generateContent({
          model,
          contents: params.contents as Parameters<
            typeof ai.models.generateContent
          >[0]["contents"],
          config:
            Object.keys(config).length > 0
              ? (config as Parameters<
                  typeof ai.models.generateContent
                >[0]["config"])
              : undefined,
        });

        return {
          text: response.text ?? "",
          providerUsed: "gemini",
          modelUsed: model,
        };
      } catch (err) {
        lastError = err;
        if (!isTransientRetryable(err)) {
          throw err;
        }
        await sleep(450 * (attempt + 1));
      }
    }
  }

  throw lastError;
}

async function runOpenAiProvider(
  params: RoutedGenerationParams
): Promise<RoutedGenerationResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!isOpenAiConfigured() || !apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not configured on the server (Settings > Secrets)."
    );
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const wantsJson = params.responseMimeType === "application/json";
  const normalized = normalizeContentsToMessages(params.contents);

  const openAiMessages: Array<{
    role: "system" | "user" | "assistant";
    content:
      | string
      | Array<
          | { type: "text"; text: string }
          | { type: "image_url"; image_url: { url: string } }
        >;
  }> = [];

  const systemText = [
    params.systemInstruction || "",
    wantsJson ? buildSchemaHint(params.responseSchema) : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .trim();

  if (systemText) {
    openAiMessages.push({ role: "system", content: systemText });
  }

  for (const msg of normalized) {
    if (msg.role === "assistant") {
      const txt = msg.parts
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text)
        .join("\n");
      if (txt) openAiMessages.push({ role: "assistant", content: txt });
      continue;
    }

    const contentParts: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [];

    for (const p of msg.parts) {
      if (p.type === "text" && p.text) {
        contentParts.push({ type: "text", text: p.text });
      } else if (p.type === "image" && p.data && p.mimeType) {
        contentParts.push({
          type: "image_url",
          image_url: { url: `data:${p.mimeType};base64,${p.data}` },
        });
      } else if (p.type === "audio" && p.data) {
        contentParts.push({
          type: "text",
          text: "[Audio clip attached — refer to accompanying text/transcription context.]",
        });
      }
    }

    if (contentParts.length === 1 && contentParts[0].type === "text") {
      openAiMessages.push({ role: "user", content: contentParts[0].text });
    } else if (contentParts.length > 0) {
      openAiMessages.push({ role: "user", content: contentParts });
    }
  }

  const payload: Record<string, unknown> = {
    model,
    messages: openAiMessages,
    temperature: wantsJson ? 0.2 : 0.4,
  };
  if (wantsJson) {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content ?? "";
  return {
    text: wantsJson ? cleanJsonText(rawText) : rawText,
    providerUsed: "openai",
    modelUsed: model,
  };
}

function normalizeClaudeImageMime(
  mime: string
): "image/jpeg" | "image/png" | "image/gif" | "image/webp" {
  const lower = mime.toLowerCase();
  if (lower === "image/png") return "image/png";
  if (lower === "image/gif") return "image/gif";
  if (lower === "image/webp") return "image/webp";
  return "image/jpeg";
}

async function runClaudeProvider(
  params: RoutedGenerationParams
): Promise<RoutedGenerationResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!isClaudeConfigured() || !apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not configured on the server (Settings > Secrets)."
    );
  }

  const model =
    process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514";
  const wantsJson = params.responseMimeType === "application/json";
  const normalized = normalizeContentsToMessages(params.contents);

  const systemText = [
    params.systemInstruction || "",
    wantsJson ? buildSchemaHint(params.responseSchema) : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .trim();

  const claudeMessages: Array<{
    role: "user" | "assistant";
    content: Array<
      | { type: "text"; text: string }
      | {
          type: "image";
          source: {
            type: "base64";
            media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
            data: string;
          };
        }
    >;
  }> = [];

  for (const msg of normalized) {
    const blocks: Array<
      | { type: "text"; text: string }
      | {
          type: "image";
          source: {
            type: "base64";
            media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
            data: string;
          };
        }
    > = [];

    for (const p of msg.parts) {
      if (p.type === "text" && p.text) {
        blocks.push({ type: "text", text: p.text });
      } else if (p.type === "image" && p.data && p.mimeType) {
        blocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: normalizeClaudeImageMime(p.mimeType),
            data: p.data,
          },
        });
      }
    }

    if (blocks.length === 0) continue;
    // Anthropic requires alternating user/assistant messages; merge consecutive same-role entries
    const prev = claudeMessages[claudeMessages.length - 1];
    if (prev && prev.role === msg.role) {
      prev.content.push(...blocks);
    } else {
      claudeMessages.push({ role: msg.role, content: blocks });
    }
  }

  if (claudeMessages.length === 0 || claudeMessages[0].role !== "user") {
    claudeMessages.unshift({
      role: "user",
      content: [{ type: "text", text: "Please analyze the provided study context." }],
    });
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      ...(systemText ? { system: systemText } : {}),
      messages: claudeMessages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Anthropic API error (${res.status}): ${errText.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const rawText = (data.content || [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("\n");

  return {
    text: wantsJson ? cleanJsonText(rawText) : rawText,
    providerUsed: "claude",
    modelUsed: model,
  };
}

function isProviderConfigured(id: AIProviderId): boolean {
  if (id === "gemini") return isGeminiConfigured();
  if (id === "openai") return isOpenAiConfigured();
  return isClaudeConfigured();
}

export async function generateRoutedContent(
  params: RoutedGenerationParams
): Promise<RoutedGenerationResult> {
  const routing: AIRoutingOptions = params.routing ?? {
    provider: "auto",
    autoFallback: true,
    fallbackOrder: [...DEFAULT_FALLBACK_ORDER],
  };

  let chain: AIProviderId[];
  if (routing.provider === "auto") {
    chain = routing.fallbackOrder.filter(isProviderConfigured);
  } else {
    const primary = routing.provider;
    if (routing.autoFallback) {
      chain = [
        ...(isProviderConfigured(primary) ? [primary] : []),
        ...routing.fallbackOrder.filter(
          (p) => p !== primary && isProviderConfigured(p)
        ),
      ];
    } else {
      chain = isProviderConfigured(primary) ? [primary] : [];
    }
  }

  if (chain.length === 0) {
    if (routing.provider !== "auto" && !routing.autoFallback) {
      const envName =
        routing.provider === "gemini"
          ? "GEMINI_API_KEY"
          : routing.provider === "openai"
            ? "OPENAI_API_KEY"
            : "ANTHROPIC_API_KEY";
      throw new Error(
        `${envName} is not configured on the server. Add it in Settings > Secrets or enable Automatic Fallback.`
      );
    }
    throw new Error(
      "No AI provider API key is configured on the server. Add GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in Settings > Secrets."
    );
  }

  let firstFailedProvider: AIProviderId | undefined;
  const errors: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const providerId = chain[i];
    try {
      const result =
        providerId === "gemini"
          ? await runGeminiProvider(params)
          : providerId === "openai"
            ? await runOpenAiProvider(params)
            : await runClaudeProvider(params);
      if (firstFailedProvider && firstFailedProvider !== providerId) {
        return { ...result, fallbackFrom: firstFailedProvider };
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${providerId}: ${msg}`);
      if (!firstFailedProvider) firstFailedProvider = providerId;
      if (!routing.autoFallback || i === chain.length - 1) {
        throw err;
      }
    }
  }

  throw new Error(
    `All configured AI providers failed (${errors.join(" | ")}). Verify your API keys in Settings > Secrets.`
  );
}

export async function transcribeAudioWithOpenAiFallback(params: {
  audioBase64: string;
  mimeType: string;
  languageHint?: string;
}): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!isOpenAiConfigured() || !apiKey) {
    throw new Error("OPENAI_API_KEY is not configured for audio transcription fallback.");
  }

  const ext = params.mimeType.includes("mp4")
    ? "m4a"
    : params.mimeType.includes("wav")
      ? "wav"
      : params.mimeType.includes("mpeg") || params.mimeType.includes("mp3")
        ? "mp3"
        : params.mimeType.includes("ogg")
          ? "ogg"
          : "webm";

  const audioBuf = Buffer.from(params.audioBase64, "base64");
  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBuf], { type: params.mimeType || "audio/webm" }),
    `recording.${ext}`
  );
  form.append("model", "whisper-1");
  if (params.languageHint && params.languageHint.length >= 2) {
    form.append("language", params.languageHint.slice(0, 2).toLowerCase());
  }

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI Whisper error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}
