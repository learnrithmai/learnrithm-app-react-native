/**
 * Test Helper Functions
 *
 * Utility functions for React Native testing
 */

/**
 * Type-safe helper to access internal Animated.Value properties in tests
 */
export function getAnimatedValue(animated: any): number {
  return animated._value || 0;
}

/**
 * Type-safe helper to set Animated.Value in tests
 */
export function setAnimatedValue(animated: any, value: number): void {
  if (animated.setValue) {
    animated.setValue(value);
  }
}

/**
 * Mock Animated.Value for testing
 */
export class MockAnimatedValue {
  _value: number;
  _listeners: Array<(value: number) => void> = [];

  constructor(value: number = 0) {
    this._value = value;
  }

  setValue(value: number): void {
    this._value = value;
    this._listeners.forEach(listener => listener(value));
  }

  addListener(callback: (value: number) => void): string {
    this._listeners.push(callback);
    return `listener-${Math.random()}`;
  }

  removeListener(id: string): void {
    this._listeners = this._listeners.filter(() => false);
  }

  removeAllListeners(): void {
    this._listeners = [];
  }

  stop(): void {}
  reset(): void {}
  detach(): void {}
}

/**
 * Create mock animation result
 */
export function createMockAnimation() {
  return {
    start: jest.fn(),
    stop: jest.fn(),
    reset: jest.fn(),
  };
}

/**
 * Type-safe Animated helper for tests
 */
export const TestAnimated = {
  Value: MockAnimatedValue,
  createMockAnimation,
  getAnimatedValue,
  setAnimatedValue,
};