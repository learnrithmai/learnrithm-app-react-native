# Quiz Animation System Documentation

## Overview

The Quiz Animation System provides comprehensive, polished animations for the Learnrithm quiz experience. It includes smooth transitions, delightful micro-interactions, loading states, and feedback animations that enhance user engagement and provide clear visual feedback.

## Installation

The animation system is integrated into the existing codebase. No additional installation is required beyond the existing dependencies:

```json
{
  "react-native": "0.81.5",
  "react-native-reanimated": "~4.1.1",
  "expo-haptics": "~15.0.8"
}
```

## Core Components

### 1. Animation Utilities (`quizAnimations.ts`)

Central animation library providing:

- **Transition Animations**: Fade, slide, scale animations
- **Micro-interactions**: Button press, shake, pulse, bounce
- **Loading Animations**: Pulse, shimmer, progress bars
- **Feedback Animations**: Correct/incorrect feedback, celebrations
- **Streak Animations**: Pulsing badges, milestone celebrations

### 2. Animated Components (`AnimatedQuizComponents.tsx`)

Pre-built animated components:

- `AnimatedButton`: Button with press animations and haptic feedback
- `AnimatedAnswerOption`: Answer option with entrance animations
- `AnimatedProgressBar`: Smooth progress bar animation
- `AnimatedLoadingSpinner`: Custom loading spinner
- `AnimatedFeedbackOverlay`: Feedback overlay with smooth transitions

### 3. Loading Components (`QuizLoadingComponents.tsx`)

Specialized loading states:

- `SkeletonLoader`: Skeleton screen with shimmer effect
- `QuestionSkeleton`: Question-specific skeleton loader
- `ProgressIndicator`: Circular progress indicator
- `StepLoader`: Multi-step progress indicator
- `QuizGenerationLoader`: AI generation loading animation

### 4. Transition Animations (`transitionAnimations.ts`)

Screen and state transitions:

- Screen transitions (fade, slide, scale)
- Question transitions (slide out/in)
- Modal transitions (slide up/down)
- Navigation transitions (push/pop)

## Usage Examples

### Basic Animation Usage

```typescript
import { fadeIn, shake, pulse } from '@/utils/animations/quizAnimations';

// Fade in animation
const fadeValue = useRef(new Animated.Value(0)).current;
useEffect(() => {
  fadeIn(fadeValue, 1, 300).start();
}, []);

// Shake animation for wrong answers
const shakeValue = useRef(new Animated.Value(0)).current;
const triggerShake = () => {
  shake(shakeValue, 10, 200).start();
};
```

### Animated Button Component

```typescript
import { AnimatedButton } from '@/components/quiz/AnimatedQuizComponents';

<AnimatedButton
  title="Submit Answer"
  onPress={handleSubmit}
  variant="primary"
  size="large"
  hapticFeedback={true}
  hapticStyle="medium"
/>
```

### Animated Answer Options

```typescript
import { AnimatedAnswerOption } from '@/components/quiz/AnimatedQuizComponents';

{currentQuestion.options.map((option, index) => (
  <AnimatedAnswerOption
    key={index}
    option={option}
    index={index}
    isSelected={selectedAnswer === index}
    isCorrect={index === correctAnswer}
    showResult={showFeedback}
    onPress={() => handleAnswer(index)}
    disabled={answered}
  />
))}
```

### Loading States

```typescript
import { QuizGenerationLoader } from '@/components/quiz/QuizLoadingComponents';

<QuizGenerationLoader
  stage="Generating questions"
  progress={generationProgress}
/>
```

### Transition Animations

```typescript
import { questionSlideIn, questionSlideOut } from '@/utils/animations/transitionAnimations';

// Question transition
const { animation: slideOut } = questionSlideOut('right');
const { animation: slideIn } = questionSlideIn('left');

Animated.sequence([
  slideOut,
  slideIn
]).start();
```

## Animation Configuration

### Duration Presets

```typescript
ANIMATION_CONFIG.duration = {
  instant: 100,    // Instant feedback
  fast: 200,       // Quick transitions
  normal: 300,     // Standard animations
  slow: 500,       // Deliberate movements
  slower: 800,     // Gradual changes
  slowest: 1200    // Very slow animations
}
```

### Easing Functions

```typescript
ANIMATION_CONFIG.easing = {
  ease: 'ease',           // Smooth easing
  easeIn: 'ease-in',      // Accelerate
  easeOut: 'ease-out',    // Decelerate
  easeInOut: 'ease-in-out', // Accelerate then decelerate
  spring: 'spring',       // Spring physics
  bounce: 'bounce'        // Bounce effect
}
```

### Spring Physics

```typescript
ANIMATION_CONFIG.spring = {
  bounciness: 8,    // Bounce intensity (0-20)
  speed: 4,         // Animation speed (1-20)
  damping: 0.7,      // Oscillation damping (0-1)
  stiffness: 100,    // Spring stiffness (0-500)
  mass: 1           // Object mass (0-10)
}
```

