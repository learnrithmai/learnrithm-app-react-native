/**
 * MathExpression component tests.
 *
 * MathExpression renders LaTeX through a WebView running the KaTeX bundle
 * shipped inside react-native-katex. In jest we stub react-native-webview and
 * the bundled KaTeX assets, then drive the component's postMessage protocol:
 *   { ok: true,  height }  -> WebView stays, container is resized
 *   { ok: false, error }   -> fallback: escaped raw LaTeX + visible "math" badge
 */

import React from 'react';
import { act, render } from '@testing-library/react-native';

// ── Mocks (jest.mock calls are hoisted above the imports) ──────────────────

const mockWebView = jest.fn((_props?: any) => null);

// Default mock implementation: render a host "View" carrying the testID so
// RTL's getByTestId can find the stubbed WebView in the tree.
mockWebView.mockImplementation((props?: any) =>
  React.createElement('View', { testID: props?.testID })
);

jest.mock('react-native-webview', () => ({
  WebView: (props: unknown) => mockWebView(props),
}));

jest.mock('react-native-katex/build/katex-script', () => ({
  __esModule: true,
  default: 'window.__KATEX_MOCK__ = true;',
}));

jest.mock('react-native-katex/build/katex-style', () => ({
  __esModule: true,
  default: '.katex { color: red; }',
}));

import { MathExpression, buildKatexHtml } from '../MathExpression';

const lastWebViewProps = (): any => {
  const calls = mockWebView.mock.calls as any[];
  expect(calls.length).toBeGreaterThan(0);
  return calls[calls.length - 1][0];
};

describe('buildKatexHtml', () => {
  it('embeds the expression, display mode, and hardened katex options', () => {
    const expression = '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}';
    const html = buildKatexHtml(expression, true);
    // The expression is embedded as a JSON string literal.
    expect(html).toContain(JSON.stringify(expression));
    expect(html).toContain('"displayMode":true');
    // Security: untrusted model output must never enable KaTeX trust features
    // (\htmlData / \includegraphics / \href escalation).
    expect(html).toContain('"trust":false');
    expect(html).toContain('"throwOnError":true');
  });

  it('neutralizes angle brackets in the expression so it cannot break out of the script block', () => {
    const html = buildKatexHtml('x', false);
    expect(html).toContain('window.__KATEX_MOCK__ = true;');

    const hostile = buildKatexHtml('</script><script>alert(1)</script>', false);
    // JSON unicode escapes survive JSON.parse but cannot terminate a tag.
    expect(hostile).toContain('\\u003c/script\\u003e\\u003cscript\\u003e');
    expect(hostile).toContain('alert(1)\\u003c/script\\u003e');
    // No raw "</script>" may appear inside the embedded expression literal.
    expect(hostile).not.toMatch(/katex\.render\("<\/script>/);
  });
});

describe('MathExpression', () => {
  beforeEach(() => {
    mockWebView.mockClear();
    mockWebView.mockImplementation((props?: any) =>
      React.createElement('View', { testID: props?.testID })
    );
  });

  it('renders a WebView carrying the katex html for a valid expression', () => {
    const { getByTestId, queryByText } = render(
      <MathExpression expression="E=mc^2" isBlock={false} />
    );

    expect(getByTestId('math-webview')).toBeTruthy();
    const props = lastWebViewProps();
    expect(props.source.html).toContain('E=mc^2');
    // Fallback must NOT be shown before a parse error is reported.
    expect(queryByText('math')).toBeNull();
  });

  it('sizes the WebView from the measured height postMessage', () => {
    const { getByTestId } = render(
      <MathExpression expression="x+y" isBlock />
    );

    act(() => {
      lastWebViewProps().onMessage({
        nativeEvent: { data: JSON.stringify({ ok: true, height: 123 }) },
      });
    });

    // The height lives on the wrapper View around the WebView.
    const containerStyle: any = getByTestId('math-container').props.style;
    const flat = Array.isArray(containerStyle)
      ? Object.assign({}, ...containerStyle)
      : containerStyle;
    expect(flat.height).toBe(123);
  });

  it('falls back to escaped raw LaTeX with a "math" badge on a parse error', () => {
    const { getByTestId, getByText, queryByTestId } = render(
      <MathExpression
        expression={'\\begin{notacommand}broken\\end{notacommand}'}
        isBlock
      />
    );
    expect(getByTestId('math-webview')).toBeTruthy();

    const props = lastWebViewProps();
    act(() => {
      props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ ok: false, error: 'KaTeX parse error' }),
        },
      });
    });

    // WebView is replaced by the escaped-text fallback…
    expect(queryByTestId('math-webview')).toBeNull();
    // …the raw LaTeX is still visible (never dropped)…
    expect(
      getByText('\\begin{notacommand}broken\\end{notacommand}')
    ).toBeTruthy();
    // …with the visible "math" indicator.
    expect(getByText('math')).toBeTruthy();
  });

  it('falls back when the WebView itself errors (onError)', () => {
    const { getByTestId, getByText } = render(
      <MathExpression expression="x" isBlock={false} />
    );

    act(() => {
      lastWebViewProps().onError(new Error('render process crashed'));
    });

    expect(getByTestId).toBeDefined();
    expect(getByText('math')).toBeTruthy();
    expect(getByText('x')).toBeTruthy();
  });

  it('ignores malformed postMessage payloads instead of crashing', () => {
    render(<MathExpression expression="x" isBlock={false} />);

    const props = lastWebViewProps();
    expect(() =>
      act(() => {
        props.onMessage({ nativeEvent: { data: 'not json at all' } });
      })
    ).not.toThrow();
  });
});
