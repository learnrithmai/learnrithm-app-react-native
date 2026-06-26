/**
 * useTooltip Hook
 *
 * Custom hook for managing tooltip state and positioning logic.
 */

import { useState, useCallback, useRef } from 'react';
import {
  Dimensions,
  Platform,
  StatusBar,
  type LayoutChangeEvent,
  type measureInWindow,
} from 'react-native';
import type { TooltipState, TooltipPosition, TooltipConfig } from '@/types/tooltip';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface UseTooltipOptions {
  config?: TooltipConfig;
  onShow?: () => void;
  onHide?: () => void;
}

interface UseTooltipReturn {
  state: TooltipState;
  show: (anchorLayout?: { x: number; y: number; width: number; height: number }) => void;
  hide: () => void;
  handleAnchorLayout: (event: LayoutChangeEvent) => void;
  updatePosition: (position: TooltipPosition) => { x: number; y: number };
}

export const useTooltip = (options: UseTooltipOptions = {}): UseTooltipReturn => {
  const { config, onShow, onHide } = options;

  const [state, setState] = useState<TooltipState>({
    visible: false,
    position: { x: 0, y: 0 },
    anchorLayout: null,
  });

  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const showTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Calculate tooltip position based on anchor layout and desired position
   */
  const calculatePosition = useCallback(
    (
      anchorLayout: { x: number; y: number; width: number; height: number },
      tooltipPosition: TooltipPosition
    ): { x: number; y: number } => {
      const { position: configPosition = 'top', offset = 8 } = config || {};
      const position = tooltipPosition || configPosition;
      const statusBarHeight = Platform.select({
        ios: StatusBar.currentHeight || 44,
        android: StatusBar.currentHeight || 24,
        default: 0,
      });

      const tooltipWidth = 200; // Estimated tooltip width
      const tooltipHeight = 50; // Estimated tooltip height

      let x = 0;
      let y = 0;

      switch (position) {
        case 'top':
          // Center above anchor
          x = anchorLayout.x + anchorLayout.width / 2 - tooltipWidth / 2;
          y = anchorLayout.y - tooltipHeight - offset;
          break;

        case 'bottom':
          // Center below anchor
          x = anchorLayout.x + anchorLayout.width / 2 - tooltipWidth / 2;
          y = anchorLayout.y + anchorLayout.height + offset;
          break;

        case 'left':
          // Center to the left of anchor
          x = anchorLayout.x - tooltipWidth - offset;
          y = anchorLayout.y + anchorLayout.height / 2 - tooltipHeight / 2;
          break;

        case 'right':
          // Center to the right of anchor
          x = anchorLayout.x + anchorLayout.width + offset;
          y = anchorLayout.y + anchorLayout.height / 2 - tooltipHeight / 2;
          break;

        case 'center':
          // Center of screen
          x = SCREEN_WIDTH / 2 - tooltipWidth / 2;
          y = SCREEN_HEIGHT / 2 - tooltipHeight / 2;
          break;

        default:
          x = anchorLayout.x;
          y = anchorLayout.y - tooltipHeight - offset;
      }

      // Ensure tooltip stays within screen bounds
      x = Math.max(8, Math.min(x, SCREEN_WIDTH - tooltipWidth - 8));
      y = Math.max(
        statusBarHeight + 8,
        Math.min(y, SCREEN_HEIGHT - tooltipHeight - 8)
      );

      return { x, y };
    },
    [config]
  );

  /**
   * Update tooltip position for a specific position type
   */
  const updatePosition = useCallback(
    (position: TooltipPosition): { x: number; y: number } => {
      if (!state.anchorLayout) {
        return { x: 0, y: 0 };
      }

      return calculatePosition(state.anchorLayout, position);
    },
    [state.anchorLayout, calculatePosition]
  );

  /**
   * Show the tooltip
   */
  const show = useCallback(
    (anchorLayout?: { x: number; y: number; width: number; height: number }) => {
      // Clear any existing timeouts
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }

      const showDelay = config?.showDelay || 200;

      showTimeoutRef.current = setTimeout(() => {
        if (anchorLayout) {
          const position = calculatePosition(anchorLayout, config?.position || 'top');

          setState({
            visible: true,
            position,
            anchorLayout,
          });

          onShow?.();
        } else if (state.anchorLayout) {
          const position = calculatePosition(state.anchorLayout, config?.position || 'top');

          setState((prevState) => ({
            ...prevState,
            visible: true,
            position,
          }));

          onShow?.();
        }
      }, showDelay);
    },
    [config, state.anchorLayout, calculatePosition, onShow]
  );

  /**
   * Hide the tooltip
   */
  const hide = useCallback(() => {
    // Clear any existing timeouts
    if (showTimeoutRef.current) {
      clearTimeout(showTimeoutRef.current);
      showTimeoutRef.current = null;
    }

    const hideDelay = config?.hideDelay || 100;

    hideTimeoutRef.current = setTimeout(() => {
      setState((prevState) => ({
        ...prevState,
        visible: false,
      }));

      onHide?.();
    }, hideDelay);
  }, [config, onHide]);

  /**
   * Handle anchor element layout changes
   */
  const handleAnchorLayout = useCallback((event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;

    setState((prevState) => ({
      ...prevState,
      anchorLayout: { x, y, width, height },
    }));

    // If tooltip is already visible, update its position
    if (state.visible) {
      const position = calculatePosition({ x, y, width, height }, config?.position || 'top');
      setState((prevState) => ({
        ...prevState,
        position,
      }));
    }
  }, []);

  return {
    state,
    show,
    hide,
    handleAnchorLayout,
    updatePosition,
  };
};