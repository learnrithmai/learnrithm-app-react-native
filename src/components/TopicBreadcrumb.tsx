/**
 * Topic Breadcrumb Component
 *
 * Displays hierarchical navigation breadcrumbs for course learning:
 * - Course > Module > Topic structure
 * - Interactive breadcrumb navigation
 * - Current location highlighting
 * - Progress indicators at each level
 *
 * Features:
 * - Horizontal breadcrumb trail
 * - Tap-to-navigate functionality
 * - Progress indicators for completed items
 * - Responsive truncation for long titles
 * - Smooth animations
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Breadcrumb item interface
export interface BreadcrumbItem {
  id: string;
  title: string;
  type: 'course' | 'module' | 'topic' | 'lesson';
  completed?: boolean;
  current?: boolean;
  url?: string;
  params?: Record<string, any>;
}

interface TopicBreadcrumbProps {
  items: BreadcrumbItem[];
  onNavigate?: (item: BreadcrumbItem) => void;
  maxVisible?: number;
  showProgress?: boolean;
  compact?: boolean;
}

export const TopicBreadcrumb: React.FC<TopicBreadcrumbProps> = ({
  items,
  onNavigate,
  maxVisible = 4,
  showProgress = true,
  compact = false,
}) => {
  const router = useRouter();
  const [displayItems, setDisplayItems] = useState<BreadcrumbItem[]>(items);

  useEffect(() => {
    // Handle truncation if too many items
    if (items.length > maxVisible) {
      const first = items[0];
      const last = items[items.length - 1];
      const middle = items.slice(-2);
      setDisplayItems([first, { ...middle[0], title: '...' }, ...middle.slice(1)]);
    } else {
      setDisplayItems(items);
    }
  }, [items, maxVisible]);

  const handleBreadcrumbPress = (item: BreadcrumbItem, index: number) => {
    // Don't navigate if it's the current item
    if (item.current) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (onNavigate) {
      onNavigate(item);
    } else if (item.url) {
      router.push(item.url);
    }
  };

  const renderBreadcrumb = (item: BreadcrumbItem, index: number) => {
    const isLast = index === displayItems.length - 1;
    const isFirst = index === 0;
    const isCurrent = item.current || isLast;

    // Icon based on type
    const getIcon = () => {
      switch (item.type) {
        case 'course':
          return 'library';
        case 'module':
          return 'folder';
        case 'topic':
          return 'book';
        case 'lesson':
          return 'document-text';
        default:
          return 'ellipse';
      }
    };

    // Icon color based on status
    const getIconColor = () => {
      if (isCurrent) return Colors.primary;
      if (item.completed) return Colors.secondary;
      return Colors.text.tertiary;
    };

    return (
      <View key={item.id} style={styles.breadcrumbContainer}>
        <TouchableOpacity
          style={[
            styles.breadcrumb,
            isCurrent && styles.breadcrumbCurrent,
            item.completed && styles.breadcrumbCompleted,
            compact && styles.breadcrumbCompact,
          ]}
          onPress={() => handleBreadcrumbPress(item, index)}
          disabled={isCurrent || !item.url}
          activeOpacity={0.7}
        >
          {/* Icon */}
          {!compact && (
            <View style={[styles.iconContainer, { backgroundColor: getIconColor() + '15' }]}>
              <Ionicons
                name={getIcon()}
                size={compact ? 12 : 14}
                color={getIconColor()}
              />
            </View>
          )}

          {/* Title */}
          <View style={styles.textContainer}>
            <Text
              style={[
                styles.breadcrumbTitle,
                isCurrent && styles.breadcrumbTitleCurrent,
                item.completed && styles.breadcrumbTitleCompleted,
                compact && styles.breadcrumbTitleCompact,
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>

            {/* Progress indicator */}
            {showProgress && !compact && item.completed && (
              <View style={styles.progressIndicator}>
                <Ionicons name="checkmark-circle" size={10} color={Colors.secondary} />
              </View>
            )}
          </View>

          {/* Current indicator */}
          {isCurrent && (
            <View style={styles.currentIndicator}>
              <View style={styles.currentDot} />
            </View>
          )}
        </TouchableOpacity>

        {/* Separator */}
        {!isLast && (
          <View style={styles.separatorContainer}>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={Colors.text.tertiary}
            />
          </View>
        )}
      </View>
    );
  };

  if (displayItems.length === 0) {
    return null;
  }

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        {displayItems.map((item, index) => renderBreadcrumb(item, index))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  containerCompact: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
  },
  scrollContent: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  breadcrumbContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: 'transparent',
    minHeight: 32,
  },
  breadcrumbCompact: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
    minHeight: 24,
    backgroundColor: 'transparent',
  },
  breadcrumbCurrent: {
    backgroundColor: Colors.primaryLight + '30',
    borderColor: Colors.primary,
  },
  breadcrumbCompleted: {
    backgroundColor: Colors.secondaryLight + '20',
  },
  iconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  breadcrumbTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '500',
  },
  breadcrumbTitleCurrent: {
    color: Colors.primary,
    fontWeight: '600',
  },
  breadcrumbTitleCompleted: {
    color: Colors.secondary,
  },
  breadcrumbTitleCompact: {
    fontSize: Typography.body.fontSize.small - 2,
  },
  progressIndicator: {
    marginLeft: Spacing.xs,
  },
  currentIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  separatorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 32,
  },
});

export default TopicBreadcrumb;
