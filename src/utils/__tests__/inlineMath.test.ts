import { latexToText, inlineSimpleMath } from '@/utils/mathParser';

describe('latexToText', () => {
  it('writes simple formulas with Unicode', () => {
    expect(latexToText('x^n')).toBe('xⁿ');
    expect(latexToText('nx^{n-1}')).toBe('nxⁿ⁻¹');
    expect(latexToText('a_1 \\times b_2')).toBe('a₁ × b₂');
    expect(latexToText('\\frac{a+b}{2}')).toBe('(a+b)/2');
    expect(latexToText('\\frac{d}{dx}x^n')).toBe('d/dx xⁿ');
    expect(latexToText('\\sqrt{x+1}')).toBe('√(x+1)');
    expect(latexToText("f'(x) = 3x^2")).toBe("f'(x) = 3x²");
  });

  it('gives up on anything it cannot write faithfully', () => {
    expect(latexToText('\\begin{matrix}a\\end{matrix}')).toBeNull();
    expect(latexToText('\\mathbb{R}')).toBeNull();
    expect(latexToText('x^{q}')).toBeNull();
    expect(latexToText('\\lim_{x \\to 0} f(x)')).toBeNull();
  });
});

describe('inlineSimpleMath', () => {
  it('keeps sentences whole and leaves block and complex math alone', () => {
    const out = inlineSimpleMath('The derivative of $x^n$ is $nx^{n-1}$.\n$$\\frac{d}{dx}$$ and $a*b$ and $\\mathbb{R}$');
    expect(out).toBe('The derivative of xⁿ is nxⁿ⁻¹.\n$$\\frac{d}{dx}$$ and a\\*b and $\\mathbb{R}$');
  });
});
