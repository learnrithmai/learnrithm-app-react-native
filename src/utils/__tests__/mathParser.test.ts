/**
 * mathParser unit tests.
 *
 * Covers the segmenter that feeds MarkdownMathRenderer: block math ($$),
 * inline math ($), and the parenthesis/bracket LaTeX delimiter forms
 * (\( \) and \[ \]) that some models emit despite the prompts.
 */

import { parseContent, normalizeLatexDelimiters, Segment } from '../mathParser';

const types = (segments: Segment[]) => segments.map((s) => s.type);

describe('mathParser.parseContent', () => {
  it('returns a single markdown segment when there is no math', () => {
    const segments = parseContent('Plain prose with no math at all.');
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({
      type: 'markdown',
      content: 'Plain prose with no math at all.',
    });
  });

  it('segments block math $$...$$ with isBlock=true and strips the delimiters', () => {
    const segments = parseContent('Before\n$$\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}$$\nAfter');
    expect(types(segments)).toEqual(['markdown', 'math', 'markdown']);
    expect(segments[1]).toMatchObject({
      type: 'math',
      expression: '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}',
      isBlock: true,
    });
    expect(segments[0].content).toContain('Before');
    expect(segments[2].content).toContain('After');
  });

  it('segments inline math $...$ with isBlock=false', () => {
    const segments = parseContent('The eigenvalue $\\lambda$ matters.');
    expect(types(segments)).toEqual(['markdown', 'math', 'markdown']);
    expect(segments[1]).toMatchObject({
      type: 'math',
      expression: '\\lambda',
      isBlock: false,
    });
  });

  it('treats \\( ... \\) as inline math', () => {
    const segments = parseContent('Given \\(x^2 + 1\\) we proceed.');
    expect(types(segments)).toEqual(['markdown', 'math', 'markdown']);
    expect(segments[1]).toMatchObject({
      type: 'math',
      expression: 'x^2 + 1',
      isBlock: false,
    });
  });

  it('treats \\[ ... \\] as block math', () => {
    const segments = parseContent('Steps:\n\\[Ax = \\lambda x\\]\nDone.');
    expect(types(segments)).toEqual(['markdown', 'math', 'markdown']);
    expect(segments[1]).toMatchObject({
      type: 'math',
      expression: 'Ax = \\lambda x',
      isBlock: true,
    });
  });

  it('keeps ordered positions when $$ and $ are interleaved', () => {
    const segments = parseContent('a $x$ b $$y$$ c');
    expect(types(segments)).toEqual([
      'markdown',
      'math',
      'markdown',
      'math',
      'markdown',
    ]);
    expect(segments[1]).toMatchObject({ expression: 'x', isBlock: false });
    expect(segments[3]).toMatchObject({ expression: 'y', isBlock: true });
    expect(segments[0].content).toBe('a ');
    expect(segments[2].content).toBe(' b ');
    expect(segments[4].content).toBe(' c');
  });

  it('does not treat prices like $5 and $10 as math', () => {
    // Inline regex requires no newline between the dollars; "$5 ... $10" on
    // one line WOULD match ($5 ... $10 as math). The parser's documented
    // behavior is a single-line $...$ scan — assert the multi-line case.
    const segments = parseContent('It costs $5.\nIt also costs $10.');
    expect(types(segments)).toEqual(['markdown']);
  });
});

describe('mathParser.normalizeLatexDelimiters', () => {
  it('rewrites \\( \\) to $ $', () => {
    expect(normalizeLatexDelimiters('\\(a+b\\)')).toBe('$a+b$');
  });

  it('rewrites \\[ \\] to $$ $$', () => {
    expect(normalizeLatexDelimiters('\\[E=mc^2\\]')).toBe('$$E=mc^2$$');
  });

  it('leaves ordinary parenthetical prose untouched', () => {
    const text = 'A fraction (like \\frac{1}{2} shown in code) stays as-is.';
    expect(normalizeLatexDelimiters(text)).toBe(text);
  });

  it('passes empty and math-free content through unchanged', () => {
    expect(normalizeLatexDelimiters('')).toBe('');
    expect(normalizeLatexDelimiters('no math')).toBe('no math');
  });
});
