/**
 * Tooltip Types
 *
 * Type definitions for the tooltip system.
 */

export type TooltipPosition = 'top' | 'bottom' | 'left' | 'right' | 'center';
export type TooltipAnimation = 'fade' | 'scale' | 'slide' | 'bounce';
export type TooltipVariant = 'default' | 'info' | 'warning' | 'error' | 'success';

export interface TooltipConfig {
  /** Position of the tooltip relative to the anchor element */
  position?: TooltipPosition;

  /** Animation type for tooltip appearance */
  animation?: TooltipAnimation;

  /** Visual style variant */
  variant?: TooltipVariant;

  /** Delay before showing tooltip (ms) */
  showDelay?: number;

  /** Delay before hiding tooltip (ms) */
  hideDelay?: number;

  /** Maximum width of tooltip */
  maxWidth?: number;

  /** Whether to show an arrow pointing to the anchor */
  showArrow?: boolean;

  /** Whether tooltip should be dismissable */
  dismissable?: boolean;

  /** Z-index for tooltip overlay */
  zIndex?: number;

  /** Offset from anchor element */
  offset?: number;

  /** Custom border radius */
  borderRadius?: number;
}

export interface TooltipProps {
  /** Content to display inside the tooltip */
  content: React.ReactNode;

  /** Configuration options */
  config?: TooltipConfig;

  /** Whether tooltip is disabled */
  disabled?: boolean;

  /** Callback when tooltip is shown */
  onShow?: () => void;

  /** Callback when tooltip is hidden */
  onHide?: () => void;

  /** Accessibility label */
  accessibilityLabel?: string;

  /** Accessibility hint */
  accessibilityHint?: string;
}

export interface TooltipState {
  visible: boolean;
  position: { x: number; y: number };
  anchorLayout: { x: number; y: number; width: number; height: number } | null;
}

export const DEFAULT_TOOLTIP_CONFIG: TooltipConfig = {
  position: 'top',
  animation: 'fade',
  variant: 'default',
  showDelay: 200,
  hideDelay: 100,
  maxWidth: 250,
  showArrow: true,
  dismissable: true,
  zIndex: 1000,
  offset: 8,
  borderRadius: 12,
};