## Haptic Feedback Integration

The animation system integrates with `expo-haptics` to provide tactile feedback:

```typescript
import * as Haptics from 'expo-haptics';

// Light impact for button presses
Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

// Success feedback for correct answers
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

// Error feedback for wrong answers
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
```

## Testing

The animation system includes comprehensive tests:

```bash
# Run animation tests
npm test -- quizAnimations

# Run with coverage
npm run test:coverage
```

### Test Categories

1. **Configuration Tests**: Verify animation presets
2. **Transition Tests**: Test transition animations
3. **Micro-interaction Tests**: Test user interaction animations
4. **Feedback Tests**: Test feedback animations
5. **Streak Tests**: Test gamification animations
6. **Loading Tests**: Test loading state animations
7. **Integration Tests**: Test animation sequences
8. **Performance Tests**: Test animation performance
9. **Edge Cases**: Test boundary conditions
10. **Accessibility**: Test reduced motion support

## Performance Optimization

### Native Driver Usage

All animations use `useNativeDriver: true` when possible for better performance:

```typescript
Animated.timing(value, {
  toValue: 1,
  duration: 300,
  useNativeDriver: true, // Runs on native thread
})
```

### Animation Cleanup

Properly clean up animations to prevent memory leaks:

```typescript
useEffect(() => {
  const animation = fadeIn(fadeValue, 1, 300);
  animation.start();

  return () => {
    animation.stop();
    fadeValue.stopAnimation();
  };
}, []);
```

### Reduced Motion Support

Respect user's reduced motion preferences:

```typescript
const reducedMotion = useReducedMotion();
const duration = reducedMotion ? 0 : 300;
```

## Best Practices

### 1. Animation Timing

- **Fast interactions**: 100-200ms (button presses)
- **Standard transitions**: 300-400ms (screen changes)
- **Loading states**: 500-1500ms (progress indicators)
- **Celebrations**: 600-1200ms (success animations)

### 2. Easing Selection

- **Natural movement**: `easeInOut`
- **Emphasis**: `spring` or `bounce`
- **Quick feedback**: `easeOut`
- **Loading**: `ease` or linear

### 3. Haptic Feedback

- **Light touch**: Button presses, selections
- **Medium impact**: Confirmations, state changes
- **Heavy impact**: Errors, warnings
- **Success**: Correct answers, completions
- **Warning**: Time limits, low streak
- **Error**: Wrong answers, failures

### 4. Accessibility

- Provide visual alternatives to motion
- Respect reduced motion preferences
- Maintain timing consistency
- Use animation for feedback, not decoration

## Integration Guide

### Step 1: Import Required Components

```typescript
import { AnimatedButton, AnimatedAnswerOption } from '@/components/quiz/AnimatedQuizComponents';
import { fadeIn, shake, pulse } from '@/utils/animations/quizAnimations';
import * as Haptics from 'expo-haptics';
```

### Step 2: Initialize Animation Values

```typescript
const fadeValue = useRef(new Animated.Value(0)).current;
const scaleValue = useRef(new Animated.Value(1)).current;
const shakeValue = useRef(new Animated.Value(0)).current;
```

### Step 3: Apply Animations

```typescript
useEffect(() => {
  fadeIn(fadeValue, 1, 300).start();
}, []);

const handlePress = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  pulse(scaleValue, 1, 200).start();
  onPress();
};
```

### Step 4: Clean Up

```typescript
useEffect(() => {
  return () => {
    fadeValue.stopAnimation();
    scaleValue.stopAnimation();
  };
}, []);
```

## Troubleshooting

### Common Issues

**Issue**: Animations not running
- **Solution**: Ensure `useNativeDriver: true` is set correctly
- **Solution**: Check that animation values are properly initialized

**Issue**: Animations feeling slow
- **Solution**: Reduce duration values
- **Solution**: Use spring animations instead of timing

**Issue**: Haptic feedback not working
- **Solution**: Check device compatibility
- **Solution**: Ensure proper permissions are set

**Issue**: Memory leaks
- **Solution**: Clean up animations in useEffect return
- **Solution**: Stop animations before component unmounts

## Future Enhancements

Planned improvements to the animation system:

1. **Parallax Effects**: Depth-based animations for 3D feel
2. **Particle Systems**: Confetti and celebration effects
3. **Gesture Animations**: Swipe and drag animations
4. **Morphing Transitions**: Smooth shape transformations
5. **Physics-based Animations**: Realistic physics simulations

## Contributing

When adding new animations:

1. Follow the existing naming conventions
2. Add comprehensive tests
3. Document performance implications
4. Include accessibility considerations
5. Provide usage examples

## License

This animation system is part of the Learnrithm application and follows the same licensing terms.