import React from "react";

/**
 * A deliberately small, forgiving Markdown dialect for the zine.
 *
 * Blocks: headings (#–######), blockquotes (>), unordered lists (-, *, +),
 * ordered lists (1. / 1)), task lists (- [ ]), fenced code, rules (---),
 * paragraphs and single line breaks.
 *
 * Inline: **bold**, *italic*, ***both***, __bold__, _italic_, ~~strike~~,
 * `code`, safe [links](https://example.com) and ![inline images](/api/media/x.jpg).
 *
 * Unlike a strict Markdown parser, a quote or list may interrupt a paragraph
 * without a blank line — which is how people actually type in the editor.
 */

const INLINE_PATTERN =
  /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*|_[^_\n]+_)/g;

const SAFE_HREF = /^(https?:\/\/|mailto:|\/|#)/i;
const SAFE_IMAGE = /^(https?:\/\/|\/(?!\/))/i;
const IMAGE_MD = /^!\[([^\]]*)\]\(([^)]+)\)$/;

function safeHref(raw: string): string | null {
  const href = raw.trim();
  return href && SAFE_HREF.test(href) ? href : null;
}

function safeImageSrc(raw: string): string | null {
  const src = raw.trim().split(/\s+/)[0] ?? "";
  if (!src || !SAFE_IMAGE.test(src)) return null;
  if (src.startsWith("/")) return src;
  try {
    const parsed = new URL(src);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function parseImageMarkdown(part: string): { alt: string; src: string } | null {
  const match = IMAGE_MD.exec(part.trim());
  if (!match) return null;
  const src = safeImageSrc(match[2]);
  if (!src) return null;
  return { alt: match[1], src };
}

function renderInline(text: string, prefix: string): React.ReactNode[] {
  const parts = text.split(INLINE_PATTERN).filter((part) => part !== "");

  return parts.map((part, index) => {
    const key = `${prefix}-${index}`;

    if (part.length > 6 && part.startsWith("***") && part.endsWith("***")) {
      return (
        <strong key={key}>
          <em>{renderInline(part.slice(3, -3), `${key}-i`)}</em>
        </strong>
      );
    }

    if (
      part.length > 4 &&
      ((part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__")))
    ) {
      return (
        <strong key={key}>
          {renderInline(part.slice(2, -2), `${key}-i`)}
        </strong>
      );
    }

    if (part.length > 4 && part.startsWith("~~") && part.endsWith("~~")) {
      return <del key={key}>{renderInline(part.slice(2, -2), `${key}-i`)}</del>;
    }

    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      return <code key={key}>{part.slice(1, -1)}</code>;
    }

    if (part.startsWith("![")) {
      const image = parseImageMarkdown(part);
      if (image) {
        return (
          <img
            key={key}
            className="prose-image"
            src={image.src}
            alt={image.alt}
            loading="lazy"
          />
        );
      }
      const broken = IMAGE_MD.exec(part);
      return <React.Fragment key={key}>{broken ? broken[1] : part}</React.Fragment>;
    }

    if (part.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (link) {
        const href = safeHref(link[2]);
        if (href) {
          const external = /^https?:\/\//i.test(href);
          return (
            <a
              key={key}
              href={href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
            >
              {renderInline(link[1], `${key}-l`)}
            </a>
          );
        }
        return (
          <React.Fragment key={key}>
            {renderInline(link[1], `${key}-l`)}
          </React.Fragment>
        );
      }
    }

    if (
      part.length > 2 &&
      ((part.startsWith("*") && part.endsWith("*")) ||
        (part.startsWith("_") && part.endsWith("_")))
    ) {
      return <em key={key}>{renderInline(part.slice(1, -1), `${key}-i`)}</em>;
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

type ListMatch = {
  indent: number;
  ordered: boolean;
  number: number;
  text: string;
};

type ListBlock = {
  ordered: boolean;
  items: ListItem[];
};

type ListItem = {
  text: string;
  number: number;
  children: ListBlock[];
};

/**
 * Splits a paragraph's opening word so it can be set large.
 * Returns null when the word contains inline markup, because cutting
 * a word out of `**bold**` would leave broken syntax behind.
 */
function splitLedeWord(text: string): { word: string; rest: string } | null {
  const match = /^([^\s]+)(?:\s+([\s\S]*))?$/.exec(text);
  if (!match) return null;
  const word = match[1];
  if (/[*_~`\[\]]/.test(word)) return null;
  return { word, rest: match[2] ?? "" };
}

const LIST_LINE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const LOOSE_BULLET = /^(\s*)-(?=[A-Za-z_*\[])(.*)$/;
const RULE_LINE = /^(?:-{3,}|\*{3,}|_{3,})$/;

function matchListLine(line: string): ListMatch | null {
  if (RULE_LINE.test(line.trim())) return null;

  const strict = LIST_LINE.exec(line);
  if (strict) {
    const ordered = /^\d/.test(strict[2]);
    return {
      indent: strict[1].replace(/\t/g, "  ").length,
      ordered,
      number: ordered ? Number.parseInt(strict[2], 10) : 1,
      text: strict[3],
    };
  }

  // forgiving: "-text" with no space is still a bullet, as in older drafts
  const loose = LOOSE_BULLET.exec(line);
  if (loose) {
    return {
      indent: loose[1].replace(/\t/g, "  ").length,
      ordered: false,
      number: 1,
      text: loose[2],
    };
  }

  return null;
}

function isBlockStart(line: string): boolean {
  const trimmed = line.trim();
  return (
    /^#{1,6}\s+/.test(trimmed) ||
    /^\.?>/.test(trimmed) ||
    /^[-*+]\s+/.test(trimmed) ||
    /^\d+[.)]\s+/.test(trimmed) ||
    RULE_LINE.test(trimmed) ||
    /^```/.test(trimmed) ||
    LOOSE_BULLET.test(trimmed)
  );
}

function parseList(
  lines: string[],
  start: number,
  baseIndent: number,
  ordered: boolean
): { items: ListItem[]; next: number } {
  const items: ListItem[] = [];
  let i = start;

  while (i < lines.length) {
    if (!lines[i].trim()) {
      let next = i;
      while (next < lines.length && !lines[next].trim()) next += 1;
      const ahead = next < lines.length ? matchListLine(lines[next]) : null;
      const continues =
        ahead &&
        (ahead.indent > baseIndent ||
          (ahead.indent === baseIndent && ahead.ordered === ordered));
      if (continues) {
        i = next;
        continue;
      }
      break;
    }

    const match = matchListLine(lines[i]);
    if (!match || match.indent < baseIndent) break;

    if (match.indent > baseIndent) {
      if (!items.length) break;
      const nested = parseList(lines, i, match.indent, match.ordered);
      items[items.length - 1].children.push({
        ordered: match.ordered,
        items: nested.items,
      });
      i = nested.next;
      continue;
    }

    if (match.ordered !== ordered) break;

    items.push({ text: match.text, number: match.number, children: [] });
    i += 1;
  }

  return { items, next: i };
}

function renderTask(text: string, key: string): React.ReactNode | null {
  const task = /^\[([ xX])\]\s+(.*)$/.exec(text);
  if (!task) return null;
  const checked = task[1].toLowerCase() === "x";
  return (
    <>
      <input type="checkbox" checked={checked} readOnly tabIndex={-1} />
      <span>{renderInline(task[2], key)}</span>
    </>
  );
}

function renderList(block: ListBlock, key: string): React.ReactNode {
  const start = block.items[0]?.number ?? 1;

  const items = block.items.map((item, index) => {
    const itemKey = `${key}-${index}`;
    const task = renderTask(item.text, itemKey);

    return (
      <li key={itemKey} className={task ? "task-item" : undefined}>
        {task ?? renderInline(item.text, itemKey)}
        {item.children.map((child, childIndex) =>
          renderList(child, `${itemKey}-${childIndex}`)
        )}
      </li>
    );
  });

  if (block.ordered) {
    return (
      <ol
        key={key}
        start={start === 1 ? undefined : start}
        style={start === 1 ? undefined : { counterReset: `prose-ol ${start - 1}` }}
      >
        {items}
      </ol>
    );
  }

  return <ul key={key}>{items}</ul>;
}

export function Prose({ body, className = "" }: { body: string; className?: string }) {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let ledeUsed = false;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // fenced code
    const fence = /^```(.*)$/.exec(line.trim());
    if (fence) {
      const lang = fence[1].trim();
      i += 1;
      const code: string[] = [];
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        code.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre key={`code-${i}`}>
          <code data-lang={lang || undefined}>{code.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push(<hr key={`hr-${i}`} />);
      i += 1;
      continue;
    }

    // heading
    const heading = /^(#{1,6})\s+(.*)$/.exec(line.trim());
    if (heading) {
      const level = Math.min(heading[1].length, 6);
      blocks.push(
        React.createElement(
          `h${level}`,
          { key: `h-${i}` },
          renderInline(heading[2], `h-${i}`)
        )
      );
      i += 1;
      continue;
    }

    // blockquote (allows several > lines, with or without blank > lines)
    if (/^\s*\.?>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*\.?>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*\.?>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote key={`q-${i}`}>
          {renderInline(quoteLines.join(" ").trim(), `q-${i}`)}
        </blockquote>
      );
      continue;
    }

    // list (with nested indentation)
    const firstItem = matchListLine(line);
    if (firstItem) {
      const parsed = parseList(lines, i, firstItem.indent, firstItem.ordered);
      blocks.push(
        renderList({ ordered: firstItem.ordered, items: parsed.items }, `list-${i}`)
      );
      i = parsed.next;
      continue;
    }

    // paragraph — stops when a block element starts, even on the next line
    const paragraph: string[] = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      paragraph.push(lines[i]);
      i += 1;
    }

    if (paragraph.length === 1) {
      const figure = parseImageMarkdown(paragraph[0]);
      if (figure) {
        blocks.push(
          <figure key={`fig-${i}`} className="prose-figure">
            <img src={figure.src} alt={figure.alt} loading="lazy" />
          </figure>
        );
        continue;
      }
    }

    blocks.push(
      <p key={`p-${i}`}>
        {paragraph.map((text, index) => {
          const lede = !ledeUsed ? splitLedeWord(text) : null;
          if (index === 0 && lede) {
            ledeUsed = true;
            return (
              <React.Fragment key={`p-${i}-0`}>
                <span className="prose-lede-word">{lede.word}</span>
                {lede.rest ? " " : null}
                {lede.rest
                  ? renderInline(lede.rest, `p-${i}-0`)
                  : null}
              </React.Fragment>
            );
          }

          return (
            <React.Fragment key={`p-${i}-${index}`}>
              {index > 0 ? <br /> : null}
              {renderInline(text, `p-${i}-${index}`)}
            </React.Fragment>
          );
        })}
      </p>
    );
    ledeUsed = true;
  }

  return <div className={`prose ${className}`.trim()}>{blocks}</div>;
}
