/**
 * Enhanced Quiz Animation Patch
 *
 * This file contains the enhanced answer option animations to be integrated
 * into the main quiz screen for smoother, more polished interactions.
 */

import React, { useRef, useEffect } from 'react';
import { TouchableOpacity, View, Text, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

interface AnimatedAnswerOptionProps {
  option: string;
  index: number;
  isSelected: boolean;
  showCorrect: boolean;
  showIncorrect: boolean;
  onPress: () => void;
  disabled: boolean;
  styles: any;
}

export const AnimatedAnswerOption: React.FC<AnimatedAnswerOptionProps> = ({
  option,
  index,
  isSelected,
  showCorrect,
  showIncorrect,
  onPress,
  disabled,
  styles,
}) => {
  const optionScale = useRef(new Animated.Value(1)).current;
  const optionFade = useRef(new Animated.Value(0)).current;
  const optionSlide = useRef(new Animated.Value(20)).current;
  const optionShake = useRef(new Animated.Value(0)).current;

  // Staggered entrance animation
  useEffect(() => {
    Animated.delay(index * 50).start(() => {
      Animated.parallel([
        Animated.timing(optionFade, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(optionScale, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(optionSlide, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, []);

  // Answer selection animation
  useEffect(() => {
    if (isSelected) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      Animated.sequence([
        Animated.timing(optionScale, {
          toValue: 0.95,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(optionScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isSelected]);

  // Shake animation for wrong answers
  useEffect(() => {
    if (showIncorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      Animated.sequence([
        Animated.timing(optionShake, {
          toValue: 10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(optionShake, {
          toValue: -10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(optionShake, {
          toValue: 5,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(optionShake, {
          toValue: -5,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(optionShake, {
          toValue: 0,
          duration: 50,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (showCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [showIncorrect, showCorrect]);

  return (
    <Animated.View
      style={{
        opacity: optionFade,
        transform: [
          { scale: optionScale },
          { translateY: optionSlide },
          { translateX: optionShake },
        ],
      }}
    >
      <TouchableOpacity
        style={[
          styles.answerOption,
          isSelected && styles.answerSelected,
          showCorrect && styles.answerCorrect,
          showIncorrect && styles.answerIncorrect,
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <View
          style={[
            styles.answerIndicator,
            isSelected && styles.answerIndicatorSelected,
            showCorrect && styles.answerIndicatorCorrect,
            showIncorrect && styles.answerIndicatorIncorrect,
          ]}
        >
          {showCorrect ? (
            <Animated.View>
              <Ionicons name="checkmark" size={20} color={Colors.background.secondary} />
            </Animated.View>
          ) : showIncorrect ? (
            <Animated.View>
              <Ionicons name="close" size={20} color={Colors.background.secondary} />
            </Animated.View>
          ) : (
            <Text style={styles.answerIndicatorText}>{String.fromCharCode(65 + index)}</Text>
          )}
        </View>
        <Text
          style={[
            styles.answerText,
            isSelected && styles.answerTextSelected,
            showCorrect && styles.answerTextCorrect,
            showIncorrect && styles.answerTextIncorrect,
          ]}
        >
          {option}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ============================================================================
// USAGE INSTRUCTIONS
// ============================================================================

/**
 * To integrate these enhanced animations into your quiz screen:
 *
 * 1. Import the component:
 *    import { AnimatedAnswerOption } from '@/utils/animations/quizAnimationPatch';
 *
 * 2. Replace the existing answer options map with:
 *    {currentQuestion.options.map((option, index) => {
 *      const isSelected = selectedAnswer === index;
 *      const isCorrectAnswer = index === currentQuestion.correctAnswer;
 *      const showCorrect = showFeedback && isCorrectAnswer;
 *      const showIncorrect = showFeedback && isSelected && !isCorrectAnswer;
 *
 *      return (
 *        <AnimatedAnswerOption
 *          key={index}
 *          option={option}
 *          index={index}
 *          isSelected={isSelected}
 *          showCorrect={showCorrect}
 *          showIncorrect={showIncorrect}
 *          onPress={() => handleAnswerSelect(index)}
 *          disabled={selectedAnswer !== null}
 *          styles={styles}
 *        />
 *      );
 *    })}
 *
 * 3. The animations include:
 *    - Staggered entrance animations
 *    - Button press feedback
 *    - Haptic feedback
 *    - Wrong answer shake
 *    - Success feedback
 *    - Smooth transitions
 */