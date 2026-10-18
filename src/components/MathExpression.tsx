import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import katexScript from 'react-native-katex/build/katex-script';
import katexStyle from 'react-native-katex/build/katex-style';
import { Colors, Typography } from '@/styles/theme';

interface MathExpressionProps {
  expression: string;
  isBlock: boolean;
}

/**
 * Height used while the WebView measures the rendered math (inline / block).
 * KaTeX output height varies (fractions, matrices), so the page reports the
 * real height back via postMessage and we resize. The defaults only exist to
 * avoid a 0-height flash — RN WebViews have no intrinsic height and collapse
 * to nothing without an explicit height.
 */
const FALLBACK_HEIGHT_INLINE = 26;
const FALLBACK_HEIGHT_BLOCK = 72;

const PAGE_BACKGROUND = 'transparent';

/**
 * Builds the standalone KaTeX page for one expression.
 *
 * SECURITY: `trust: false` is set explicitly — untrusted model output must
 * never enable \htmlData / \includegraphics / \href escalation through KaTeX.
 *
 * We render with `throwOnError: true` inside a try/catch (instead of the
 * react-native-katex default throwOnError:false) so parse failures are
 * reported back to React Native via postMessage and the component can swap
 * to the escaped-text fallback with a visible "math" badge instead of
 * showing KaTeX's raw red source inside a dead WebView.
 *
 * Exported for tests: the height/error postMessage protocol and the exact
 * katex options are part of MathExpression's contract.
 */
export const buildKatexHtml = (
  expression: string,
  displayMode: boolean
): string => {
  const expressionJson = JSON.stringify(expression);
  const optionsJson = JSON.stringify({
    displayMode,
    throwOnError: true,
    strict: false,
    trust: false,
  });
  // Escape "</script>" so arbitrary LaTeX cannot terminate the script block.
  const safeScript = katexScript.replace(/<\/script>/gi, '<\\/script>');
  // The expression itself is embedded inside a <script> block too — escape
  // angle brackets as JSON unicode escapes so a hostile expression cannot
  // close the script tag (JSON.stringify does not escape forward slashes).
  const safeExpression = expressionJson
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<style>
${katexStyle}
html, body {
  margin: 0;
  padding: 0;
  background: ${PAGE_BACKGROUND};
  overflow: hidden;
}
body {
  display: flex;
  justify-content: ${displayMode ? 'center' : 'flex-start'};
  align-items: center;
}
#math-target { display: inline-block; padding: 2px 4px; }
</style>
</head>
<body>
<div id="math-target"></div>
<script>
${safeScript}
</script>
<script>
(function () {
  var target = document.getElementById('math-target');
  var result = { ok: true, error: '', height: 0 };
  try {
    katex.render(${safeExpression}, target, ${optionsJson});
  } catch (e) {
    result.ok = false;
    result.error = String((e && e.message) || e);
    // Never drop the equation: leave the raw LaTeX visible as escaped text.
    target.textContent = ${safeExpression};
  }
  function report() {
    try {
      result.height = Math.ceil(target.getBoundingClientRect().height);
    } catch (e) {
      result.height = 0;
    }
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(result));
    }
  }
  if (document.readyState === 'complete') {
    setTimeout(report, 0);
  } else {
    window.addEventListener('load', function () { setTimeout(report, 0); });
  }
})();
</script>
</body>
</html>`;
};

interface MathResultMessage {
  ok?: boolean;
  error?: string;
  height?: number;
}

const parseMathMessage = (raw: string): MathResultMessage | null => {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as MathResultMessage;
    }
    return null;
  } catch {
    return null;
  }
};

interface WebViewMessageEventLike {
  nativeEvent: { data: string };
}

/**
 * Renders one LaTeX expression as typeset math using the KaTeX bundle that
 * ships inside react-native-katex (WebView-based, pure JS — no native module,
 * so it works wherever react-native-webview already works).
 *
 * Fallback (never silently drop an equation): if KaTeX cannot parse the
 * expression, or the WebView itself fails, render the raw LaTeX as escaped
 * text with a small "math" badge so the student still sees the equation.
 */
export const MathExpression: React.FC<MathExpressionProps> = ({
  expression,
  isBlock,
}) => {
  const [failed, setFailed] = useState(false);
  const [height, setHeight] = useState(
    isBlock ? FALLBACK_HEIGHT_BLOCK : FALLBACK_HEIGHT_INLINE
  );

  const html = useMemo(
    () => buildKatexHtml(expression, isBlock),
    [expression, isBlock]
  );

  const handleMessage = useMemo(
    () => (event: WebViewMessageEventLike) => {
      const parsed = parseMathMessage(event?.nativeEvent?.data);
      if (!parsed) return;
      if (parsed.ok === false) {
        setFailed(true);
        return;
      }
      if (typeof parsed.height === 'number' && parsed.height > 0) {
        setHeight(parsed.height);
      }
    },
    []
  );

  const fail = useMemo(() => () => setFailed(true), []);

  if (failed) {
    return (
      <View
        style={isBlock ? styles.blockContainer : styles.inlineContainer}
        accessible={true}
        accessibilityLabel={`Mathematical expression: ${expression}`}
        accessibilityRole="text"
      >
        <Text style={styles.mathBadge}>math</Text>
        <Text style={isBlock ? styles.blockText : styles.inlineText}>
          {expression}
        </Text>
      </View>
    );
  }

  return (
    <View
      testID="math-container"
      style={[
        isBlock ? styles.webviewBlockContainer : styles.webviewInlineContainer,
        { height },
      ]}
      accessible={true}
      accessibilityLabel={`Mathematical expression: ${expression}`}
      accessibilityRole="text"
    >
      <WebView
        testID="math-webview"
        source={{ html, baseUrl: 'about:blank' }}
        originWhitelist={['*']}
        style={styles.webview}
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        pointerEvents="none"
        setSupportMultipleWindows={false}
        onMessage={handleMessage}
        onError={fail}
        onRenderProcessGone={fail}
      />
    </View>
  );
};

const BADGE_COLOR = '#b45309';

const styles = StyleSheet.create({
  webviewBlockContainer: {
    width: '100%',
    marginVertical: 8,
    overflow: 'hidden',
    borderRadius: 8,
  },
  webviewInlineContainer: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    overflow: 'hidden',
    borderRadius: 4,
  },
  webview: {
    flex: 1,
    backgroundColor: PAGE_BACKGROUND,
    // Forces a composite layer; avoids a blank first frame on some Android WebViews.
    opacity: 0.99,
  },
  // ── Fallback (KaTeX could not parse / WebView failed) ──
  blockContainer: {
    marginVertical: 8,
    flexDirection: 'column',
    gap: 4,
  },
  inlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  mathBadge: {
    fontSize: 10,
    fontWeight: '600',
    color: BADGE_COLOR,
    borderWidth: 1,
    borderColor: BADGE_COLOR,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  blockText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    fontFamily: 'monospace',
    backgroundColor: Colors.ui.divider,
    padding: 8,
    borderRadius: 8,
  },
  inlineText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontFamily: 'monospace',
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
});

export default MathExpression;
