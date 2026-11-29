export type MarkdownFormatId =
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "code"
  | "h1"
  | "h2"
  | "bullet"
  | "numbered"
  | "checklist"
  | "quote"
  | "link"
  | "table"
  | "hr";

export type ActiveMarkdownFormats = Record<
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "code"
  | "h1"
  | "h2"
  | "bullet"
  | "numbered"
  | "checklist"
  | "quote",
  boolean
>;

interface InlineDelimiterRule {
  open: string;
  close: string;
}

const INLINE_DELIMITERS: Record<
  "bold" | "italic" | "underline" | "strike" | "code",
  InlineDelimiterRule
> = {
  bold: { open: "**", close: "**" },
  italic: { open: "*", close: "*" },
  underline: { open: "<u>", close: "</u>" },
  strike: { open: "~~", close: "~~" },
  code: { open: "`", close: "`" },
};

function expandToWordRange(
  text: string,
  start: number,
  end: number
): { start: number; end: number } {
  if (start !== end) return { start, end };
  let s = start;
  let e = end;
  const isWordChar = (ch: string) => /[^\s\n]/.test(ch);
  while (s > 0 && isWordChar(text[s - 1])) s--;
  while (e < text.length && isWordChar(text[e])) e++;
  return { start: s, end: e };
}

function getLineBounds(text: string, pos: number): { start: number; end: number; line: string } {
  const start = text.lastIndexOf("\n", Math.max(0, pos - 1)) + 1;
  const nextNl = text.indexOf("\n", pos);
  const end = nextNl === -1 ? text.length : nextNl;
  return { start, end, line: text.slice(start, end) };
}

function hasInlineFormat(
  text: string,
  selStart: number,
  selEnd: number,
  key: keyof typeof INLINE_DELIMITERS
): boolean {
  const { open, close } = INLINE_DELIMITERS[key];
  const { start, end } = expandToWordRange(text, selStart, selEnd);
  if (start === end) {
    // Empty cursor in whitespace: check if immediately wrapped by open/close
    const before = text.slice(Math.max(0, selStart - open.length), selStart);
    const after = text.slice(selEnd, selEnd + close.length);
    return before === open && after === close;
  }

  const slice = text.slice(start, end);
  // Case 1: Selection includes delimiters directly
  if (
    slice.startsWith(open) &&
    slice.endsWith(close) &&
    slice.length >= open.length + close.length
  ) {
    if (key === "italic" && slice.startsWith("**")) return false;
    return true;
  }

  // Case 2: Delimiters sit immediately outside selection/word
  const before = text.slice(Math.max(0, start - open.length), start);
  const after = text.slice(end, end + close.length);
  if (before === open && after === close) {
    if (key === "italic") {
      const twoBefore = text.slice(Math.max(0, start - 2), start);
      const twoAfter = text.slice(end, end + 2);
      if (twoBefore === "**" && twoAfter === "**") return false;
    }
    return true;
  }

  // Case 3: Selection/word is inside a wider span on the same line
  const { start: lineStart, end: lineEnd } = getLineBounds(text, selStart);
  const beforeOnLine = text.slice(lineStart, start);
  const afterOnLine = text.slice(end, lineEnd);

  if (key === "italic") {
    // Strip ** pairs when testing single * parity
    const bStripped = beforeOnLine.replace(/\*\*/g, "");
    const aStripped = afterOnLine.replace(/\*\*/g, "");
    const lastOpen = bStripped.lastIndexOf("*");
    const nextClose = aStripped.indexOf("*");
    return lastOpen !== -1 && nextClose !== -1;
  }

  const lastOpen = beforeOnLine.lastIndexOf(open);
  if (lastOpen === -1) return false;
  const betweenOpenAndStart = beforeOnLine.slice(lastOpen + open.length);
  if (betweenOpenAndStart.includes(close)) return false;
  const nextClose = afterOnLine.indexOf(close);
  return nextClose !== -1;
}

export function detectActiveFormatsAtSelection(
  text: string,
  selStart: number,
  selEnd: number
): ActiveMarkdownFormats {
  const { line } = getLineBounds(text, selStart);
  const trimmed = line.trimStart();

  return {
    bold: hasInlineFormat(text, selStart, selEnd, "bold"),
    italic: hasInlineFormat(text, selStart, selEnd, "italic"),
    underline: hasInlineFormat(text, selStart, selEnd, "underline"),
    strike: hasInlineFormat(text, selStart, selEnd, "strike"),
    code: hasInlineFormat(text, selStart, selEnd, "code"),
    h1: /^#\s+/.test(trimmed),
    h2: /^##\s+/.test(trimmed),
    checklist: /^-\s+\[[ xX]\]\s+/.test(trimmed),
    bullet: /^[-*]\s+/.test(trimmed) && !/^-\s+\[[ xX]\]\s+/.test(trimmed),
    numbered: /^\d+\.\s+/.test(trimmed),
    quote: /^>\s*/.test(trimmed),
  };
}

