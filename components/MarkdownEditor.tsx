"use client";

import { useEffect, useRef, useState } from "react";
import { IMAGE_ACCEPT } from "@/lib/media";

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onUploadImage?: (file: File) => Promise<string>;
};

type Edit = {
  regionStart: number;
  regionEnd: number;
  text: string;
  selStart: number;
  selEnd: number;
};

const HEADING = /^#{1,6}\s+/;
const QUOTE = /^(\s*)>\s?/;
const BULLET = /^(\s*)[-*+]\s+/;
const ORDERED = /^(\s*)\d+[.)]\s+/;

const MIN_HEIGHT = 360;
const MAX_HEIGHT = 640;

function autoResize(ta: HTMLTextAreaElement) {
  const scrollTop = ta.scrollTop;
  ta.style.height = "auto";
  const needed = ta.scrollHeight + 2;
  ta.style.height = `${Math.min(Math.max(needed, MIN_HEIGHT), MAX_HEIGHT)}px`;
  ta.style.overflowY = needed > MAX_HEIGHT ? "auto" : "hidden";
  if (ta.scrollTop !== scrollTop) ta.scrollTop = scrollTop;
}

/**
 * A markdown editor that behaves the way people expect:
 * selection wrapping, line prefixes, list/quote continuation on Enter,
 * indentation with Tab, inline image upload, and the usual keyboard shortcuts.
 *
 * The textarea is deliberately uncontrolled: the DOM is the source of truth
 * for what has been typed. That way a hidden/restored tab, an extension, or a
 * late React update can never leave the field stuck showing stale state.
 * Toolbar edits still go through execCommand("insertText") when available so
 * the browser's native undo history keeps working.
 */
