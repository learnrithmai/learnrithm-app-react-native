/**
 * Quiz Theme UI Components
 *
 * Themeable UI components that respond to quiz theme customization
 * including themed buttons, cards, backgrounds, and text elements
 */

import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ImageBackground,
  LinearGradient,
} from 'react-native';
import { useQuizThemeHook } from '@/hooks/useQuizTheme';
import { QuizThemeColors, QuizThemeAppearance } from '@/types/quizTheme';
import { BlurView } from 'expo-blur';

interface QuizThemedButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'correct' | 'incorrect' | 'disabled';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

/**
 * Theme-aware button component for quiz interface
 */
export const QuizThemedButton: React.FC<QuizThemedButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  style,
  textStyle,
}) => {
  const { colors, appearance } = useQuizThemeHook();

  const buttonStyles = useMemo(() => {
    if (!colors || !appearance) return null;

    const sizeStyles = {
      small: { paddingVertical: 8, paddingHorizontal: 16, minHeight: 36 },
      medium: { paddingVertical: 12, paddingHorizontal: 24, minHeight: 48 },
      large: { paddingVertical: 16, paddingHorizontal: 32, minHeight: 56 },
    };

    const variantStyles = {
      primary: {
        backgroundColor: disabled ? colors.buttonDisabled : colors.buttonPrimary,
      },
      secondary: {
        backgroundColor: disabled ? colors.buttonDisabled : colors.buttonSecondary,
      },
      correct: {
        backgroundColor: disabled ? colors.buttonDisabled : colors.correct,
      },
      incorrect: {
        backgroundColor: disabled ? colors.buttonDisabled : colors.incorrect,
      },
      disabled: {
        backgroundColor: colors.buttonDisabled,
      },
    };

    const textVariantColors = {
      primary: colors.buttonPrimaryText,
      secondary: colors.buttonSecondaryText,
      correct: colors.textInverse,
      incorrect: colors.textInverse,
      disabled: colors.buttonDisabledText,
    };

    const borderRadius = appearance.borderRadius;
    const spacing = appearance.spacing;

    return {
      container: {
        ...sizeStyles[size],
        borderRadius: borderRadius.pill,
        ...variantStyles[variant],
        marginHorizontal: spacing.sm,
        shadowOpacity: appearance.shadows.enabled ? 0.2 : 0,
        shadowRadius: appearance.shadows.enabled ? 8 : 0,
        shadowOffset: { width: 0, height: appearance.shadows.enabled ? 4 : 0 },
        elevation: appearance.shadows.enabled ? 4 : 0,
      },
      text: {
        color: textVariantColors[variant],
        fontSize: appearance.typography.buttonFontSize,
        fontWeight: '700' as const,
        textAlign: 'center' as const,
      },
    };
  }, [colors, appearance, variant, size, disabled]);

  if (!buttonStyles) return null;

  return (
    <TouchableOpacity
      style={[buttonStyles.container, styles.button, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <Text style={[buttonStyles.text, textStyle]}>{title}</Text>
    </TouchableOpacity>
  );
};

interface QuizThemedCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'selected' | 'correct' | 'incorrect';
}

/**
 * Theme-aware card component for quiz content
 */
export const QuizThemedCard: React.FC<QuizThemedCardProps> = ({
  children,
  style,
  variant = 'default',
}) => {
  const { colors, appearance, background } = useQuizThemeHook();

  const cardStyles = useMemo(() => {
    if (!colors || !appearance) return null;

    const variantStyles = {
      default: {
        backgroundColor: colors.cardBackground,
        borderWidth: 0,
      },
      selected: {
        backgroundColor: colors.primaryLight,
        borderWidth: 2,
        borderColor: colors.primary,
      },
      correct: {
        backgroundColor: colors.secondaryLight || colors.correct,
        borderWidth: 2,
        borderColor: colors.correct,
      },
      incorrect: {
        backgroundColor: colors.incorrect,
        borderWidth: 2,
        borderColor: colors.incorrect,
      },
    };

    const borderRadius = appearance.borderRadius;
    const spacing = appearance.spacing;

    return {
      container: {
        ...variantStyles[variant],
        borderRadius: borderRadius.lg,
        padding: spacing.lg,
        marginVertical: spacing.sm,
        shadowOpacity: appearance.shadows.enabled ? 0.15 : 0,
        shadowRadius: appearance.shadows.enabled ? 12 : 0,
        shadowOffset: { width: 0, height: appearance.shadows.enabled ? 6 : 0 },
        elevation: appearance.shadows.enabled ? 6 : 0,
      },
    };
  }, [colors, appearance, variant]);

  if (!cardStyles) return null;

  return (
    <View style={[cardStyles.container, styles.card, style]}>
      {children}
    </View>
  );
};

interface QuizThemedBackgroundProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Theme-aware background component for quiz screens
 */
export const QuizThemedBackground: React.FC<QuizThemedBackgroundProps> = ({
  children,
  style,
}) => {
  const { colors, background } = useQuizThemeHook();

  const backgroundStyles = useMemo(() => {
    if (!colors) return null;

    if (background) {
      if (background.type === 'gradient' && background.gradientColors) {
        return {
          type: 'gradient',
          colors: background.gradientColors,
          opacity: background.opacity || 1,
        };
      } else if (background.type === 'image') {
        return {
          type: 'image',
          uri: background.value,
          opacity: background.opacity || 1,
          blur: background.blur || 0,
        };
      }
    }

    return {
      type: 'solid',
      color: colors.background,
    };
  }, [colors, background]);

  if (!backgroundStyles) return null;

  if (backgroundStyles.type === 'gradient') {
    return (
      <LinearGradient
        colors={backgroundStyles.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.background, style]}
      >
        {children}
      </LinearGradient>
    );
  }

  if (backgroundStyles.type === 'image') {
    return (
      <ImageBackground
        source={{ uri: backgroundStyles.uri }}
        style={[styles.background, style]}
        imageStyle={{ opacity: backgroundStyles.opacity }}
      >
        {backgroundStyles.blur > 0 ? (
          <BlurView intensity={backgroundStyles.blur} style={StyleSheet.absoluteFill}>
            {children}
          </BlurView>
        ) : (
          children
        )}
      </ImageBackground>
    );
  }

  return (
    <View style={[styles.background, { backgroundColor: backgroundStyles.color }, style]}>
      {children}
    </View>
  );
};

