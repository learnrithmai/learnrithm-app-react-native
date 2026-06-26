/**
 * Tooltip Integration Examples
 *
 * Examples showing how to integrate tooltips with existing Learnrithm components.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tooltip } from './Tooltip';
import { TooltipAnchor } from './TooltipAnchor';
import { Colors, Spacing, Typography } from '@/styles/theme';

/**
 * Example 1: Quiz Question Tooltip
 * Add helpful hints to quiz question elements
 */
export const QuizQuestionTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.questionRow}>
        <Text style={styles.questionText}>Difficult Question?</Text>
        <TooltipAnchor content="This question tests advanced concepts. Consider using hints if needed.">
          <Ionicons name="help-circle-outline" size={24} color={Colors.primary} />
        </TooltipAnchor>
      </View>
    </View>
  );
};

/**
 * Example 2: Gamification Badge Tooltip
 * Explain achievements and badges to users
 */
export const GamificationTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.badgeRow}>
        <Ionicons name="trophy" size={32} color={Colors.warning} />
        <Tooltip
          content="Earn 1000 XP to unlock this achievement"
          config={{ variant: 'info', position: 'bottom' }}
        >
          <View style={styles.lockedBadge}>
            <Ionicons name="lock-closed" size={20} color={Colors.text.secondary} />
          </View>
        </Tooltip>
      </View>
    </View>
  );
};

/**
 * Example 3: Form Field Tooltip
 * Provide guidance for form inputs
 */
export const FormFieldTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.fieldRow}>
        <Text style={styles.fieldLabel}>Quiz Title</Text>
        <Tooltip
          content="Choose a descriptive title that helps students understand the quiz topic"
          config={{ variant: 'info', maxWidth: 280 }}
        >
          <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
        </Tooltip>
      </View>
    </View>
  );
};

/**
 * Example 4: Settings Tooltip
 * Explain configuration options
 */
export const SettingsTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.settingRow}>
        <Text style={styles.settingLabel}>Practice Mode</Text>
        <Tooltip
          content="Enable practice mode to learn without time pressure or scoring"
          config={{ variant: 'success', position: 'left' }}
        >
          <Ionicons name="help-outline" size={20} color={Colors.secondary} />
        </Tooltip>
      </View>
    </View>
  );
};

/**
 * Example 5: Navigation Tooltip
 * Guide users through navigation
 */
export const NavigationTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.navRow}>
        <Tooltip
          content="View your learning progress and statistics"
          config={{ position: 'right', animation: 'scale' }}
        >
          <TouchableOpacity style={styles.navItem}>
            <Ionicons name="stats-chart" size={24} color={Colors.primary} />
          </TouchableOpacity>
        </Tooltip>

        <Tooltip
          content="Compete with other learners on leaderboards"
          config={{ position: 'bottom', animation: 'bounce' }}
        >
          <TouchableOpacity style={styles.navItem}>
            <Ionicons name="podium" size={24} color={Colors.warning} />
          </TouchableOpacity>
        </Tooltip>
      </View>
    </View>
  );
};

/**
 * Example 6: Error State Tooltip
 * Provide helpful error messages
 */
export const ErrorTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <Tooltip
        content="Unable to load quiz. Please check your internet connection and try again."
        config={{ variant: 'error', position: 'top' }}
      >
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={24} color={Colors.error} />
          <Text style={styles.errorText}>Failed to load</Text>
        </View>
      </Tooltip>
    </View>
  );
};

/**
 * Example 7: Multi-step Feature Explanation
 * Rich content with multiple points
 */
export const RichTooltipExample: React.FC = () => {
  const richContent = (
    <View>
      <Text style={styles.richTitle}>How Leaderboards Work:</Text>
      <Text style={styles.richText}>• Answer questions correctly</Text>
      <Text style={styles.richText}>• Earn points for speed and accuracy</Text>
      <Text style={styles.richText}>• Climb the ranks!</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Tooltip
        content={richContent}
        config={{ maxWidth: 300, position: 'bottom' }}
      >
        <TouchableOpacity style={styles.helpButton}>
          <Text style={styles.helpButtonText}>How are rankings calculated?</Text>
        </TouchableOpacity>
      </Tooltip>
    </View>
  );
};

/**
 * Example 8: Progressive Disclosure
 * Show advanced features on demand
 */
export const ProgressiveDisclosureExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.advancedRow}>
        <Text style={styles.advancedLabel}>Advanced Options</Text>
        <Tooltip
          content={
            <View>
              <Text style={styles.richTitle}>Advanced Features:</Text>
              <Text style={styles.richText}>• Custom time limits</Text>
              <Text style={styles.richText}>• Difficulty adjustment</Text>
              <Text style={styles.richText}>• AI question generation</Text>
            </View>
          }
          config={{ variant: 'info', maxWidth: 280 }}
        >
          <Ionicons name="information" size={18} color={Colors.text.secondary} />
        </Tooltip>
      </View>
    </View>
  );
};

/**
 * Example 9: Context-aware Help
 * Different tooltips based on context
 */
export const ContextAwareTooltipExample: React.FC = ({ isPractice = false }: { isPractice?: boolean }) => {
  const getContent = () => {
    if (isPractice) {
      return {
        content: "In practice mode, you can take your time and learn without pressure. No scores are recorded.",
        variant: 'success' as const,
      };
    } else {
      return {
        content: "In quiz mode, your score counts towards your leaderboard ranking. Time limits apply!",
        variant: 'warning' as const,
      };
    }
  };

  const { content, variant } = getContent();

  return (
    <View style={styles.container}>
      <Tooltip content={content} config={{ variant, maxWidth: 260 }}>
        <View style={styles.modeIndicator}>
          <Text style={styles.modeText}>{isPractice ? 'Practice Mode' : 'Quiz Mode'}</Text>
        </View>
      </Tooltip>
    </View>
  );
};

/**
 * Example 10: Accessibility-first Design
 * Tooltips that enhance accessibility
 */
export const AccessibilityTooltipExample: React.FC = () => {
  return (
    <View style={styles.container}>
      <Tooltip
        content="This button is optimized for screen readers. Double tap to activate."
        config={{ variant: 'info' }}
        accessibilityLabel="Accessibility help"
        accessibilityHint="Learn about accessibility features"
      >
        <TouchableOpacity
          style={styles.a11yButton}
          accessible={true}
          accessibilityLabel="Accessibility features"
          accessibilityHint="Tap to learn about accessibility options"
        >
          <Ionicons name="accessibility" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </Tooltip>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  questionText: {
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  lockedBadge: {
    padding: Spacing.sm,
    backgroundColor: Colors.ui.divider,
    borderRadius: 20,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  fieldLabel: {
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLabel: {
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
  },
  navRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  navItem: {
    padding: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  errorText: {
    fontSize: Typography.body.fontSize.small,
    color: '#991B1B',
    fontWeight: '500',
  },
  helpButton: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
  },
  helpButtonText: {
    fontSize: Typography.body.fontSize.small,
    color: Colors.primaryDark,
    fontWeight: '600',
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
  advancedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  advancedLabel: {
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  modeIndicator: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
  },
  modeText: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  a11yButton: {
    padding: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
  },
});