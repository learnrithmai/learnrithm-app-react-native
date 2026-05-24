import { parseContent } from '../MarkdownMathRenderer';

describe('MarkdownMathRenderer', () => {
  describe('parseContent', () => {
    it('should handle plain text without math', () => {
      const content = 'This is plain text.';
      const segments = parseContent(content);

      expect(segments).toHaveLength(1);
      expect(segments[0].type).toBe('markdown');
      expect(segments[0].content).toBe(content);
    });

    it('should parse inline math expressions', () => {
      const content = 'The equation $y = mx + b$ is linear.';
      const segments = parseContent(content);

      expect(segments).toHaveLength(3);
      expect(segments[0].type).toBe('markdown');
      expect(segments[0].content).toBe('The equation ');
      expect(segments[1].type).toBe('math');
      expect(segments[1].expression).toBe('y = mx + b');
      expect(segments[1].isBlock).toBe(false);
      expect(segments[2].type).toBe('markdown');
      expect(segments[2].content).toBe(' is linear.');
    });

    it('should parse block math expressions', () => {
      const content = 'The solution is:\n$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$\nComplete.';
      const segments = parseContent(content);

      expect(segments).toHaveLength(3);
      expect(segments[0].type).toBe('markdown');
      expect(segments[1].type).toBe('math');
      expect(segments[1].expression).toBe('x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}');
      expect(segments[1].isBlock).toBe(true);
      expect(segments[2].type).toBe('markdown');
    });

    it('should handle mixed inline and block math', () => {
      const content = 'Inline $x + y$ and block $$z = x + y$$ expressions.';
      const segments = parseContent(content);

      expect(segments.length).toBeGreaterThan(2);

      const mathSegments = segments.filter(s => s.type === 'math');
      expect(mathSegments).toHaveLength(2);
    });

    it('should handle math at the start', () => {
      const content = '$x = 5$ is the answer.';
      const segments = parseContent(content);

      expect(segments[0].type).toBe('math');
      expect(segments[0].expression).toBe('x = 5');
    });

    it('should handle math at the end', () => {
      const content = 'The answer is $x = 5$';
      const segments = parseContent(content);

      expect(segments[segments.length - 1].type).toBe('math');
      expect(segments[segments.length - 1].expression).toBe('x = 5');
    });

    it('should handle consecutive math expressions', () => {
      const content = '$x = 5$ and $y = 10$';
      const segments = parseContent(content);

      const mathSegments = segments.filter(s => s.type === 'math');
      expect(mathSegments).toHaveLength(2);
    });
  });
});