import React from "react";

function renderInline(text: string, prefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.filter(Boolean).map((part, i) => {
    const key = `${prefix}-${i}`;
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={key}
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.86em",
            background: "var(--paper-2)",
            padding: "2px 5px",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export function Prose({ body, className = "" }: { body: string; className?: string }) {
  const blocks = body.trim().split(/\n{2,}/);

  return (
    <div className={`prose ${className}`.trim()}>
      {blocks.map((raw, index) => {
        const block = raw.trim();
        if (!block) return null;
        const lines = block.split("\n");

        if (block.startsWith("## ")) {
          return <h2 key={index}>{renderInline(block.slice(3), `h-${index}`)}</h2>;
        }

        if (block.startsWith("> ")) {
          const quote = lines.map((l) => l.replace(/^>\s?/, "")).join(" ");
          return (
            <blockquote key={index}>{renderInline(quote, `q-${index}`)}</blockquote>
          );
        }

        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={index}>
              {lines.map((line, i) => (
                <li key={i}>{renderInline(line.slice(2), `li-${index}-${i}`)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index}>
            {renderInline(lines.join(" "), `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
