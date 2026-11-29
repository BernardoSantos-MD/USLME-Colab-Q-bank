// Non-blocking Bilingual Speech (Anonymous Server MP3 Stream + Fixed Web Speech Fallback)
// Properly preserves and updates playbackRate (0.5x - 2.0x) across Safari, iOS, Chrome, and iFrames.

let currentAudio: HTMLAudioElement | null = null;
let activeSessionId = 0;
let activeRate = 1.0;
let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;

function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1.0;
  return Math.min(2.0, Math.max(0.5, rate));
}

function applyRateToAudio(audio: HTMLAudioElement, rate: number) {
  const safeRate = clampRate(rate);
  try {
    audio.defaultPlaybackRate = safeRate;
    audio.playbackRate = safeRate;
    const pitchAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ("preservesPitch" in pitchAudio) pitchAudio.preservesPitch = true;
    if ("mozPreservesPitch" in pitchAudio) pitchAudio.mozPreservesPitch = true;
    if ("webkitPreservesPitch" in pitchAudio)
      pitchAudio.webkitPreservesPitch = true;
  } catch {
    // Ignore browser rate clamp errors
  }
}

export function setActiveSpeechRate(rate: number) {
  activeRate = clampRate(rate);
  if (currentAudio) {
    applyRateToAudio(currentAudio, activeRate);
  }
}

function clearTimers() {
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
  if (pendingSpeakTimer) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
}

export function stopAllSpeech() {
  activeSessionId += 1;
  clearTimers();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.onloadedmetadata = null;
      currentAudio.oncanplay = null;
      currentAudio.onplay = null;
      currentAudio.onplaying = null;
      currentAudio.pause();
      currentAudio.removeAttribute("src");
      currentAudio.load();
    } catch {
      // Ignore audio teardown errors
    }
    currentAudio = null;
  }
}

function splitSpeechChunks(text: string, maxLen = 170): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    const seg = s.trim();
    if (!seg) continue;
    if ((current + " " + seg).trim().length <= maxLen) {
      current = (current + " " + seg).trim();
    } else {
      if (current) chunks.push(current);
      if (seg.length <= maxLen) {
        current = seg;
      } else {
        const words = seg.split(" ");
        let part = "";
        for (const w of words) {
          if ((part + " " + w).trim().length <= maxLen) {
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
  return chunks;
}

export function speakOffline(
  text: string,
  lang = "en-US",
  rate = 1.0,
  onEnd?: () => void
): boolean {
  stopAllSpeech();
  const sessionId = activeSessionId;
  activeRate = clampRate(rate);

  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    !text.trim()
  ) {
    onEnd?.();
    return false;
  }

  const chunks = splitSpeechChunks(text.slice(0, 1800), 170);
  if (chunks.length === 0) {
    onEnd?.();
    return false;
  }

  const finish = () => {
    if (sessionId !== activeSessionId) return;
    clearTimers();
    onEnd?.();
  };

  // Delay 60ms after cancel() to avoid Chromium silent-drop bug
  pendingSpeakTimer = setTimeout(() => {
    if (sessionId !== activeSessionId) return;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())
      );

    let idx = 0;
    const speakNext = () => {
      if (sessionId !== activeSessionId) return;
      if (idx >= chunks.length) {
        finish();
        return;
      }
      const chunk = chunks[idx++];
      const chunkRate = activeRate;
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang;
      utterance.rate = chunkRate;
      if (preferred) utterance.voice = preferred;

      clearTimers();
      const maxChunkMs = Math.max(
        7000,
        Math.round((chunk.length * 140) / Math.max(0.5, chunkRate))
      );
      watchdogTimer = setTimeout(() => {
        if (sessionId === activeSessionId) {
          speakNext();
        }
      }, maxChunkMs);

      utterance.onend = () => {
        if (sessionId === activeSessionId) speakNext();
      };
      utterance.onerror = () => {
        if (sessionId === activeSessionId) finish();
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    };

    speakNext();
  }, 60);

  return true;
}

export async function speakWithGemini(
  text: string,
  lang = "en-US",
  playbackRate = 1.0,
  onEnd?: () => void
): Promise<boolean> {
  stopAllSpeech();
  const sessionId = activeSessionId;
  activeRate = clampRate(playbackRate);
  const cleanText = text.replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!cleanText) {
    onEnd?.();
    return false;
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return speakOffline(cleanText, lang, activeRate, onEnd);
  }

  try {
    const url = `/api/tts?lang=${encodeURIComponent(lang)}&text=${encodeURIComponent(
      cleanText
    )}`;
    const audio = new Audio(url);
    audio.preload = "auto";
    applyRateToAudio(audio, activeRate);
    currentAudio = audio;

    // Re-apply activeRate whenever the browser initializes metadata/buffers/playback,
    // preventing Safari and Chrome from resetting playbackRate back to 1.0.
    const syncRate = () => {
      if (sessionId === activeSessionId && currentAudio === audio) {
        applyRateToAudio(audio, activeRate);
      }
    };
    audio.onloadedmetadata = syncRate;
    audio.oncanplay = syncRate;
    audio.onplay = syncRate;
    audio.onplaying = syncRate;

    watchdogTimer = setTimeout(() => {
      if (sessionId === activeSessionId) {
        stopAllSpeech();
        onEnd?.();
      }
    }, Math.max(18000, Math.round((cleanText.length * 150) / Math.max(0.5, activeRate))));

    audio.onended = () => {
      if (sessionId !== activeSessionId) return;
      clearTimers();
      currentAudio = null;
      onEnd?.();
    };
    audio.onerror = () => {
      if (sessionId !== activeSessionId) return;
      clearTimers();
      currentAudio = null;
      speakOffline(cleanText, lang, activeRate, onEnd);
    };

    await audio.play();
    syncRate();
    return true;
  } catch {
    if (sessionId !== activeSessionId) return false;
    return speakOffline(cleanText, lang, activeRate, onEnd);
  }
}

export function formatAutoQuestionTitle(step: string, date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `USMLE ${step} (${yyyy}-${mm}-${dd}, ${hh}:${min})`;
}
