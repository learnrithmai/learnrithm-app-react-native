import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography } from '@/styles/theme';

interface MathExpressionProps {
  expression: string;
  isBlock: boolean;
}

export const MathExpression: React.FC<MathExpressionProps> = ({
  expression,
  isBlock
}) => {
  // Simple text-based rendering for math expressions
  return (
    <View
      style={isBlock ? styles.blockContainer : styles.inlineContainer}
      accessible={true}
      accessibilityLabel={`Mathematical expression: ${expression}`}
      accessibilityRole={isBlock ? 'text' : 'text'}
    >
      <Text style={isBlock ? styles.blockText : styles.inlineText}>
        {expression}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  blockContainer: {
    marginVertical: 8,
  },
  inlineContainer: {
    flexDirection: 'row',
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