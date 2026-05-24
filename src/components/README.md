# Learnrithm Components

This directory contains specialized components for Learnrithm's learning experience.

## MarkdownMathRenderer

Renders markdown content with LaTeX math expressions and copyable code blocks.

### Usage

```typescript
import MarkdownMathRenderer from '@/components/MarkdownMathRenderer';

<MarkdownMathRenderer content={markdownText} />
```

With error boundary:

```typescript
import MarkdownMathRenderer from '@/components/MarkdownMathRenderer';
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';

<MarkdownMathErrorBoundary>
  <MarkdownMathRenderer content={markdownText} />
</MarkdownMathErrorBoundary>
```

### Features

- Markdown rendering (bold, italic, lists, code blocks, etc.)
- LaTeX math expressions:
  - Inline: `$x + y$`
  - Block: `$$\frac{a}{b}$$`
- Copyable code blocks with clipboard integration
- Theme-matched styling using Typography, Colors, Spacing
- Error boundary for graceful degradation
- Performance optimized with useMemo for large documents
- Loading state for documents >10,000 characters

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| content | string | Yes | Markdown content to render |
| style | ViewStyle | No | Optional additional styles |

---

## MathExpression

Renders LaTeX math expressions with KaTeX.

### Usage

```typescript
import { MathExpression } from '@/components/MathExpression';

<MathExpression
  expression="x = \\frac{-b}{2a}"
  isBlock={false}
/>
```

### Features

- Renders LaTeX with KaTeX
- Handles inline ($...$) and block ($$$...$$) math
- Theme-matched colors and typography
- Accessibility support with screen reader announcements

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| expression | string | Yes | LaTeX expression to render |
| isBlock | boolean | Yes | Whether this is a block math expression |

---

## CopyableCodeBlock

Code blocks with copy functionality and clipboard integration.

### Usage

```typescript
import { CopyableCodeBlock } from '@/components/CopyableCodeBlock';

<CopyableCodeBlock
  content="const x = 5;"
  language="javascript"
/>
```

### Features

- One-tap copy to clipboard
- Haptic feedback on copy
- Visual feedback with "Copied!" indicator
- Accessibility announcements for screen readers
- Error handling with user-friendly alerts
- Theme-matched styling

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| content | string | Yes | Code content to display |
| language | string | Yes | Programming language label |

---

## MarkdownMathErrorBoundary

Error boundary for graceful degradation when markdown/math rendering fails.

### Usage

```typescript
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';

<MarkdownMathErrorBoundary>
  <MarkdownMathRenderer content={content} />
</MarkdownMathErrorBoundary>
```

### Features

- Catches rendering errors gracefully
- Displays user-friendly error UI
- Haptic feedback on errors
- Optional custom fallback component
- Logs errors to console

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| children | ReactNode | Yes | Component to wrap |
| fallback | ReactNode | No | Custom fallback UI |

---

## Dependencies

- `react-native-markdown-display` - Markdown rendering
- `react-native-katex` - LaTeX math rendering
- `expo-haptics` - Haptic feedback
- `expo-clipboard` - Clipboard operations
- `expo-accessibility` - Screen reader support
- `@expo/vector-icons` - Icons