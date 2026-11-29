import React from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
  compact?: boolean;
  onOpenReference?: (type: "question" | "note" | "flashcard", refKey: string) => void;
}

type MdAstBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: Array<{ text: string; checked?: boolean }> }
  | { type: "ol"; items: string[] }
  | { type: "blockquote"; lines: string[] }
  | { type: "code"; lang: string; code: string }
  | { type: "hr" }
  | { type: "table"; headers: string[]; rows: string[][] };

function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function renderInlineMarkdown(
  text: string,
  keyPrefix: string,
  onOpenReference?: MarkdownRendererProps["onOpenReference"]
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Order matters: code, internal cross-links [[...]], links, underline <u>...</u>, bold+italic, bold, strikethrough, italic
  const tokenRegex =
    /(`[^`]+`)|(\[\[(Nota|Note|Q|Card):([^\]]+)\]\])|(\[([^\]]+)\]\(([^)]+)\))|(<u>([\s\S]+?)<\/u>)|(\*\*\*[^*]+\*\*\*)|(\*\*[^*]+\*\*)|(__[^_]+__)|(~~[^~]+~~)|(\*[^*\n]+\*)|(_[^_\n]+_)/gi;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const full = match[0];
    const k = `${keyPrefix}_${tokenIdx++}`;

    if (match[1]) {
      // Inline code
      nodes.push(
        <code
          key={k}
          className="rounded border border-slate-200 bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] text-sky-900 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
        >
          {full.slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      // Internal Cross-Reference [[Nota:...]], [[Q:...]], [[Card:...]]
      const kindRaw = (match[3] || "").toLowerCase();
      const refVal = (match[4] || "").trim();
      const targetType: "question" | "note" | "flashcard" =
        kindRaw === "q" ? "question" : kindRaw === "card" ? "flashcard" : "note";
      nodes.push(
        <button
          key={k}
          type="button"
          onClick={() => onOpenReference?.(targetType, refVal)}
          className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-mono text-[0.88em] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
        >
          <span>{match[3]}:</span>
          <span className="truncate max-w-[180px] font-sans">{refVal}</span>
        </button>
      );
    } else if (match[5]) {
      const label = match[6];
      const href = match[7].trim();
      if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900 dark:text-sky-400 dark:hover:text-sky-300"
          >
            {renderInlineMarkdown(label, `${k}_lnk`, onOpenReference)}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (match[8]) {
      nodes.push(
        <u
          key={k}
          className="underline decoration-slate-700/80 underline-offset-2 dark:decoration-slate-300/80"
        >
          {renderInlineMarkdown(match[9], `${k}_u`, onOpenReference)}
        </u>
      );
    } else if (match[10]) {
      nodes.push(
        <strong key={k} className="font-bold italic text-slate-900 dark:text-slate-100">
          {renderInlineMarkdown(full.slice(3, -3), `${k}_bi`, onOpenReference)}
        </strong>
      );
    } else if (match[11] || match[12]) {
      nodes.push(
        <strong key={k} className="font-semibold text-slate-900 dark:text-slate-100">
          {renderInlineMarkdown(full.slice(2, -2), `${k}_b`, onOpenReference)}
        </strong>
      );
    } else if (match[13]) {
      nodes.push(
        <del key={k} className="text-slate-400 line-through dark:text-slate-500">
          {renderInlineMarkdown(full.slice(2, -2), `${k}_del`, onOpenReference)}
        </del>
      );
    } else if (match[14] || match[15]) {
      nodes.push(
        <em key={k} className="italic">
          {renderInlineMarkdown(full.slice(1, -1), `${k}_i`, onOpenReference)}
        </em>
      );
    }

    lastIdx = match.index + full.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes.length > 0 ? nodes : [text];
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const t = line.trim();
  if (!t.includes("|") && !t.includes("-")) return false;
  const cells = splitTableRow(t);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseMarkdownAst(raw: string): MdAstBlock[] {
  const lines = (raw || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: MdAstBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length) as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Markdown Table (header + separator + rows)
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(splitTableRow(rowLine));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Unordered or task list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        const body = lines[i].trim().replace(/^[-*•]\s+/, "");
        const task = body.match(/^\[(x|X| )\]\s+(.*)$/);
        if (task) {
          items.push({ text: task[2], checked: task[1].toLowerCase() === "x" });
        } else {
          items.push({ text: body });
        }
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (gather until blank line or block starter)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const ct = cur.trim();
      if (
        !ct ||
        ct.startsWith("```") ||
        /^#{1,4}\s+/.test(ct) ||
        /^[-*•]\s+/.test(ct) ||
        /^\d+\.\s+/.test(ct) ||
        ct.startsWith(">") ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(ct) ||
        (ct.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(ct);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    } else {
      i++;
    }
  }

  return blocks;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = "",
  compact = false,
  onOpenReference,
}) => {
  const blocks = parseMarkdownAst(content);

  return (
    <div
      className={`min-w-0 max-w-full [overflow-wrap:anywhere] break-words ${
        compact ? "space-y-1.5 text-xs" : "space-y-2.5 text-xs sm:text-[13px]"
      } leading-relaxed text-slate-700 dark:text-slate-300 ${className}`}
    >
      {blocks.map((block, idx) => {
        const key = `md_${idx}`;
        if (block.type === "heading") {
          const cls =
            block.level === 1
              ? "text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-1 pt-1"
              : block.level === 2
              ? "text-[13px] font-bold text-sky-900 dark:text-sky-300 pt-1"
              : "text-xs font-semibold text-slate-900 dark:text-slate-200 pt-0.5";
          return (
            <div key={key} className={cls}>
              {renderInlineMarkdown(block.text, key, onOpenReference)}
            </div>
          );
        }

        if (block.type === "hr") {
          return (
            <hr
              key={key}
              className="border-t border-slate-200 dark:border-slate-800 my-2"
            />
          );
        }

        if (block.type === "code") {
          return (
            <pre
              key={key}
              className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-950 px-3 py-2 font-mono text-[11px] leading-snug text-slate-100 dark:border-slate-800"
            >
              <code>{block.code}</code>
            </pre>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={key}
              className="border-l-2 border-sky-600 bg-slate-50 px-3 py-1.5 text-slate-700 italic dark:border-sky-500 dark:bg-slate-950/60 dark:text-slate-300"
            >
              {block.lines.map((ln, lIdx) => (
                <p key={`${key}_q_${lIdx}`}>
                  {renderInlineMarkdown(ln, `${key}_q_${lIdx}`, onOpenReference)}
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={key} className="space-y-1 pl-4 list-disc">
              {block.items.map((item, liIdx) => (
                <li
                  key={`${key}_li_${liIdx}`}
                  className={item.checked !== undefined ? "list-none -ml-4 flex items-start gap-1.5" : ""}
                >
                  {item.checked !== undefined && (
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[9px] font-bold ${
                        item.checked
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
                      }`}
                    >
                      {item.checked ? "✓" : ""}
                    </span>
                  )}
                  <span>{renderInlineMarkdown(item.text, `${key}_li_${liIdx}`, onOpenReference)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={key} className="space-y-1 pl-4 list-decimal">
              {block.items.map((item, liIdx) => (
                <li key={`${key}_ol_${liIdx}`}>
                  {renderInlineMarkdown(item, `${key}_ol_${liIdx}`, onOpenReference)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={key}
              className="max-w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <table className="w-full border-collapse text-left text-[11px]">
                <thead className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={`${key}_th_${hIdx}`}
                        className="border-b border-slate-200 px-2.5 py-1.5 font-semibold dark:border-slate-700"
                      >
                        {renderInlineMarkdown(h, `${key}_th_${hIdx}`, onOpenReference)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={`${key}_tr_${rIdx}`}
                      className={
                        rIdx % 2 === 1
                          ? "bg-slate-50/70 dark:bg-slate-950/50"
                          : "bg-white dark:bg-slate-900"
                      }
                    >
                      {block.headers.map((_, cIdx) => (
                        <td
                          key={`${key}_td_${rIdx}_${cIdx}`}
                          className="px-2.5 py-1.5 align-top"
                        >
                          {renderInlineMarkdown(
                            row[cIdx] ?? "",
                            `${key}_td_${rIdx}_${cIdx}`,
                            onOpenReference
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={key}>{renderInlineMarkdown(block.text, key, onOpenReference)}</p>
        );
      })}
    </div>
  );
};
