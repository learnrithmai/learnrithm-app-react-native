export interface Segment {
  type: 'markdown' | 'math';
  content?: string;
  expression?: string;
  isBlock?: boolean;
}

/**
 * Some models emit \( ... \) and \[ ... \] instead of $...$ / $$...$$ (the
 * backend prompts only mandate the dollar forms, and older generation
 * prompts said nothing about delimiters). remark-style renderers and the
 * segment scanner below only understand dollar delimiters, so rewrite the
 * paren/bracket forms first. We deliberately do NOT rewrite arbitrary
 * "(... \frac ...)" groups — that corrupts ordinary parenthetical prose.
 */
export function normalizeLatexDelimiters(content: string): string {
  if (!content) return content;
  return content
    .replace(/\\\(([\s\S]+?)\\\)/g, (_f, inner: string) => `$${inner.trim()}$`)
    .replace(/\\\[([\s\S]+?)\\\]/g, (_f, inner: string) => `$$${inner.trim()}$$`);
}

export function parseContent(content: string): Segment[] {
  const segments: Segment[] = [];
  content = normalizeLatexDelimiters(content);
  let lastIndex = 0;
  let match;

  // Match block math $$...$$ first, then inline math $...$
  const blockMathRegex = /\$\$([\s\S]*?)\$\$/g;
  const inlineMathRegex = /\$([^$\n]+)\$/g;

  // Find all math expressions (both block and inline)
  const allMathMatches: {match: string, index: number, type: 'block' | 'inline'}[] = [];

  // Find block math
  while ((match = blockMathRegex.exec(content)) !== null) {
    allMathMatches.push({
      match: match[0],
      index: match.index,
      type: 'block'
    });
  }

  // Find inline math
  while ((match = inlineMathRegex.exec(content)) !== null) {
    allMathMatches.push({
      match: match[0],
      index: match.index,
      type: 'inline'
    });
  }

  // Sort matches by position
  allMathMatches.sort((a, b) => a.index - b.index);

  // Build segments
  allMathMatches.forEach((mathMatch) => {
    // Skip overlapping matches (e.g. inline math matches nested inside block math)
    if (mathMatch.index < lastIndex) {
      return;
    }

    // Add markdown before math. Inline math often sits mid-sentence or even
    // inside a list item ("1. Solve $x+1$ for x") — cutting exactly at the
    // math start would leave the FOLLOWING segment beginning mid-line
    // (" for x\n2. ..."), which markdown-it then can't parse as a list.
    // Fix: for INLINE math, cut at the start of the containing LINE so each
    // markdown segment starts at column 0. Block math ($$) is always its own
    // block — safe to cut exactly.
    if (mathMatch.index > lastIndex) {
      let cutAt = mathMatch.index;
      if (mathMatch.type === 'inline') {
        const lineStart = content.lastIndexOf('\n', mathMatch.index - 1) + 1;
        // Only move the cut if the math isn't already at the line start AND
        // the text before the line start belongs to this same segment.
        if (lineStart > lastIndex && lineStart < mathMatch.index) {
          cutAt = lineStart;
        }
      }
      if (cutAt > lastIndex) {
        segments.push({
          type: 'markdown',
          content: content.substring(lastIndex, cutAt)
        });
        lastIndex = cutAt;
      }
    }

    // Add math segment
    segments.push({
      type: 'math',
      expression: mathMatch.match.match(/^\$\$(.*?)\$\$/)
        ? mathMatch.match.replace(/^\$\$(.*?)\$\$/, '$1')
        : mathMatch.match.replace(/^\$(.*?)\$/, '$1'),
      isBlock: mathMatch.type === 'block'
    });

    lastIndex = mathMatch.index + mathMatch.match.length;
  });

  // Add remaining markdown
  if (lastIndex < content.length) {
    segments.push({
      type: 'markdown',
      content: content.substring(lastIndex)
    });
  }

  // If no math found, treat entire content as markdown
  if (segments.length === 0) {
    segments.push({
      type: 'markdown',
      content
    });
  }

  return segments;
}
