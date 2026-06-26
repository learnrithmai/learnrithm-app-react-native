/**
 * Tests for useConfetti hook
 *
 * TDD approach: Tests written first, then implementation
 * Covers:
 * - Confetti initialization
 * - Particle creation
 * - Animation loop
 * - Start/stop/reset functionality
 * - Physics simulation
 * - Cleanup
 */

import { renderHook, act } from '@testing-library/react-native';
import { useConfetti } from '../useConfetti';

describe('useConfetti', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('initialization', () => {
    it('should initialize with default config', () => {
      const { result } = renderHook(() => useConfetti());

      expect(result.current.state).toBeDefined();
      expect(result.current.state.isActive).toBe(false);
      expect(result.current.state.particles).toEqual([]);
      expect(result.current.state.progress).toBe(0);
    });

    it('should initialize with custom config', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
        colors: ['#FF0000', '#00FF00'],
        duration: 2000,
      }));

      expect(result.current.state).toBeDefined();
      expect(result.current.state.isActive).toBe(false);
    });

    it('should provide control methods', () => {
      const { result } = renderHook(() => useConfetti());

      expect(result.current.startConfetti).toBeDefined();
      expect(result.current.stopConfetti).toBeDefined();
      expect(result.current.resetConfetti).toBeDefined();
    });

    it('should initialize with correct particle count', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 75,
      }));

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.particles.length).toBe(75);
    });
  });

  describe('startConfetti', () => {
    it('should start confetti animation', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.isActive).toBe(true);
      expect(result.current.state.particles.length).toBeGreaterThan(0);
    });

    it('should not start if already active', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
        result.current.startConfetti(); // Try to start again
      });

      expect(result.current.state.particles.length).toBe(50);
    });

    it('should create particles with correct count', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 100,
      }));

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.particles.length).toBe(100);
    });

    it('should create particles with properties', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 10,
        colors: ['#FF0000', '#00FF00', '#0000FF'],
      }));

      act(() => {
        result.current.startConfetti();
      });

      const firstParticle = result.current.state.particles[0];
      expect(firstParticle).toHaveProperty('x');
      expect(firstParticle).toHaveProperty('y');
      expect(firstParticle).toHaveProperty('vx');
      expect(firstParticle).toHaveProperty('vy');
      expect(firstParticle).toHaveProperty('rotation');
      expect(firstParticle).toHaveProperty('color');
      expect(firstParticle).toHaveProperty('size');
      expect(firstParticle).toHaveProperty('shape');
      expect(firstParticle).toHaveProperty('opacity');
    });

    it('should use custom colors when provided', () => {
      const customColors = ['#FF0000', '#00FF00'];
      const { result } = renderHook(() => useConfetti({
        colors: customColors,
        particleCount: 20,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const allColorsValid = particles.every(p =>
        customColors.includes(p.color)
      );

      expect(allColorsValid).toBe(true);
    });

    it('should use custom size range when provided', () => {
      const { result } = renderHook(() => useConfetti({
        minSize: 5,
        maxSize: 10,
        particleCount: 20,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const allSizesValid = particles.every(p =>
        p.size >= 5 && p.size <= 10
      );

      expect(allSizesValid).toBe(true);
    });

    it('should set start time reference', () => {
      const { result } = renderHook(() => useConfetti());

      const beforeStart = Date.now();

      act(() => {
        result.current.startConfetti();
      });

      const afterStart = Date.now();

      // Animation should have started
      expect(result.current.state.isActive).toBe(true);
    });
  });

  describe('stopConfetti', () => {
    it('should stop confetti animation', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.startConfetti();
        result.current.stopConfetti();
      });

      expect(result.current.state.isActive).toBe(false);
      expect(result.current.state.progress).toBe(1);
    });

    it('should handle stop when not active', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.stopConfetti();
      });

      expect(result.current.state.isActive).toBe(false);
    });

    it('should preserve particles when stopping', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
        result.current.stopConfetti();
      });

      expect(result.current.state.particles.length).toBe(50);
    });
  });

  describe('resetConfetti', () => {
    it('should reset confetti state', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.startConfetti();
        result.current.resetConfetti();
      });

      expect(result.current.state.isActive).toBe(false);
      expect(result.current.state.particles).toEqual([]);
      expect(result.current.state.progress).toBe(0);
    });

    it('should clear all particles', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 100,
      }));

      act(() => {
        result.current.startConfetti();
        result.current.resetConfetti();
      });

      expect(result.current.state.particles.length).toBe(0);
    });

    it('should be callable multiple times', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.resetConfetti();
        result.current.resetConfetti();
      });

      expect(result.current.state.particles).toEqual([]);
    });
  });

  describe('particle properties', () => {
    it('should create particles with valid shapes', () => {
      const validShapes = ['circle', 'square', 'triangle'];
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const allShapesValid = particles.every(p =>
        validShapes.includes(p.shape)
      );

      expect(allShapesValid).toBe(true);
    });

    it('should create particles with random velocities', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const velocities = particles.map(p => ({ vx: p.vx, vy: p.vy }));

      // Check that velocities have variety
      const uniqueVelocities = new Set(
        velocities.map(v => `${v.vx.toFixed(2)},${v.vy.toFixed(2)}`)
      );

      expect(uniqueVelocities.size).toBeGreaterThan(10);
    });

    it('should create particles with random rotations', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const uniqueRotations = new Set(
        particles.map(p => p.rotation.toFixed(2))
      );

      expect(uniqueRotations.size).toBeGreaterThan(10);
    });

    it('should create particles with rotation speeds', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 50,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const hasRotationSpeeds = particles.every(p =>
        typeof p.rotationSpeed === 'number'
      );

      expect(hasRotationSpeeds).toBe(true);
    });

    it('should initialize particles at origin', () => {
      const originX = 100;
      const originY = 100;
      const { result } = renderHook(() => useConfetti({
        originX,
        originY,
        particleCount: 20,
      }));

      act(() => {
        result.current.startConfetti();
      });

      const particles = result.current.state.particles;
      const allAtOrigin = particles.every(p =>
        p.x === originX && p.y === originY
      );

      expect(allAtOrigin).toBe(true);
    });
  });

  describe('animation loop', () => {
    it('should update particles during animation', () => {
      const { result } = renderHook(() => useConfetti({
        duration: 1000,
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
        jest.advanceTimersByTime(100);
      });

      const particles = result.current.state.particles;
      expect(particles.length).toBe(10);
    });

    it('should complete animation after duration', () => {
      const { result } = renderHook(() => useConfetti({
        duration: 1000,
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
        jest.advanceTimersByTime(1000);
      });

      expect(result.current.state.progress).toBe(1);
    });

    it('should update progress during animation', () => {
      const { result } = renderHook(() => useConfetti({
        duration: 1000,
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
        jest.advanceTimersByTime(500);
      });

      expect(result.current.state.progress).toBeGreaterThan(0);
      expect(result.current.state.progress).toBeLessThan(1);
    });
  });

  describe('cleanup', () => {
    it('should cleanup animation frame on unmount', () => {
      const { result, unmount } = renderHook(() => useConfetti());

      act(() => {
        result.current.startConfetti();
      });

      unmount();

      // Should not throw or cause issues
      expect(result.current.state).toBeDefined();
    });

    it('should cleanup animation frame on reset', () => {
      const { result } = renderHook(() => useConfetti());

      act(() => {
        result.current.startConfetti();
        result.current.resetConfetti();
      });

      expect(result.current.state.isActive).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('should handle empty particle count', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 0,
      }));

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.particles.length).toBe(0);
    });

    it('should handle very large particle count', () => {
      const { result } = renderHook(() => useConfetti({
        particleCount: 1000,
      }));

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.particles.length).toBe(1000);
    });

    it('should handle zero duration', () => {
      const { result } = renderHook(() => useConfetti({
        duration: 0,
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
        jest.advanceTimersByTime(50);
      });

      expect(result.current.state.progress).toBe(1);
    });

    it('should handle negative spread', () => {
      const { result } = renderHook(() => useConfetti({
        spread: -180,
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
      });

      expect(result.current.state.particles.length).toBe(10);
    });

    it('should handle empty colors array', () => {
      const { result } = renderHook(() => useConfetti({
        colors: [],
        particleCount: 10,
      }));

      act(() => {
        result.current.startConfetti();
      });

      // Should still create particles with default colors
      expect(result.current.state.particles.length).toBe(10);
    });
  });
});
