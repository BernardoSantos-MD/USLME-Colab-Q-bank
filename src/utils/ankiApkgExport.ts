import JSZip from "jszip";
import initSqlJs from "sql.js";
import type { Flashcard, FlashcardDeck } from "../types/qbank";

export interface AnkiApkgExportOptions {
  deckFilterName?: string;
  includeImages: boolean;
  includeCitations: boolean;
  imagePlacement: "front" | "back";
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textToAnkiHtml(raw: string): string {
  return escapeHtml(raw || "").replace(/\r?\n/g, "<br>");
}

function stripHtmlForSortField(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function computeAnkiFieldChecksum(sfld: string): Promise<number> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const encoded = new TextEncoder().encode(sfld);
      const digest = await crypto.subtle.digest("SHA-1", encoded);
      const bytes = new Uint8Array(digest);
      const hex = Array.from(bytes.slice(0, 4))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return parseInt(hex, 16) >>> 0;
    }
  } catch {
    // Fallback to deterministic 32-bit hash below
  }
  let h = 2166136261;
  for (let i = 0; i < sfld.length; i++) {
    h ^= sfld.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateAnkiGuid(seed: number): string {
  const alphabet =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_`{|}~";
  let n = Math.abs(seed * 2654435761) + 123456789;
  let out = "";
  for (let i = 0; i < 10; i++) {
    out += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) + ((seed + i) * 31);
  }
  return out;
}

function decodeDataUrlToBytes(dataUrl: string): {
  bytes: Uint8Array;
  ext: string;
} | null {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const subtype = match[1].toLowerCase();
  const ext =
    subtype === "jpeg"
      ? "jpg"
      : subtype === "svg+xml"
      ? "svg"
      : subtype.replace(/[^a-z0-9]/g, "") || "webp";
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return { bytes, ext };
}

async function resolveCardImageAsset(card: Flashcard): Promise<
  | { kind: "embedded"; bytes: Uint8Array; filename: string }
  | { kind: "external"; url: string }
  | null
> {
  if (card.imageWebp && card.imageWebp.startsWith("data:image/")) {
    const decoded = decodeDataUrlToBytes(card.imageWebp);
    if (decoded) {
      return {
        kind: "embedded",
        bytes: decoded.bytes,
        filename: `sv_card_${card.id}.${decoded.ext}`,
      };
    }
  }

  const rawUrl = (card.imageUrl || "").trim();
  if (!rawUrl) return null;
  if (rawUrl.startsWith("data:image/")) {
    const decoded = decodeDataUrlToBytes(rawUrl);
    if (decoded) {
      return {
        kind: "embedded",
        bytes: decoded.bytes,
        filename: `sv_card_${card.id}.${decoded.ext}`,
      };
    }
  }

  // Attempt CORS-safe fetch so external images also embed cleanly inside .apkg offline
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(rawUrl, { mode: "cors", signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (contentType.startsWith("image/")) {
        const buf = await res.arrayBuffer();
        const ext = contentType.includes("png")
          ? "png"
          : contentType.includes("webp")
          ? "webp"
          : "jpg";
        return {
          kind: "embedded",
          bytes: new Uint8Array(buf),
          filename: `sv_card_${card.id}.${ext}`,
        };
      }
    }
  } catch {
    // Host blocks CORS fetch — keep external <img src> reference as safe fallback
  }

  return { kind: "external", url: rawUrl };
}

function getClozeOrdinals(front: string): number[] {
  const matches = Array.from(front.matchAll(/\{\{c(\d+)::/g));
  const unique = new Set<number>();
  for (const m of matches) {
    const num = Number(m[1]);
    if (Number.isFinite(num) && num >= 1) {
      unique.add(num - 1);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export async function generateFlashcardsApkg(params: {
  cards: Flashcard[];
  decks: FlashcardDeck[];
  options: AnkiApkgExportOptions;
}): Promise<{ blob: Blob; embeddedImageCount: number; externalFallbackCount: number }> {
  const { cards, decks, options } = params;
  const SQL = await initSqlJs({
    locateFile: () => "/sql-wasm.wasm",
    useOldExtensionFunctions: false,
  });

  const db = new SQL.Database();
  const nowSec = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();

  const basicModelId = 1700000001001;
  const clozeModelId = 1700000001002;

  // Anki collection schema (collection.anki2)
  db.run(`
    CREATE TABLE col (
      id integer primary key,
      crt integer not null,
      mod integer not null,
      scm integer not null,
      ver integer not null,
      dty integer not null,
      usn integer not null,
      ls integer not null,
      conf text not null,
      models text not null,
      decks text not null,
      dconf text not null,
      tags text not null
    );
    CREATE TABLE notes (
      id integer primary key,
      guid text not null,
      mid integer not null,
      mod integer not null,
      usn integer not null,
      tags text not null,
      flds text not null,
      sfld integer not null,
      csum integer not null,
      flags integer not null,
      data text not null
    );
    CREATE TABLE cards (
      id integer primary key,
      nid integer not null,
      did integer not null,
      ord integer not null,
      mod integer not null,
      usn integer not null,
      type integer not null,
      queue integer not null,
      due integer not null,
      ivl integer not null,
      factor integer not null,
      reps integer not null,
      lapses integer not null,
      left integer not null,
      odue integer not null,
      odid integer not null,
      flags integer not null,
      data text not null
    );
    CREATE TABLE revlog (
      id integer primary key,
      cid integer not null,
      usn integer not null,
      ease integer not null,
      ivl integer not null,
      lastIvl integer not null,
      factor integer not null,
      time integer not null,
      type integer not null
    );
    CREATE TABLE graves (
      usn integer not null,
      oid integer not null,
      type integer not null
    );
  `);

  const cardCss = `.card {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
  font-size: 18px;
  line-height: 1.5;
  text-align: left;
  color: #0f172a;
  background-color: #ffffff;
  padding: 18px;
}
.nightMode .card {
  color: #f1f5f9;
  background-color: #0f172a;
}
.cloze {
  font-weight: 700;
  color: #0369a1;
}
.nightMode .cloze {
  color: #38bdf8;
}
.sv-figure {
  margin-top: 12px;
}
.sv-figure img {
  max-width: 100%;
  max-height: 360px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
}
.sv-citation {
  margin-top: 8px;
  font-size: 12px;
  color: #475569;
  font-style: italic;
}
.nightMode .sv-citation {
  color: #94a3b8;
}`;

  const models: Record<string, unknown> = {
    [String(basicModelId)]: {
      id: basicModelId,
      name: "USMLE Colab Basic",
      type: 0,
      mod: nowSec,
      usn: -1,
      sortf: 0,
      did: null,
      tmpls: [
        {
          name: "Card 1",
          ord: 0,
          qfmt: "{{Front}}",
          afmt: "{{FrontSide}}<hr id=answer>{{Back}}",
          bqfmt: "",
          bafmt: "",
          did: null,
          bfont: "",
          bsize: 0,
        },
      ],
      flds: [
        { name: "Front", ord: 0, sticky: false, rtl: false, font: "Arial", size: 18, media: [] },
        { name: "Back", ord: 1, sticky: false, rtl: false, font: "Arial", size: 18, media: [] },
      ],
      css: cardCss,
      latexPre:
        "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
      latexPost: "\\end{document}",
      latexsvg: false,
      req: [[0, "any", [0]]],
    },
    [String(clozeModelId)]: {
      id: clozeModelId,
      name: "USMLE Colab Cloze",
      type: 1,
      mod: nowSec,
      usn: -1,
      sortf: 0,
      did: null,
      tmpls: [
        {
          name: "Cloze",
          ord: 0,
          qfmt: "{{cloze:Text}}",
          afmt: "{{cloze:Text}}<br><hr id=answer>{{Back Extra}}",
          bqfmt: "",
          bafmt: "",
          did: null,
          bfont: "",
          bsize: 0,
        },
      ],
      flds: [
        { name: "Text", ord: 0, sticky: false, rtl: false, font: "Arial", size: 18, media: [] },
        { name: "Back Extra", ord: 1, sticky: false, rtl: false, font: "Arial", size: 18, media: [] },
      ],
      css: cardCss,
      latexPre:
        "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
      latexPost: "\\end{document}",
      latexsvg: false,
      req: [[0, "any", [0]]],
    },
  };

  const ankiDecks: Record<string, unknown> = {
    "1": {
      id: 1,
      name: "Default",
      mod: nowSec,
      usn: -1,
      lrnToday: [0, 0],
      revToday: [0, 0],
      newToday: [0, 0],
      timeToday: [0, 0],
      collapsed: false,
      browserCollapsed: false,
      desc: "",
      dyn: 0,
      conf: 1,
      extendNew: 10,
      extendRev: 50,
    },
  };

  const deckIdMap = new Map<number, number>();
  for (const d of decks) {
    const ankiDid = 1700100000 + d.id;
    deckIdMap.set(d.id, ankiDid);
    ankiDecks[String(ankiDid)] = {
      id: ankiDid,
      name: `USLME-Colab-Q-bank::${d.name}`,
      mod: nowSec,
      usn: -1,
      lrnToday: [0, 0],
      revToday: [0, 0],
      newToday: [0, 0],
      timeToday: [0, 0],
      collapsed: false,
      browserCollapsed: false,
      desc: d.description || "",
      dyn: 0,
      conf: 1,
      extendNew: 10,
      extendRev: 50,
    };
  }

  const fallbackDid = 1700100001;
  if (!ankiDecks[String(fallbackDid)]) {
    ankiDecks[String(fallbackDid)] = {
      id: fallbackDid,
      name: `USLME-Colab-Q-bank::${options.deckFilterName || "USMLE High-Yield"}`,
      mod: nowSec,
      usn: -1,
      lrnToday: [0, 0],
      revToday: [0, 0],
      newToday: [0, 0],
      timeToday: [0, 0],
      collapsed: false,
      browserCollapsed: false,
      desc: "",
      dyn: 0,
      conf: 1,
      extendNew: 10,
      extendRev: 50,
    };
  }

  const conf = {
    curDeck: 1,
    activeDecks: [1],
    newSpread: 0,
    collapseTime: 1200,
    timeLim: 0,
    estTimes: true,
    dueCounts: true,
    curModel: basicModelId,
    nextPos: 1,
    sortType: "noteFld",
    sortBackwards: false,
    addToCur: true,
  };

  const dconf = {
    "1": {
      id: 1,
      name: "Default",
      mod: 0,
      usn: 0,
      maxTaken: 60,
      autoplay: true,
      timer: 0,
      replayq: true,
      new: {
        bury: false,
        delays: [1, 10],
        initialFactor: 2500,
        ints: [1, 4, 7],
        order: 1,
        perDay: 20,
      },
      rev: {
        bury: false,
        ease4: 1.3,
        fuzz: 0.05,
        ivlFct: 1,
        maxIvl: 36500,
        minSpace: 1,
        perDay: 200,
      },
      lapse: {
        delays: [10],
        leechAction: 0,
        leechFails: 8,
        minInt: 1,
        mult: 0,
      },
    },
  };

  db.run(
    `INSERT INTO col (id, crt, mod, scm, ver, dty, usn, ls, conf, models, decks, dconf, tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      nowSec,
      nowMs,
      nowMs,
      11,
      0,
      0,
      0,
      JSON.stringify(conf),
      JSON.stringify(models),
      JSON.stringify(ankiDecks),
      JSON.stringify(dconf),
      "{}",
    ]
  );

  const zip = new JSZip();
  const mediaManifest: Record<string, string> = {};
  let mediaIndex = 0;
  let embeddedImageCount = 0;
  let externalFallbackCount = 0;
  let nextCardId = nowMs;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const noteId = nowMs + i;
    const clozeOrdinals =
      card.cardType === "cloze" ? getClozeOrdinals(card.front) : [];
    const isClozeNote = clozeOrdinals.length > 0;
    const mid = isClozeNote ? clozeModelId : basicModelId;
    const did = deckIdMap.get(card.deckId) ?? fallbackDid;

    let frontHtml = textToAnkiHtml(card.front);
    let backHtml = textToAnkiHtml(card.back);

    if (options.includeImages && (card.imageWebp || card.imageUrl)) {
      const asset = await resolveCardImageAsset(card);
      if (asset) {
        let imgTag = "";
        if (asset.kind === "embedded") {
          const zipKey = String(mediaIndex++);
          mediaManifest[zipKey] = asset.filename;
          zip.file(zipKey, asset.bytes);
          imgTag = `<div class="sv-figure"><img src="${escapeHtml(
            asset.filename
          )}" /></div>`;
          embeddedImageCount += 1;
        } else {
          imgTag = `<div class="sv-figure"><img src="${escapeHtml(
            asset.url
          )}" /></div>`;
          externalFallbackCount += 1;
        }

        if (options.imagePlacement === "front") {
          frontHtml = frontHtml ? `${frontHtml}${imgTag}` : imgTag;
        } else {
          backHtml = backHtml ? `${backHtml}${imgTag}` : imgTag;
        }
      }
    }

    if (options.includeCitations && card.imageCitation?.trim()) {
      const citHtml = `<div class="sv-citation">Source: ${escapeHtml(
        card.imageCitation.trim()
      )}</div>`;
      backHtml = backHtml ? `${backHtml}${citHtml}` : citHtml;
    }

    const tagsArr = [
      "USLME_Colab",
      card.cardType,
      card.deckName ? card.deckName.replace(/\s+/g, "_") : "",
      card.questionTitle ? card.questionTitle.replace(/[^a-zA-Z0-9_-]+/g, "_") : "",
    ].filter(Boolean);
    const tagsField = tagsArr.length > 0 ? ` ${tagsArr.join(" ")} ` : "";

    const sfld = stripHtmlForSortField(frontHtml) || `Card ${card.id}`;
    const csum = await computeAnkiFieldChecksum(sfld);
    const flds = `${frontHtml}\x1f${backHtml}`;

    db.run(
      `INSERT INTO notes (id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        noteId,
        generateAnkiGuid(noteId + i * 17),
        mid,
        nowSec,
        -1,
        tagsField,
        flds,
        sfld,
        csum,
        0,
        "",
      ]
    );

    const ordinals = isClozeNote ? clozeOrdinals : [0];
    for (const ord of ordinals) {
      nextCardId += 1;
      db.run(
        `INSERT INTO cards (id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          nextCardId,
          noteId,
          did,
          ord,
          nowSec,
          -1,
          0,
          0,
          i + 1,
          0,
          2500,
          card.reps || 0,
          card.lapses || 0,
          0,
          0,
          0,
          0,
          "",
        ]
      );
    }
  }

  const sqliteBytes = db.export();
  db.close();

  zip.file("collection.anki2", sqliteBytes);
  zip.file("media", JSON.stringify(mediaManifest));

  const blob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return { blob, embeddedImageCount, externalFallbackCount };
}
