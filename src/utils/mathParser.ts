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

// ── Inline math as plain text ────────────────────────────────────────────
// Short inline formulas ("$x^n$", "$nx^{n-1}$") read best as part of the
// sentence. Typesetting each one in its own box breaks the sentence into
// fragments, so simple ones are written with Unicode instead. Anything this
// cannot express faithfully returns null and keeps the typeset path.

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ',
  n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
};
const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ',
  s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};
const SYMBOLS: Record<string, string> = {
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥',
  neq: '≠', ne: '≠', approx: '≈', equiv: '≡', infty: '∞', to: '→', rightarrow: '→', leftarrow: '←',
  Rightarrow: '⇒', Leftrightarrow: '⇔', in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩',
  sum: '∑', prod: '∏', int: '∫', partial: '∂', nabla: '∇', forall: '∀', exists: '∃',
  ldots: '…', dots: '…', cdots: '⋯', circ: '°', degree: '°', angle: '∠', perp: '⊥', parallel: '∥',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ',
  lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', omega: 'ω',
  Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Pi: 'Π', Theta: 'Θ', Gamma: 'Γ', Lambda: 'Λ', Phi: 'Φ',
  sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', log: 'log', ln: 'ln',
  lim: 'lim', exp: 'exp', min: 'min', max: 'max',
  quad: ' ', qquad: ' ', left: '', right: '',
};

function mapAll(text: string, table: Record<string, string>): string | null {
  let out = '';
  for (const ch of text) {
    if (ch === ' ') continue;
    const mapped = table[ch];
    if (!mapped) return null;
    out += mapped;
  }
  return out;
}

const SIMPLE = /^[A-Za-z0-9.]+$/;
const wrap = (t: string) => (SIMPLE.test(t) ? t : `(${t})`);

export function latexToText(latex: string): string | null {
  if (!latex) return null;
  let s = latex.trim();
  // Escaped characters and spacing commands.
  s = s.replace(/\\([%$&#])/g, '$1').replace(/\\[,;:! ]/g, ' ');
  // Innermost groups first, repeated until nothing changes.
  for (let pass = 0; pass < 8; pass++) {
    const before = s;
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$1');
    s = s.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_m, a: string, b: string) => `${wrap(a.trim())}/${wrap(b.trim())} `);
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, (_m, a: string) => `√${wrap(a.trim())}`);
    s = s.replace(/\^\{([^{}]*)\}/g, (_m, a: string) => mapAll(a, SUP) ?? `\\unsupported{${a}}`);
    s = s.replace(/_\{([^{}]*)\}/g, (_m, a: string) => mapAll(a, SUB) ?? `\\unsupported{${a}}`);
    if (s === before) break;
  }
  s = s.replace(/\^([A-Za-z0-9])/g, (m, a: string) => SUP[a] ?? m);
  s = s.replace(/_([A-Za-z0-9])/g, (m, a: string) => SUB[a] ?? m);
  let unknown = false;
  s = s.replace(/\\([A-Za-z]+)/g, (_m, name: string) => {
    if (name in SYMBOLS) return SYMBOLS[name];
    unknown = true;
    return '';
  });
  if (unknown || /[\\{}]/.test(s)) return null;
  return s.replace(/\s+/g, ' ').trim();
}

/** Rewrites simple inline `$...$` formulas as plain text; leaves the rest. */
export function inlineSimpleMath(content: string): string {
  if (!content || content.indexOf('$') === -1 && content.indexOf('\\(') === -1) return content;
  return normalizeLatexDelimiters(content).replace(
    /(\$\$[\s\S]*?\$\$)|\$([^$\n]+)\$/g,
    (full, block: string | undefined, inline: string | undefined) => {
      if (block || inline === undefined) return full;
      const text = latexToText(inline);
      if (text === null) return full;
      // Keep markdown from reading the formula as emphasis or a list.
      return text.replace(/([*_`])/g, '\\$1');
    }
  );
}