export function toggleMarkdownFormat(
  text: string,
  selStart: number,
  selEnd: number,
  format: MarkdownFormatId,
  placeholderText = "text"
): { nextText: string; nextSelStart: number; nextSelEnd: number } {
  // Handle inline delimiter formats with smart untoggle
  if (
    format === "bold" ||
    format === "italic" ||
    format === "underline" ||
    format === "strike" ||
    format === "code"
  ) {
    const { open, close } = INLINE_DELIMITERS[format];
    const hasSelection = selStart !== selEnd;
    const range = hasSelection
      ? { start: selStart, end: selEnd }
      : expandToWordRange(text, selStart, selEnd);

    const { start, end } = range;
    const target = text.slice(start, end);

    if (hasInlineFormat(text, selStart, selEnd, format)) {
      // Untoggle: check if target itself starts/ends with open/close
      if (target.startsWith(open) && target.endsWith(close)) {
        const inner = target.slice(open.length, target.length - close.length);
        const nextText = text.slice(0, start) + inner + text.slice(end);
        return {
          nextText,
          nextSelStart: start,
          nextSelEnd: start + inner.length,
        };
      }
      // Check if open/close immediately surround range
      const before = text.slice(Math.max(0, start - open.length), start);
      const after = text.slice(end, end + close.length);
      if (before === open && after === close) {
        const nextText =
          text.slice(0, start - open.length) +
          target +
          text.slice(end + close.length);
        return {
          nextText,
          nextSelStart: start - open.length,
          nextSelEnd: start - open.length + target.length,
        };
      }
      // Wider span on the same line: strip enclosing open/close on line
      const { start: lineStart, end: lineEnd } = getLineBounds(text, selStart);
      const beforeLine = text.slice(lineStart, start);
      const afterLine = text.slice(end, lineEnd);
      const openIdx = beforeLine.lastIndexOf(open);
      const closeIdx = afterLine.indexOf(close);
      if (openIdx !== -1 && closeIdx !== -1) {
        const absOpen = lineStart + openIdx;
        const absClose = end + closeIdx;
        const nextText =
          text.slice(0, absOpen) +
          text.slice(absOpen + open.length, absClose) +
          text.slice(absClose + close.length);
        return {
          nextText,
          nextSelStart: Math.max(0, start - open.length),
          nextSelEnd: Math.max(0, end - open.length),
        };
      }
    }

    // Apply formatting
    const content = target || placeholderText;
    const wrapped = `${open}${content}${close}`;
    const nextText = text.slice(0, start) + wrapped + text.slice(end);
    return {
      nextText,
      nextSelStart: start + open.length,
      nextSelEnd: start + open.length + content.length,
    };
  }

  // Block / Line-prefix toggles
  if (
    format === "h1" ||
    format === "h2" ||
    format === "bullet" ||
    format === "numbered" ||
    format === "checklist" ||
    format === "quote"
  ) {
    const prefixMap = {
      h1: "# ",
      h2: "## ",
      bullet: "- ",
      numbered: "1. ",
      checklist: "- [ ] ",
      quote: "> ",
    };
    const desiredPrefix = prefixMap[format];
    const selLineStart = text.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
    const nextNl = text.indexOf("\n", selEnd);
    const selLineEnd = nextNl === -1 ? text.length : nextNl;
    const blockSlice = text.slice(selLineStart, selLineEnd);
    const lines = blockSlice.split("\n");

    const regexMap = {
      h1: /^#\s+/,
      h2: /^##\s+/,
      bullet: /^[-*]\s+(?!\[[ xX]\])/,
      numbered: /^\d+\.\s+/,
      checklist: /^-\s+\[[ xX]\]\s+/,
      quote: /^>\s*/,
    };
    const allHavePrefix = lines.every((l) => regexMap[format].test(l.trimStart()));

    const updatedLines = lines.map((line, i) => {
      if (allHavePrefix) {
        return line.replace(regexMap[format], "");
      }
      // Replace conflicting heading/list prefixes cleanly
      const cleaned = line
        .replace(/^#{1,4}\s+/, "")
        .replace(/^-\s+\[[ xX]\]\s+/, "")
        .replace(/^[-*]\s+/, "")
        .replace(/^\d+\.\s+/, "")
        .replace(/^>\s*/, "");
      if (format === "numbered") {
        return `${i + 1}. ${cleaned}`;
      }
      return `${desiredPrefix}${cleaned}`;
    });

    const replacement = updatedLines.join("\n");
    const nextText =
      text.slice(0, selLineStart) + replacement + text.slice(selLineEnd);
    return {
      nextText,
      nextSelStart: selLineStart,
      nextSelEnd: selLineStart + replacement.length,
    };
  }

  // Link, Table, HR
  if (format === "link") {
    const selected = text.slice(selStart, selEnd) || "link text";
    const ins = `[${selected}](https://)`;
    const nextText = text.slice(0, selStart) + ins + text.slice(selEnd);
    return {
      nextText,
      nextSelStart: selStart + selected.length + 3,
      nextSelEnd: selStart + ins.length - 1,
    };
  }

  if (format === "table") {
    const tableSnippet =
      "\n| Achado / Critério | Conduta / Mecanismo |\n| --- | --- |\n| Item A | Detalhe |\n";
    const nextText = text.slice(0, selStart) + tableSnippet + text.slice(selEnd);
    return {
      nextText,
      nextSelStart: selStart + 1,
      nextSelEnd: selStart + tableSnippet.length,
    };
  }

  const hrSnippet = "\n---\n";
  const nextText = text.slice(0, selStart) + hrSnippet + text.slice(selEnd);
  return {
    nextText,
    nextSelStart: selStart + hrSnippet.length,
    nextSelEnd: selStart + hrSnippet.length,
  };
}
