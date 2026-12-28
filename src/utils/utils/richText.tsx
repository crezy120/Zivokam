import React from 'react';

const SAFE_HEX_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// Matches [c=#HEX]...[/c] or **bold** safely without any HTML parsing
const TOKEN_REGEX = /(\[c=(#[0-9a-fA-F]{3,6})\]([\s\S]*?)\[\/c\]|\*\*([\s\S]*?)\*\*)/g;

function renderBoldSegments(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const boldRegex = /\*\*([\s\S]*?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <strong key={`${keyPrefix}-b-${idx++}`} className="font-extrabold">
        {match[1]}
      </strong>
    );
    lastIndex = boldRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

interface RichHighlightTextProps {
  text?: string;
  className?: string;
}

export const RichHighlightText: React.FC<RichHighlightTextProps> = ({ text = '', className }) => {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined) {
      const hex = SAFE_HEX_REGEX.test(match[2]) ? match[2] : undefined;
      const inner = match[3] || '';
      nodes.push(
        <span
          key={`c-${tokenIdx++}`}
          style={hex ? { color: hex } : undefined}
          className="font-extrabold"
        >
          {renderBoldSegments(inner, `ci-${tokenIdx}`)}
        </span>
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <strong key={`b-${tokenIdx++}`} className="font-extrabold">
          {match[4]}
        </strong>
      );
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <span className={className}>{nodes}</span>;
};
