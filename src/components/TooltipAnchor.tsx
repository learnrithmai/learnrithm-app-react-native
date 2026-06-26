/**
 * TooltipAnchor Component
 *
 * A simpler anchor component that provides a button/trigger for tooltips.
 * Useful for icon buttons or text triggers that show tooltips on long press or hover.
 *
 * Usage:
 * ```tsx
 * <TooltipAnchor content="Helpful info">
 *   <Ionicons name="help-circle" size={24} />
 * </TooltipAnchor>
 * ```
 */

import React from 'react';
import { TouchableOpacity, View, StyleSheet, GestureResponderEvent } from 'react-native';
import { Tooltip } from './Tooltip';
import type { TooltipConfig } from '@/types/tooltip';

interface TooltipAnchorProps {
  /** Content to display in tooltip */
  content: React.ReactNode;

  /** Tooltip configuration */
  config?: TooltipConfig;

  /** Button press handler */
  onPress?: (event: GestureResponderEvent) => void;

  /** Button style */
  style?: any;

  /** Children to render as the trigger */
  children: React.ReactNode;

  /** Whether anchor is disabled */
  disabled?: boolean;
}

export const TooltipAnchor: React.FC<TooltipAnchorProps> = ({
  content,
  config,
  onPress,
  style,
  children,
  disabled = false,
}) => {
  return (
    <Tooltip content={content} config={config} disabled={disabled}>
      <TouchableOpacity
        onPress={onPress}
        style={[styles.anchor, style]}
        disabled={disabled}
        activeOpacity={0.7}
      >
        {children}
      </TouchableOpacity>
    </Tooltip>
  );
};

const styles = StyleSheet.create({
  anchor: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});