/**
 * useTooltip Hook Tests
 *
 * Testing suite for the tooltip positioning and state management hook.
 */

import { renderHook, act } from '@testing-library/react-native';
import { useTooltip } from '../useTooltip';
import type { TooltipConfig } from '@/types/tooltip';

describe('useTooltip Hook', () => {
  it('initializes with correct default state', () => {
    const { result } = renderHook(() => useTooltip());

    expect(result.current.state.visible).toBe(false);
    expect(result.current.state.position).toEqual({ x: 0, y: 0 });
    expect(result.current.state.anchorLayout).toBeNull();
  });

  it('shows tooltip with anchor layout', () => {
    const { result } = renderHook(() => useTooltip());

    const anchorLayout = { x: 100, y: 100, width: 50, height: 50 };

    act(() => {
      result.current.show(anchorLayout);
    });

    expect(result.current.state.anchorLayout).toEqual(anchorLayout);
    // Position should be calculated based on anchor
    expect(result.current.state.visible).toBe(true);
  });

  it('hides tooltip', () => {
    const { result } = renderHook(() => useTooltip());

    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
    });

    expect(result.current.state.visible).toBe(true);

    act(() => {
      result.current.hide();
    });

    expect(result.current.state.visible).toBe(false);
  });

  it('handles anchor layout changes', () => {
    const { result } = renderHook(() => useTooltip());

    const event = {
      nativeEvent: {
        layout: { x: 50, y: 50, width: 100, height: 40 },
      },
    };

    act(() => {
      result.current.handleAnchorLayout(event);
    });

    expect(result.current.state.anchorLayout).toEqual({
      x: 50,
      y: 50,
      width: 100,
      height: 40,
    });
  });

  it('updates position on layout change when visible', () => {
    const { result } = renderHook(() => useTooltip({
      config: { position: 'bottom' },
    }));

    // First show the tooltip
    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
    });

    expect(result.current.state.visible).toBe(true);

    // Then update layout
    const event = {
      nativeEvent: {
        layout: { x: 200, y: 200, width: 60, height: 60 },
      },
    };

    act(() => {
      result.current.handleAnchorLayout(event);
    });

    // Position should be recalculated
    expect(result.current.state.anchorLayout).toEqual({
      x: 200,
      y: 200,
      width: 60,
      height: 60,
    });
    expect(result.current.state.visible).toBe(true);
  });

  it('respects show delay', () => {
    jest.useFakeTimers();

    const { result } = renderHook(() =>
      useTooltip({ config: { showDelay: 500 } })
    );

    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
    });

    // Should not be visible immediately
    expect(result.current.state.visible).toBe(false);

    // Fast-forward past delay
    act(() => {
      jest.advanceTimersByTime(500);
    });

    expect(result.current.state.visible).toBe(true);

    jest.useRealTimers();
  });

  it('respects hide delay', () => {
    jest.useFakeTimers();

    const { result } = renderHook(() =>
      useTooltip({ config: { hideDelay: 300 } })
    );

    // Show tooltip first
    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
      jest.advanceTimersByTime(200); // Past show delay
    });

    expect(result.current.state.visible).toBe(true);

    // Hide tooltip
    act(() => {
      result.current.hide();
    });

    // Should still be visible during delay
    expect(result.current.state.visible).toBe(true);

    // Fast-forward past delay
    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(result.current.state.visible).toBe(false);

    jest.useRealTimers();
  });

  it('calls onShow callback', () => {
    jest.useFakeTimers();

    const onShow = jest.fn();
    const { result } = renderHook(() =>
      useTooltip({ config: { showDelay: 0 }, onShow })
    );

    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
      jest.advanceTimersByTime(0);
    });

    expect(onShow).toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('calls onHide callback', () => {
    jest.useFakeTimers();

    const onHide = jest.fn();
    const { result } = renderHook(() =>
      useTooltip({ config: { hideDelay: 0 }, onHide })
    );

    // Show first
    act(() => {
      result.current.show({ x: 100, y: 100, width: 50, height: 50 });
      jest.advanceTimersByTime(0);
    });

    // Then hide
    act(() => {
      result.current.hide();
      jest.advanceTimersByTime(0);
    });

    expect(onHide).toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('updates position for different positions', () => {
    const { result } = renderHook(() => useTooltip());

    const anchorLayout = { x: 100, y: 100, width: 50, height: 50 };

    act(() => {
      result.current.show(anchorLayout);
    });

    // Test different positions
    const positions = ['top', 'bottom', 'left', 'right', 'center'] as const;

    positions.forEach((position) => {
      const updatedPosition = result.current.updatePosition(position);
      expect(updatedPosition).toHaveProperty('x');
      expect(updatedPosition).toHaveProperty('y');
      expect(typeof updatedPosition.x).toBe('number');
      expect(typeof updatedPosition.y).toBe('number');
    });
  });

  it('keeps tooltip within screen bounds', () => {
    const { result } = renderHook(() => useTooltip());

    // Position anchor near right edge
    const anchorLayout = { x: 350, y: 100, width: 50, height: 50 };

    act(() => {
      result.current.show(anchorLayout);
    });

    const position = result.current.state.position;

    // Position should be adjusted to stay on screen
    // (assuming typical screen width of 375-400px)
    expect(position.x).toBeLessThan(400);
  });
});