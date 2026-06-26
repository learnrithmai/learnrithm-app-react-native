/**
 * React Native Test Type Augmentations
 *
 * This file adds type definitions for React Native components and APIs
 * specifically for testing purposes.
 */

import { Animated as RNAnimated } from 'react-native';

declare module 'react-native' {
  namespace Animated {
    interface Value {
      _value: number;
      setValue(value: number): void;
      addListener(callback: (value: number) => void): string;
      removeListener(id: string): void;
      removeAllListeners(): void;
      stop(): void;
      reset(): void;
      detach(): void;
    }

    interface CompositeAnimation {
      start(): void;
      stop(): void;
      reset(): void;
    }
  }

  // Extend existing Animated interface
  export interface Animated {
    Value: typeof RNAnimated.Value;
    View: string;
    Text: string;
    Image: string;
    ScrollView: string;
    createAnimatedComponent<T>(component: T): T;
    timing(value: any, config?: any): CompositeAnimation;
    spring(value: any, config?: any): CompositeAnimation;
    decay(value: any, config?: any): CompositeAnimation;
    sequence(animations: CompositeAnimation[]): CompositeAnimation;
    parallel(animations: CompositeAnimation[]): CompositeAnimation;
    stagger(delay: number, animations: CompositeAnimation[]): CompositeAnimation;
    delay(time: number): CompositeAnimation;
    loop(animation: CompositeAnimation): CompositeAnimation;
    event(): any;
    interpolate(config: any): any;
  }
}
