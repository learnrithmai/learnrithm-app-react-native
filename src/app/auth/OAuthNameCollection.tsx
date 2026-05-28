/**
 * OAuth Name Collection Screen
 *
 * Shows when Apple/Google OAuth doesn't provide a name.
 * User types their name, then we update their profile.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';

interface OAuthNameCollectionProps {
  source: 'apple' | 'google';
  name?: string | null;
  email?: string | null;
  userId?: string;
}

export default function OAuthNameCollection() {
  const insets = useSafeAreaInsets();
  const { updateUser } = useAuth();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const params = useLocalSearchParams();
  const [name, setName] = useState('');
  const [source, setSource] = useState<'apple' | 'google'>('google');
  const [isButtonDisabled, setIsButtonDisabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showXPFloat, setShowXPFloat] = useState(false);

  // Animation values
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // Trigger animations on mount
  useEffect(() => {
    scale.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });
    opacity.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  // Check if we have route params
  useEffect(() => {
    console.log('[OAuth Name Collection] Params:', params);
    setSource((params.source as 'apple' | 'google') || 'google');
    if (params.name && params.name !== 'Student') {
      setName(params.name as string);
      setIsButtonDisabled((params.name as string).length < 2);
    }
  }, [params]);

  useEffect(() => {
    setIsButtonDisabled(name.length < 2);
  }, [name]);

  const triggerXPFloat = () => {
    setShowXPFloat(true);

    setTimeout(() => {
      setShowXPFloat(false);
    }, 1500);
  };

  const handleContinue = async () => {
    if (name.length < 2) return;

    setIsSaving(true);

    try {
      // Update user profile with the name (local update only)
      await updateUser({ name });

      triggerXPFloat();

      // Navigate to course ready screen after a short delay
      setTimeout(() => {
        router.replace('/onboarding/Screen10_CourseReady');
      }, 500);
    } catch (error) {
      console.error('[OAuth Name Collection] Error updating user:', error);
      setIsSaving(false);
    }
  };

  const getSourceTitle = () => {
    return source === 'apple' ? 'Apple' : 'Google';
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* XP Float Animation */}
        {showXPFloat && (
          <View style={styles.xpFloatContainer}>
            <Animated.Text style={styles.xpFloatText}>
              ✨ Profile Updated!
            </Animated.Text>
          </View>
        )}

        {/* Header */}
        <Animated.View
          entering={FadeInUp.duration(400)}
          style={styles.header}
        >
          <View style={styles.logoContainer}>
            {source === 'apple' ? (
              <Ionicons name="logo-apple" size={40} color={Colors.text.primary} />
            ) : (
              <Ionicons name="logo-google" size={40} color={Colors.text.primary} />
            )}
          </View>
          <Text style={styles.title}>
            What's your name?
          </Text>
          <Text style={styles.subtitle}>
            Your {gamifiedData.subject || 'course'} journey is about to begin
          </Text>
        </Animated.View>

        {/* Name Input */}
        <Animated.View
          entering={FadeInUp.duration(400).delay(200)}
          style={styles.inputContainer}
        >
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter your name"
            placeholderTextColor={Colors.text.tertiary}
            selectionColor={Colors.primary}
            autoCapitalize="words"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleContinue}
            accessibilityLabel="Name input"
            accessibilityHint="Enter your name so we can personalize your experience"
          />
        </Animated.View>

        {/* Info Box */}
        <Animated.View
          entering={FadeInUp.duration(400).delay(300)}
          style={styles.infoBox}
        >
          <Text style={styles.infoEmoji}>💡</Text>
          <Text style={styles.infoText}>
            Your {getSourceTitle()} account is linked, but we need your name to complete your profile.
          </Text>
        </Animated.View>

        {/* Continue Button */}
        <Animated.View
          entering={FadeInUp.duration(400).delay(400)}
          style={styles.buttonContainer}
        >
          <TouchableOpacity
            style={[
              styles.continueButton,
              isButtonDisabled && styles.continueButtonDisabled,
              isSaving && styles.continueButtonSaving,
            ]}
            onPress={handleContinue}
            activeOpacity={0.8}
            disabled={isButtonDisabled || isSaving}
            accessibilityLabel="Continue to dashboard"
            accessibilityRole="button"
            accessibilityState={{ disabled: isButtonDisabled || isSaving }}
          >
            {isSaving ? (
              <ActivityIndicator color={Colors.background.secondary} size="small" />
            ) : (
              <>
                <Text style={styles.continueButtonText}>
                  Continue
                </Text>
                <Text style={styles.continueButtonArrow}>→</Text>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  xpFloatContainer: {
    position: 'absolute',
    top: 20,
    right: 20,
  },
  xpFloatText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: Colors.secondary,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 34,
  },
  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
    lineHeight: 24,
  },
  inputContainer: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
    textAlign: 'center',
    minHeight: 60,
  },
  infoBox: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  infoEmoji: {
    fontSize: 24,
    marginRight: Spacing.md,
    lineHeight: 32,
  },
  infoText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    flex: 1,
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
  },
  continueButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    flexDirection: 'row',
    gap: Spacing.sm,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonDisabled: {
    backgroundColor: Colors.ui.divider,
  },
  continueButtonSaving: {
    backgroundColor: Colors.primaryDark,
  },
  continueButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  continueButtonArrow: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 20,
    color: Colors.background.secondary,
    fontWeight: '700',
  },
});