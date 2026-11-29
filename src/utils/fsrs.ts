import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
  type Grade,
  type RecordLog,
} from "ts-fsrs";
import type { Flashcard } from "../types/qbank";

const scheduler = fsrs({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: true,
});

export function createInitialFsrsState(): string {
  const card = createEmptyCard(new Date());
  return JSON.stringify(card);
}

function hydrateCard(fsrsStateJson: string): Card {
  try {
    const raw = JSON.parse(fsrsStateJson) as Record<string, unknown>;
    return {
      ...createEmptyCard(new Date()),
      ...raw,
      due: raw.due ? new Date(raw.due as string) : new Date(),
      last_review: raw.last_review
        ? new Date(raw.last_review as string)
        : undefined,
    } as Card;
  } catch {
    return createEmptyCard(new Date());
  }
}

export function getFsrsPreview(fsrsStateJson: string): Record<Grade, string> {
  const now = new Date();
  const card = hydrateCard(fsrsStateJson);
  const record: RecordLog = scheduler.repeat(card, now);

  const formatDiff = (due: Date) => {
    const diffMs = Math.max(0, due.getTime() - now.getTime());
    const mins = Math.round(diffMs / 60000);
    if (mins < 60) return `${Math.max(1, mins)} min`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours} h`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days} d`;
    const months = Math.round(days / 30);
    return `${months} m`;
  };

  return {
    [Rating.Again]: formatDiff(record[Rating.Again].card.due),
    [Rating.Hard]: formatDiff(record[Rating.Hard].card.due),
    [Rating.Good]: formatDiff(record[Rating.Good].card.due),
    [Rating.Easy]: formatDiff(record[Rating.Easy].card.due),
  };
}

export function reviewFsrsCard(
  fsrsStateJson: string,
  rating: Grade
): {
  nextStateJson: string;
  dueDateIso: string;
  reps: number;
  lapses: number;
} {
  const now = new Date();
  const card = hydrateCard(fsrsStateJson);
  const result = scheduler.repeat(card, now)[rating];
  return {
    nextStateJson: JSON.stringify(result.card),
    dueDateIso: result.card.due.toISOString(),
    reps: result.card.reps,
    lapses: result.card.lapses,
  };
}

export function exportFlashcardsToAnkiCsv(cards: Flashcard[]): string {
  const escapeCsv = (val: string) =>
    `"${(val || "").replace(/"/g, '""').replace(/\r?\n/g, "<br>")}"`;
  const rows = cards.map((c) => {
    const tags = [
      "StepVault_USMLE",
      c.cardType,
      c.questionTitle ? c.questionTitle.replace(/\s+/g, "_") : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `${escapeCsv(c.front)},${escapeCsv(c.back)},${escapeCsv(tags)}`;
  });
  return ["Front,Back,Tags", ...rows].join("\n");
}

export { Rating };
export type { Grade };
