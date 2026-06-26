/**
 * Input Sanitizer Tests
 *
 * Comprehensive tests for input sanitization utilities.
 */

import { InputSanitizer, inputSanitizer } from '../inputSanitizer';

describe('InputSanitizer', () => {
  let sanitizer: InputSanitizer;

  beforeEach(() => {
    sanitizer = InputSanitizer.getInstance();
  });

  describe('XSS Prevention', () => {
    it('should detect and sanitize script tags', () => {
      const input = '<script>alert("XSS")</script>';
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('xss_pattern');
      expect(result.sanitized).not.toContain('<script>');
      expect(result.sanitized).not.toContain('script');
    });

    it('should detect javascript: protocol', () => {
      const input = 'javascript:alert("XSS")';
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('xss_pattern');
      expect(result.sanitized).not.toContain('javascript:');
    });

    it('should detect event handlers', () => {
      const input = '<div onclick="alert("XSS")">Click me</div>';
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('xss_pattern');
    });

    it('should allow safe HTML', () => {
      const input = '<p>Safe paragraph</p><strong>Bold text</strong>';
      const result = sanitizer.sanitize(input, 'quiz');

      expect(result.threats).not.toContain('xss_pattern');
      expect(result.isClean).toBe(true);
    });
  });

  describe('SQL Injection Prevention', () => {
    it('should detect SQL injection patterns', () => {
      const input = "'; DROP TABLE users; --";
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('sql_injection_pattern');
    });

    it('should detect UNION attacks', () => {
      const input = "' UNION SELECT * FROM users --";
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('sql_injection_pattern');
    });

    it('should detect comment-based attacks', () => {
      const input = "admin'/*";
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('sql_injection_pattern');
    });
  });

  describe('Path Traversal Prevention', () => {
    it('should detect ../ patterns', () => {
      const input = '../../../etc/passwd';
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('path_traversal');
    });

    it('should detect URL-encoded path traversal', () => {
      const input = '%2e%2e%2f%2e%2e%2f';
      const result = sanitizer.sanitize(input);

      expect(result.threats).toContain('path_traversal');
    });
  });

  describe('Email Sanitization', () => {
    it('should validate correct email format', () => {
      const result = sanitizer.sanitizeEmail('user@example.com');

      expect(result.isValid).toBe(true);
      expect(result.threats).toHaveLength(0);
    });

    it('should detect email injection attempts', () => {
      const result = sanitizer.sanitizeEmail('user@example.com\nBCC:victim@example.com');

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('email_injection');
    });

    it('should reject invalid email format', () => {
      const result = sanitizer.sanitizeEmail('not-an-email');

      expect(result.isValid).toBe(false);
    });
  });

  describe('Number Sanitization', () => {
    it('should sanitize valid numbers', () => {
      const result = sanitizer.sanitizeNumber('42');

      expect(result.isValid).toBe(true);
      expect(result.number).toBe(42);
    });

    it('should sanitize decimal numbers when allowed', () => {
      const result = sanitizer.sanitizeNumber('3.14', { allowDecimal: true });

      expect(result.isValid).toBe(true);
      expect(result.number).toBe(3.14);
    });

    it('should reject negative numbers when not allowed', () => {
      const result = sanitizer.sanitizeNumber('-5', { allowNegative: false });

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('negative_not_allowed');
    });

    it('should enforce range limits', () => {
      const result1 = sanitizer.sanitizeNumber('150', { min: 0, max: 100 });
      expect(result1.isValid).toBe(false);
      expect(result1.threats).toContain('above_maximum');

      const result2 = sanitizer.sanitizeNumber('-5', { min: 0, max: 100 });
      expect(result2.isValid).toBe(false);
      expect(result2.threats).toContain('below_minimum');
    });
  });

  describe('Session Code Sanitization', () => {
    it('should validate correct session code format', () => {
      const result = sanitizer.sanitizeSessionCode('ABC123');

      expect(result.isValid).toBe(true);
      expect(result.code).toBe('ABC123');
    });

    it('should reject invalid session codes', () => {
      const result = sanitizer.sanitizeSessionCode('invalid@code');

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('invalid_session_code_format');
    });
  });

  describe('Quiz Answer Sanitization', () => {
    it('should accept valid quiz answers', () => {
      const result1 = sanitizer.sanitizeQuizAnswer(0);
      expect(result1.isValid).toBe(true);

      const result2 = sanitizer.sanitizeQuizAnswer('Option A');
      expect(result2.isValid).toBe(true);
    });

    it('should reject negative numbers as answers', () => {
      const result = sanitizer.sanitizeQuizAnswer(-1);

      expect(result.isValid).toBe(false);
    });
  });

  describe('Multiple Choice Options Sanitization', () => {
    it('should accept valid options array', () => {
      const options = ['Option A', 'Option B', 'Option C'];
      const result = sanitizer.sanitizeMultipleChoiceOptions(options);

      expect(result.isValid).toBe(true);
      expect(result.options).toHaveLength(3);
    });

    it('should reject too few options', () => {
      const options = ['Only one'];
      const result = sanitizer.sanitizeMultipleChoiceOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('invalid_options_array');
    });

    it('should reject too many options', () => {
      const options = Array.from({ length: 15 }, (_, i) => `Option ${i}`);
      const result = sanitizer.sanitizeMultipleChoiceOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('invalid_options_array');
    });
  });

  describe('Object Sanitization', () => {
    it('should sanitize nested objects', () => {
      const obj = {
        title: '<script>alert("XSS")</script>',
        description: 'Safe description',
        nested: {
          value: 'javascript:evil()',
        },
      };

      const result = sanitizer.sanitizeObject(obj, 'quiz');

      expect(result.title).not.toContain('<script>');
      expect(result.nested.value).not.toContain('javascript:');
    });

    it('should handle arrays in objects', () => {
      const obj = {
        items: ['Safe 1', 'Safe 2', '<script>evil</script>'],
      };

      const result = sanitizer.sanitizeObject(obj, 'quiz');

      expect(result.items[2]).not.toContain('<script>');
    });
  });

  describe('URL Parameter Sanitization', () => {
    it('should sanitize URL parameters', () => {
      const result = sanitizer.sanitizeURLParam('test param');

      expect(result.isValid).toBe(true);
      expect(result.param).toBe(encodeURIComponent('test param'));
    });

    it('should detect URL injection attempts', () => {
      const result = sanitizer.sanitizeURLParam('javascript:alert(1)');

      expect(result.isValid).toBe(false);
      expect(result.threats).toContain('url_injection');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty input', () => {
      const result = sanitizer.sanitize('');

      expect(result.isClean).toBe(true);
      expect(result.sanitized).toBe('');
    });

    it('should handle null input', () => {
      const result = sanitizer.sanitize(null as any);

      expect(result.isClean).toBe(true);
      expect(result.sanitized).toBe('');
    });

    it('should handle very long input', () => {
      const longInput = 'a'.repeat(20000);
      const result = sanitizer.sanitize(longInput, 'general');

      expect(result.sanitized.length).toBeLessThan(20000);
    });

    it('should handle special characters', () => {
      const input = 'Test with émojis 🎉 and spëcial çharacters';
      const result = sanitizer.sanitize(input);

      expect(result.isClean).toBe(true);
      expect(result.sanitized).toContain('émojis');
    });
  });
});