interface QuizThemedTextProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'inverse';
  size?: 'small' | 'medium' | 'large';
  style?: TextStyle;
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

/**
 * Theme-aware text component for quiz content
 */
export const QuizThemedText: React.FC<QuizThemedTextProps> = ({
  children,
  variant = 'primary',
  size = 'medium',
  style,
  weight = 'normal',
}) => {
  const { colors, appearance } = useQuizThemeHook();

  const textStyle = useMemo(() => {
    if (!colors || !appearance) return null;

    const variantColors = {
      primary: colors.textPrimary,
      secondary: colors.textSecondary,
      tertiary: colors.textTertiary,
      inverse: colors.textInverse,
    };

    const sizeStyles = {
      small: { fontSize: appearance.typography.answerFontSize - 2 },
      medium: { fontSize: appearance.typography.answerFontSize },
      large: { fontSize: appearance.typography.questionFontSize },
    };

    const weightStyles = {
      normal: '400' as const,
      medium: '500' as const,
      semibold: '600' as const,
      bold: '700' as const,
    };

    return {
      color: variantColors[variant],
      ...sizeStyles[size],
      fontWeight: weightStyles[weight],
    };
  }, [colors, appearance, variant, size, weight]);

  if (!textStyle) return null;

  return (
    <Text style={[textStyle, style]}>{children}</Text>
  );
};

interface QuizThemedProgressProps {
  progress: number; // 0-1
  style?: ViewStyle;
}

/**
 * Theme-aware progress bar for quiz completion
 */
export const QuizThemedProgress: React.FC<QuizThemedProgressProps> = ({
  progress,
  style,
}) => {
  const { colors, appearance } = useQuizThemeHook();

  const progressStyles = useMemo(() => {
    if (!colors || !appearance) return null;

    return {
      container: {
        height: 8,
        backgroundColor: colors.progressBar,
        borderRadius: appearance.borderRadius.pill,
        overflow: 'hidden' as const,
      },
      fill: {
        width: `${Math.max(0, Math.min(1, progress)) * 100}%`,
        height: '100%',
        backgroundColor: colors.progressBarFill,
        borderRadius: appearance.borderRadius.pill,
      },
    };
  }, [colors, appearance, progress]);

  if (!progressStyles) return null;

  return (
    <View style={[progressStyles.container, styles.progress, style]}>
      <View style={progressStyles.fill} />
    </View>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    overflow: 'hidden',
  },
  background: {
    flex: 1,
  },
  progress: {
    width: '100%',
  },
});