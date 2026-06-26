/**
 * Confetti Animation Hook
 *
 * Provides confetti animation functionality for quiz completion celebrations:
 * - Particle system with physics simulation
 * - Canvas-based rendering for performance
 * - Customizable colors, shapes, and behavior
 * - Auto-cleanup after animation completes
 *
 * Optimized for React Native with Canvas API
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { Dimensions } from 'react-native';

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  size: number;
  shape: 'circle' | 'square' | 'triangle';
  opacity: number;
  gravity: number;
  friction: number;
}

export interface ConfettiConfig {
  particleCount?: number;
  colors?: string[];
  minSize?: number;
  maxSize?: number;
  duration?: number;
  gravity?: number;
  friction?: number;
  spread?: number;
  originX?: number;
  originY?: number;
}

export interface ConfettiState {
  isActive: boolean;
  particles: ConfettiParticle[];
  progress: number;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

const DEFAULT_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
  '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  '#F8B739', '#52B788', '#EF476F', '#FFD166'
];

export function useConfetti(config: ConfettiConfig = {}) {
  const {
    particleCount = 100,
    colors = DEFAULT_COLORS,
    minSize = 8,
    maxSize = 16,
    duration = 3000,
    gravity = 0.3,
    friction = 0.99,
    spread = 360,
    originX = SCREEN_WIDTH / 2,
    originY = SCREEN_HEIGHT / 3,
  } = config;

  const [state, setState] = useState<ConfettiState>({
    isActive: false,
    particles: [],
    progress: 0,
  });

  const animationFrameRef = useRef<number | undefined>(undefined);
  const startTimeRef = useRef<number | undefined>(undefined);

  /**
   * Create a single confetti particle
   */
  const createParticle = useCallback((): ConfettiParticle => {
    const angle = (Math.random() - 0.5) * (spread * Math.PI / 180);
    const velocity = 10 + Math.random() * 15;
    const size = minSize + Math.random() * (maxSize - minSize);
    const shapes: Array<'circle' | 'square' | 'triangle'> = ['circle', 'square', 'triangle'];

    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 10,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      size,
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      opacity: 1,
      gravity,
      friction,
    };
  }, [originX, originY, colors, minSize, maxSize, spread, gravity, friction]);

  /**
   * Initialize confetti particles
   */
  const initializeParticles = useCallback(() => {
    const particles: ConfettiParticle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push(createParticle());
    }
    return particles;
  }, [particleCount, createParticle]);

  /**
   * Update particle physics
   */
  const updateParticle = useCallback((particle: ConfettiParticle, deltaTime: number): ConfettiParticle => {
    // Apply velocity
    let newX = particle.x + particle.vx * deltaTime;
    let newY = particle.y + particle.vy * deltaTime;

    // Apply gravity
    particle.vy += particle.gravity * deltaTime;

    // Apply friction
    particle.vx *= particle.friction;
    particle.vy *= particle.friction;

    // Update rotation
    particle.rotation += particle.rotationSpeed * deltaTime;

    // Fade out near end of animation
    const timeAlive = (Date.now() - (startTimeRef.current || 0)) / duration;
    if (timeAlive > 0.7) {
      particle.opacity = 1 - ((timeAlive - 0.7) / 0.3);
    }

    return {
      ...particle,
      x: newX,
      y: newY,
      rotation: particle.rotation,
      opacity: Math.max(0, particle.opacity),
    };
  }, [duration, gravity, friction]);

  /**
   * Animation loop
   */
  const animate = useCallback(() => {
    const currentTime = Date.now();
    const elapsedTime = currentTime - (startTimeRef.current || currentTime);
    const progress = Math.min(elapsedTime / duration, 1);
    const deltaTime = 16.67; // Approximate 60fps

    setState(prevState => {
      const updatedParticles = prevState.particles.map(particle =>
        updateParticle(particle, deltaTime)
      );

      return {
        ...prevState,
        particles: updatedParticles,
        progress,
      };
    });

    if (progress < 1) {
      animationFrameRef.current = requestAnimationFrame(animate);
    } else {
      setState(prevState => ({
        ...prevState,
        isActive: false,
      }));
    }
  }, [duration, updateParticle]);

  /**
   * Start confetti animation
   */
  const startConfetti = useCallback(() => {
    if (state.isActive) return;

    const particles = initializeParticles();
    startTimeRef.current = Date.now();

    setState({
      isActive: true,
      particles,
      progress: 0,
    });

    animationFrameRef.current = requestAnimationFrame(animate);
  }, [state.isActive, initializeParticles, animate]);

  /**
   * Stop confetti animation
   */
  const stopConfetti = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setState(prevState => ({
      ...prevState,
      isActive: false,
      progress: 1,
    }));
  }, []);

  /**
   * Reset confetti state
   */
  const resetConfetti = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setState({
      isActive: false,
      particles: [],
      progress: 0,
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    state,
    startConfetti,
    stopConfetti,
    resetConfetti,
  };
}
