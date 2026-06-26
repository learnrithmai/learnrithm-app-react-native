/**
 * Tooltip Example Component
 *
 * Comprehensive demonstration of the tooltip system with various scenarios.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tooltip } from './Tooltip';
import { TooltipAnchor } from './TooltipAnchor';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';

export const TooltipExample: React.FC = () => {
  const [isEnabled, setIsEnabled] = useState(true);

  const examples = [
    {
      title: 'Basic Tooltip',
      description: 'Simple tooltip with default settings',
      component: (
        <Tooltip content="This is a basic tooltip" config={{ showDelay: 0 }}>
          <View style={styles.exampleButton}>
            <Text style={styles.buttonText}>Hover me</Text>
          </View>
        </Tooltip>
      ),
    },
    {
      title: 'Long Press Tooltip',
      description: 'Tooltip that appears on long press',
      component: (
        <Tooltip
          content="This tooltip appears on long press"
          config={{ showDelay: 500, position: 'bottom' }}
        >
          <View style={styles.exampleButton}>
            <Text style={styles.buttonText}>Long press me</Text>
          </View>
        </Tooltip>
      ),
    },
    {
      title: 'Icon Tooltip',
      description: 'Tooltip on an icon button',
      component: (
        <TooltipAnchor content="This is helpful information">
          <Ionicons name="help-circle-outline" size={32} color={Colors.primary} />
        </TooltipAnchor>
      ),
    },
    {
      title: 'Position Variants',
      description: 'Different tooltip positions',
      component: (
        <View style={styles.positionRow}>
          {(['top', 'bottom', 'left', 'right'] as const).map((position) => (
            <Tooltip
              key={position}
              content={`${position} positioned`}
              config={{ position, showDelay: 0 }}
            >
              <View style={styles.smallButton}>
                <Text style={styles.smallButtonText}>{position}</Text>
              </View>
            </Tooltip>
          ))}
        </View>
      ),
    },
    {
      title: 'Color Variants',
      description: 'Different tooltip styles',
      component: (
        <View style={styles.variantRow}>
          {(['info', 'warning', 'error', 'success'] as const).map((variant) => (
            <Tooltip
              key={variant}
              content={`${variant} message`}
              config={{ variant, showDelay: 0, position: 'bottom' }}
            >
              <View style={styles.variantButton}>
                <Text style={styles.smallButtonText}>{variant}</Text>
              </View>
            </Tooltip>
          ))}
        </View>
      ),
    },
    {
      title: 'Animation Types',
      description: 'Different animation effects',
      component: (
        <View style={styles.animationRow}>
          {(['fade', 'scale', 'slide', 'bounce'] as const).map((animation) => (
            <Tooltip
              key={animation}
              content={`${animation} animation`}
              config={{ animation, showDelay: 0, position: 'bottom' }}
            >
              <View style={styles.animationButton}>
                <Text style={styles.smallButtonText}>{animation}</Text>
              </View>
            </Tooltip>
          ))}
        </View>
      ),
    },
    {
      title: 'Disabled Tooltip',
      description: 'Tooltip that can be disabled',
      component: (
        <Tooltip
          content="This tooltip is disabled"
          config={{ showDelay: 0 }}
          disabled={!isEnabled}
        >
          <View style={[styles.exampleButton, !isEnabled && styles.disabledButton]}>
            <Text style={styles.buttonText}>
              {isEnabled ? 'Enabled' : 'Disabled'}
            </Text>
          </View>
        </Tooltip>
      ),
    },
    {
      title: 'Rich Content',
      description: 'Tooltip with custom content',
      component: (
        <Tooltip
          content={
            <View>
              <Text style={styles.richTitle}>Features</Text>
              <Text style={styles.richText}>• Positioning</Text>
              <Text style={styles.richText}>• Animations</Text>
              <Text style={styles.richText}>• Custom styles</Text>
            </View>
          }
          config={{ showDelay: 0, maxWidth: 200 }}
        >
          <View style={styles.exampleButton}>
            <Text style={styles.buttonText}>Rich content</Text>
          </View>
        </Tooltip>
      ),
    },
    {
      title: 'No Arrow',
      description: 'Tooltip without arrow indicator',
      component: (
        <Tooltip
          content="No arrow pointing to anchor"
          config={{ showArrow: false, showDelay: 0 }}
        >
          <View style={styles.exampleButton}>
            <Text style={styles.buttonText}>No arrow</Text>
          </View>
        </Tooltip>
      ),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tooltip Examples</Text>
        <Text style={styles.headerSubtitle}>
          Comprehensive tooltip system demonstrations
        </Text>
      </View>

      <View style={styles.controls}>
        <Text style={styles.controlLabel}>Enable Tooltips:</Text>
        <Switch value={isEnabled} onValueChange={setIsEnabled} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {examples.map((example, index) => (
          <View key={index} style={styles.exampleCard}>
            <Text style={styles.exampleTitle}>{example.title}</Text>
            <Text style={styles.exampleDescription}>{example.description}</Text>
            <View style={styles.exampleContent}>{example.component}</View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  headerTitle: {
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  headerSubtitle: {
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  controlLabel: {
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  exampleCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  exampleTitle: {
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  exampleDescription: {
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
  },
  exampleContent: {
    alignItems: 'flex-start',
  },
  exampleButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
    ...Shadows.medium,
  },
  disabledButton: {
    backgroundColor: Colors.ui.border,
    opacity: 0.5,
  },
  buttonText: {
    color: Colors.background.secondary,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
  },
  smallButton: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginHorizontal: Spacing.xs,
  },
  smallButtonText: {
    color: Colors.primaryDark,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
  },
  positionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  variantRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  variantButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    margin: Spacing.xs,
  },
  animationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  animationButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    margin: Spacing.xs,
  },
  richTitle: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  richText: {
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
});