export function MarkdownEditor({
  id = "post-body",
  value,
  onChange,
  placeholder,
  onUploadImage,
}: Props) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // The last value this editor handed to the parent. Used to tell our own
  // typing apart from an external replacement (e.g. restoring a draft).
  const emittedRef = useRef(value);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    autoResize(ta);
    const onResize = () => autoResize(ta);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Apply outside changes (draft restore, reset after publishing) to the DOM.
  // Changes that came from this editor are ignored — the DOM already has them.
  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    if (value === ta.value) {
      emittedRef.current = value;
      return;
    }
    if (value !== emittedRef.current) {
      ta.value = value;
      emittedRef.current = value;
      autoResize(ta);
    }
  }, [value]);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const ta = e.currentTarget;
    emittedRef.current = ta.value;
    onChange(ta.value);
    autoResize(ta);
  }

  /**
   * Replaces a region of the textarea with `text`, keeping native undo where
   * possible, then syncs parent state + selection.
   */
  function run(edit: Edit) {
    const ta = ref.current;
    if (!ta) return;

    const before = ta.value;
    const expected =
      before.slice(0, edit.regionStart) + edit.text + before.slice(edit.regionEnd);

    ta.focus();
    ta.setSelectionRange(edit.regionStart, edit.regionEnd);

    let inserted = false;
    try {
      inserted = document.execCommand("insertText", false, edit.text);
    } catch {
      inserted = false;
    }

    if (!inserted || ta.value !== expected) {
      ta.value = expected;
    }

    emittedRef.current = expected;
    onChange(expected);

    ta.focus();
    ta.setSelectionRange(edit.selStart, edit.selEnd);
    autoResize(ta);
  }

  function wrapSelection(before: string, after: string, placeholderText: string) {
    const ta = ref.current;
    if (!ta) return;

    const current = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = current.slice(start, end);

    if (!selected) {
      run({
        regionStart: start,
        regionEnd: end,
        text: before + placeholderText + after,
        selStart: start + before.length,
        selEnd: start + before.length + placeholderText.length,
      });
      return;
    }

    const outerBefore = current.slice(Math.max(0, start - before.length), start);
    const outerAfter = current.slice(end, end + after.length);

    if (outerBefore === before && outerAfter === after) {
      run({
        regionStart: start - before.length,
        regionEnd: end + after.length,
        text: selected,
        selStart: start - before.length,
        selEnd: end - before.length,
      });
      return;
    }

    if (
      selected.length > before.length + after.length &&
      selected.startsWith(before) &&
      selected.endsWith(after)
    ) {
      const inner = selected.slice(before.length, selected.length - after.length);
      run({
        regionStart: start,
        regionEnd: end,
        text: inner,
        selStart: start,
        selEnd: start + inner.length,
      });
      return;
    }

    run({
      regionStart: start,
      regionEnd: end,
      text: before + selected + after,
      selStart: start + before.length,
      selEnd: start + before.length + selected.length,
    });
  }

  function transformLines(transform: (lines: string[]) => string[]) {
    const ta = ref.current;
    if (!ta) return;

    const current = ta.value;
    const selStart = ta.selectionStart;
    const selEnd = ta.selectionEnd;
    const lineStart = current.lastIndexOf("\n", selStart - 1) + 1;
    let lineEnd = current.indexOf("\n", selEnd);
    if (selEnd > selStart && current[selEnd - 1] === "\n") lineEnd = selEnd - 1;
    if (lineEnd === -1) lineEnd = current.length;

    const lines = current.slice(lineStart, lineEnd).split("\n");
    const text = transform(lines).join("\n");

    run({
      regionStart: lineStart,
      regionEnd: lineEnd,
      text,
      selStart: lineStart,
      selEnd: lineStart + text.length,
    });
  }

  function toggleHeading(level: number) {
    const prefix = `${"#".repeat(level)} `;
    transformLines((lines) => {
      const filled = lines.filter((line) => line.trim());
      const allPrefixed =
        filled.length > 0 && filled.every((line) => line.startsWith(prefix));

      return lines.map((line) => {
        if (!line.trim()) return line;
        const leading = /^\s*/.exec(line)?.[0] ?? "";
        const body = line.slice(leading.length);
        if (allPrefixed) return leading + body.replace(HEADING, "");
        return leading + prefix + body.replace(HEADING, "");
      });
    });
  }

  function toggleQuote() {
    transformLines((lines) => {
      const filled = lines.filter((line) => line.trim());
      const allQuoted = filled.length > 0 && filled.every((line) => QUOTE.test(line));

      return lines.map((line) => {
        if (!line.trim()) return line;
        if (allQuoted) return line.replace(QUOTE, "$1");
        return line.replace(/^(\s*)/, "$1> ");
      });
    });
  }

  function toggleBullets() {
    transformLines((lines) => {
      const filled = lines.filter((line) => line.trim());
      const allBullets = filled.length > 0 && filled.every((line) => BULLET.test(line));

      return lines.map((line) => {
        if (!line.trim()) return line;
        if (allBullets) return line.replace(BULLET, "$1");
        const match = /^(\s*)(?:[-*+]|\d+[.)])\s+/.exec(line);
        if (match) return `${match[1]}- ${line.slice(match[0].length)}`;
        return line.replace(/^(\s*)/, "$1- ");
      });
    });
  }

  function toggleNumbers() {
    transformLines((lines) => {
      const filled = lines.filter((line) => line.trim());
      const allNumbers = filled.length > 0 && filled.every((line) => ORDERED.test(line));

      let n = 0;
      return lines.map((line) => {
        if (!line.trim()) return line;
        if (allNumbers) return line.replace(ORDERED, "$1");
        n += 1;
        const match = /^(\s*)(?:[-*+]|\d+[.)])\s+/.exec(line);
        const indent = match?.[1] ?? /^\s*/.exec(line)?.[0] ?? "";
        const body = match ? line.slice(match[0].length) : line.slice(indent.length);
        return `${indent}${n}. ${body}`;
      });
    });
  }

  function insertRule() {
    const ta = ref.current;
    if (!ta) return;
    const current = ta.value;
    const at = ta.selectionStart;
    const head = current.slice(0, at);
    const tail = current.slice(ta.selectionEnd);
    const lead = at === 0 || head.endsWith("\n\n") ? "" : head.endsWith("\n") ? "\n" : "\n\n";
    const trail = tail === "" || tail.startsWith("\n") ? "" : "\n\n";
    const text = `${lead}---${trail}`;

    run({
      regionStart: at,
      regionEnd: ta.selectionEnd,
      text,
      selStart: at + text.length,
      selEnd: at + text.length,
    });
  }

  function insertLink() {
    const ta = ref.current;
    if (!ta) return;
    const current = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = current.slice(start, end);
    const label = selected || "link text";
    const text = `[${label}](https://)`;

    run({
      regionStart: start,
      regionEnd: end,
      text,
      selStart: start + label.length + 3,
      selEnd: start + label.length + 11,
    });
  }

  async function insertImageFile(file: File) {
    if (uploading) return;
    setUploadError(null);
    if (!onUploadImage) {
      setUploadError("Image uploads are not available right now.");
      return;
    }

    const ta = ref.current;
    const selectionStart = ta?.selectionStart ?? 0;
    const selectionEnd = ta?.selectionEnd ?? 0;

    setUploading(true);
    try {
      const url = await onUploadImage(file);
      const alt =
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[\[\]\r\n]+/g, " ")
          .trim()
          .slice(0, 80) || "image";
      const md = `![${alt}](${url})`;

      const target = ref.current;
      const current = target?.value ?? "";
      // Prefer the live caret if the writer kept typing while the upload ran.
      let start = selectionStart;
      let end = selectionEnd;
      if (target && document.activeElement === target) {
        start = target.selectionStart;
        end = target.selectionEnd;
      }
      start = Math.min(start, current.length);
      end = Math.min(Math.max(end, start), current.length);

      const head = current.slice(0, start);
      const tail = current.slice(end);
      const lead =
        start === 0 || head.endsWith("\n\n") ? "" : head.endsWith("\n") ? "\n" : "\n\n";
      const trail =
        tail === "" ? "" : tail.startsWith("\n\n") ? "" : tail.startsWith("\n") ? "\n" : "\n\n";
      const text = `${lead}${md}${trail}`;
      const caret = start + lead.length + md.length;

      run({
        regionStart: start,
        regionEnd: end,
        text,
        selStart: caret,
        selEnd: caret,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error && err.message
          ? err.message
          : "Could not upload that image."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleEnter(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const ta = e.currentTarget;
    const cursor = ta.selectionStart;
    if (cursor !== ta.selectionEnd) return;

    const before = ta.value.slice(0, cursor);
    const lineStart = before.lastIndexOf("\n") + 1;
    const line = before.slice(lineStart);

    // don't auto-continue inside an open code fence
    const fences = (before.match(/^```/gm) ?? []).length;
    if (fences % 2 === 1) return;

    const quote = /^(\s*>)\s?(.*)$/.exec(line);
    if (quote) {
      e.preventDefault();
      if (!quote[2].trim()) {
        run({
          regionStart: lineStart,
          regionEnd: cursor,
          text: "",
          selStart: lineStart,
          selEnd: lineStart,
        });
        return;
      }
      const prefix = `\n${quote[1]} `;
      run({
        regionStart: cursor,
        regionEnd: cursor,
        text: prefix,
        selStart: cursor + prefix.length,
        selEnd: cursor + prefix.length,
      });
      return;
    }

    const bullet = /^(\s*)([-*+])(\s+\[[ xX]\])?\s+(.*)$/.exec(line);
    if (bullet) {
      e.preventDefault();
      if (!bullet[4].trim()) {
        run({
          regionStart: lineStart,
          regionEnd: cursor,
          text: "",
          selStart: lineStart,
          selEnd: lineStart,
        });
        return;
      }
      const task = bullet[3] ? " [ ]" : "";
      const prefix = `\n${bullet[1]}${bullet[2]}${task} `;
      run({
        regionStart: cursor,
        regionEnd: cursor,
        text: prefix,
        selStart: cursor + prefix.length,
        selEnd: cursor + prefix.length,
      });
      return;
    }

    const ordered = /^(\s*)(\d+)([.)])\s+(.*)$/.exec(line);
    if (ordered) {
      e.preventDefault();
      if (!ordered[4].trim()) {
        run({
          regionStart: lineStart,
          regionEnd: cursor,
          text: "",
          selStart: lineStart,
          selEnd: lineStart,
        });
        return;
      }
      const next = Number.parseInt(ordered[2], 10) + 1;
      const prefix = `\n${ordered[1]}${next}${ordered[3]} `;
      run({
        regionStart: cursor,
        regionEnd: cursor,
        text: prefix,
        selStart: cursor + prefix.length,
        selEnd: cursor + prefix.length,
      });
    }
  }

  function handleTab(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const ta = e.currentTarget;
    const selStart = ta.selectionStart;
    const selEnd = ta.selectionEnd;
    const lineStart = ta.value.lastIndexOf("\n", selStart - 1) + 1;
    let lineEnd = ta.value.indexOf("\n", selEnd);
    if (selEnd > selStart && ta.value[selEnd - 1] === "\n") lineEnd = selEnd - 1;
    if (lineEnd === -1) lineEnd = ta.value.length;

    const lines = ta.value.slice(lineStart, lineEnd).split("\n");
    const inList = lines.some((line) => /^\s*(?:[-*+]|\d+[.)]|>)\s/.test(line));

    if (selStart === selEnd && !inList) return;

    e.preventDefault();

    const shrink = e.shiftKey;
    const next = lines.map((line) => {
      if (!line.trim()) return line;
      return shrink ? line.replace(/^ {1,2}/, "") : `  ${line}`;
    });

    const text = next.join("\n");
    const collapsed = selStart === selEnd;
    const caretShift = shrink
      ? -Math.min(2, Math.max(0, selStart - lineStart))
      : 2;

    run({
      regionStart: lineStart,
      regionEnd: lineEnd,
      text,
      selStart: collapsed
        ? Math.max(lineStart, selStart + caretShift)
        : lineStart,
      selEnd: collapsed
        ? Math.max(lineStart, selEnd + caretShift)
        : lineStart + text.length,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const mod = e.metaKey || e.ctrlKey;

    if (mod && !e.altKey) {
      const key = e.key.toLowerCase();

      if (key === "b") {
        e.preventDefault();
        wrapSelection("**", "**", "bold");
        return;
      }
      if (key === "i") {
        e.preventDefault();
        wrapSelection("*", "*", "italic");
        return;
      }
      if (key === "k") {
        e.preventDefault();
        insertLink();
        return;
      }
      if (key === "e") {
        e.preventDefault();
        wrapSelection("`", "`", "code");
        return;
      }
      if (key === "x" && e.shiftKey) {
        e.preventDefault();
        wrapSelection("~~", "~~", "strike");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !mod && !e.altKey) {
      handleEnter(e);
      return;
    }

    if (e.key === "Tab" && !mod && !e.altKey) {
      handleTab(e);
    }
  }

  function tool(
    label: string,
    title: string,
    action: () => void,
    extraClass = ""
  ) {
    return (
      <button
        key={title}
        type="button"
        className={`md-tool ${extraClass}`.trim()}
        title={title}
        aria-label={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={action}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="md-editor">
      <div className="md-toolbar" role="toolbar" aria-label="Text formatting">
        {tool("B", "Bold (Ctrl/Cmd + B)", () => wrapSelection("**", "**", "bold"), "md-tool-bold")}
        {tool("I", "Italic (Ctrl/Cmd + I)", () => wrapSelection("*", "*", "italic"), "md-tool-italic")}
        {tool("S", "Strikethrough (Ctrl/Cmd + Shift + X)", () => wrapSelection("~~", "~~", "strike"), "md-tool-strike")}
        {tool("</>", "Inline code (Ctrl/Cmd + E)", () => wrapSelection("`", "`", "code"), "md-tool-code")}
        <span className="md-tool-sep" aria-hidden="true" />
        {tool("H2", "Heading 2", () => toggleHeading(2), "md-tool-heading")}
        {tool("H3", "Heading 3", () => toggleHeading(3), "md-tool-heading")}
        <span className="md-tool-sep" aria-hidden="true" />
        {tool("“", "Quote", toggleQuote, "md-tool-quote")}
        {tool("•", "Bullet list", toggleBullets, "md-tool-list")}
        {tool("1.", "Numbered list", toggleNumbers, "md-tool-list")}
        <span className="md-tool-sep" aria-hidden="true" />
        {tool("Link", "Add link (Ctrl/Cmd + K)", insertLink, "md-tool-link")}
        {tool(
          "Image",
          "Insert image",
          () => {
            if (!uploading) fileInputRef.current?.click();
          },
          "md-tool-image"
        )}
        {tool("—", "Divider", insertRule, "md-tool-rule")}
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            e.target.value = "";
            if (file) void insertImageFile(file);
          }}
        />
      </div>

      <textarea
        ref={ref}
        id={id}
        className="write-textarea md-textarea"
        defaultValue={value}
        onChange={handleChange}
        onFocus={(e) => autoResize(e.currentTarget)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label="Post body"
        spellCheck
      />

      <div className="md-footer">
        <span className={uploadError ? "md-status-error" : undefined}>
          {uploading
            ? "Uploading image…"
            : uploadError
              ? uploadError
              : "Markdown supported — select text and use the toolbar, or type it."}
        </span>
        <span className="md-footer-keys">Ctrl/Cmd + B / I / K · Tab to indent lists</span>
      </div>
    </div>
  );
}
