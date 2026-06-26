/**
 * Quiz Confetti Component
 *
 * Renders confetti particles for quiz completion celebrations:
 * - Canvas-based rendering for optimal performance
 * - Physics-based particle movement
 * - Multiple shapes and colors
 * - Fade-out animation
 * - Auto-cleanup
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Canvas, Group, Path, Skia, useFont } from '@shopify/react-native-skia';
import { useConfetti, type ConfettiConfig } from '@/hooks/useConfetti';

interface QuizConfettiProps {
  config?: ConfettiConfig;
  autoStart?: boolean;
  onComplete?: () => void;
  testID?: string;
}

export function QuizConfetti({
  config = {},
  autoStart = true,
  onComplete,
  testID = 'quiz-confetti',
}: QuizConfettiProps) {
  const { state, startConfetti, resetConfetti } = useConfetti(config);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (autoStart && !hasStarted.current) {
      startConfetti();
      hasStarted.current = true;
    }

    if (state.progress >= 1 && onComplete) {
      onComplete();
    }

    return () => {
      resetConfetti();
    };
  }, [autoStart, state.progress, onComplete, startConfetti, resetConfetti]);

  if (!state.isActive && state.particles.length === 0) {
    return null;
  }

  return (
    <View style={styles.container} testID={testID} pointerEvents="none">
      <Canvas style={styles.canvas}>
        <Group>
          {state.particles.map((particle, index) => (
            <ConfettiParticle
              key={`particle-${index}`}
              particle={particle}
            />
          ))}
        </Group>
      </Canvas>
    </View>
  );
}

interface ConfettiParticleProps {
  particle: {
    x: number;
    y: number;
    rotation: number;
    color: string;
    size: number;
    shape: 'circle' | 'square' | 'triangle';
    opacity: number;
  };
}

function ConfettiParticle({ particle }: ConfettiParticleProps) {
  const { x, y, rotation, color, size, shape, opacity } = particle;

  const createShape = () => {
    const path = Skia.Path.Make();

    switch (shape) {
      case 'circle':
        path.addCircle(x, y, size / 2);
        break;
      case 'square':
        const halfSize = size / 2;
        path.addRect(
          Skia.XYWHRect(x - halfSize, y - halfSize, size, size)
        );
        break;
      case 'triangle':
        const triangleSize = size;
        path.moveTo(x, y - triangleSize / 2);
        path.lineTo(x + triangleSize / 2, y + triangleSize / 2);
        path.lineTo(x - triangleSize / 2, y + triangleSize / 2);
        path.close();
        break;
    }

    return path;
  };

  const path = createShape();

  return (
    <Path
      path={path}
      color={color}
      opacity={opacity}
      transform={[
        { rotate: rotation * (Math.PI / 180) },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
    zIndex: 1000,
  },
  canvas: {
    flex: 1,
  },
});
