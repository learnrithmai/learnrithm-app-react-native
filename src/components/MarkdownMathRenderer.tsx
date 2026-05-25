import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Platform, ActivityIndicator, ViewStyle } from 'react-native';
import Markdown from 'react-native-markdown-display';
import MarkdownIt from 'markdown-it';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import { MathExpression } from './MathExpression';
import { CopyableCodeBlock } from './CopyableCodeBlock';
import { MarkdownMathErrorBoundary } from './MarkdownMathErrorBoundary';
import { Segment, parseContent } from '../utils/mathParser';

interface MarkdownMathRendererProps {
  content: string;
  style?: ViewStyle;
}

const markdownStyles = StyleSheet.create({
  // Headings
  heading1: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
  },
  heading2: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
  },
  heading3: {
    ...Typography.display,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  heading4: {
    ...Typography.display,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },
  heading5: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  heading6: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.tertiary,
    marginBottom: Spacing.sm,
  },

  // Body text
  paragraph: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    lineHeight: Typography.body.fontSize.regular * 1.6,
  },

  // Text formatting
  strong: {
    fontWeight: '700',
    color: Colors.text.primary,
  },
  em: {
    fontStyle: 'italic',
    color: Colors.text.primary,
  },

  // Links
  link: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },

  // Inline code
  code_inline: {
    backgroundColor: Colors.ui.divider,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
  },

  // Lists
  bullet_list: {
    marginBottom: Spacing.md,
  },
  ordered_list: {
    marginBottom: Spacing.md,
  },
  listItem: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
  },
  listItemBullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginTop: Typography.body.fontSize.regular * 0.8 - 4,
    marginRight: Spacing.sm,
  },
  listItemNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginRight: Spacing.sm,
  },

  // Blockquotes
  blockquote: {
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    paddingLeft: Spacing.md,
    marginBottom: Spacing.md,
  },
  blockquote_text: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontStyle: 'italic',
    color: Colors.text.secondary,
  },

  // Horizontal rules
  hr: {
    backgroundColor: Colors.ui.divider,
    height: 1,
    marginVertical: Spacing.lg,
  },

  // Tables
  table: {
    borderWidth: 1,
    borderColor: Colors.ui.divider,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  thead: {
    backgroundColor: Colors.ui.divider,
  },
  tbody: {
    backgroundColor: Colors.background.secondary,
  },
  th: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.text.primary,
    padding: Spacing.sm,
  },
  td: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    padding: Spacing.sm,
  },

  // Images
  image: {
    width: '100%',
    height: 200,
    resizeMode: 'contain',
    marginVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },

  // Text (global)
  text: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
  },
});

export const MarkdownMathRenderer: React.FC<MarkdownMathRendererProps> = ({
  content,
  style
}) => {
  const [loading, setLoading] = useState(false);

  // Custom renderers for markdown elements
  const renderRules = useMemo(() => ({
  // Code blocks
  code_block: (node: any, children: any, parent: any, styles: any) => {
    const language = node?.lang || 'code';
    const codeContent = node?.content?.join?.('') || children?.join?.('') || '';

    return (
      <CopyableCodeBlock
        key={node.key}
        content={codeContent}
        language={language}
      />
    );
  },

  // Lists with custom bullets
  bullet_list: (node: any, children: any, parent: any, styles: any) => {
    return (
      <View key={node.key} style={styles.bullet_list}>
        {children.map((child: any, index: number) => (
          <View key={index} style={styles.listItem}>
            <View style={styles.listItemBullet} />
            {child}
          </View>
        ))}
      </View>
    );
  },

  // Ordered lists
  ordered_list: (node: any, children: any, parent: any, styles: any) => {
    return (
      <View key={node.key} style={styles.ordered_list}>
        {children.map((child: any, index: number) => (
          <View key={index} style={styles.listItem}>
            <Text style={styles.listItemNumber}>{index + 1}.</Text>
            {child}
          </View>
        ))}
      </View>
    );
  },

  // Blockquotes
  blockquote: (node: any, children: any, parent: any, styles: any) => {
    return (
      <View key={node.key} style={styles.blockquote}>
        {React.Children.map(children, (child: any) => {
          if (child?.type === Text) {
            return <Text key={child.key} style={styles.blockquote_text}>{child.props.children}</Text>;
          }
          return child;
        })}
      </View>
    );
  },
}), []);

  const segments = useMemo(() => {
    try {
      return parseContent(content);
    } catch (error) {
      console.error('Error parsing content:', error);
      return [{ type: 'markdown', content }] as Segment[];
    }
  }, [content]);

  useEffect(() => {
    if (content.length > 10000) {
      setLoading(true);
      // Small delay to allow UI to render loading state
      setTimeout(() => setLoading(false), 100);
    } else {
      setLoading(false);
    }
  }, [content]);

  if (loading) {
    return (
      <View style={style}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  try {
    return (
      <View style={style}>
        {segments.map((segment, index) => {
          if (segment.type === 'math' && segment.expression) {
            return (
              <MathExpression
                key={index}
                expression={segment.expression}
                isBlock={segment.isBlock || false}
              />
            );
          } else if (segment.type === 'markdown' && segment.content) {
            return (
              <Markdown
                key={index}
                style={markdownStyles}
                rules={renderRules}
                markdownit={MarkdownIt({
                  typographer: true,
                  linkify: true
                })}
              >
                {segment.content}
              </Markdown>
            );
          }
          return null;
        })}
      </View>
    );
  } catch (error) {
    console.error('Error rendering markdown:', error);
    return (
      <Text style={[markdownStyles.text, style]}>
        {content}
      </Text>
    );
  }
};

export default MarkdownMathRenderer;