/**
 * Onboarding Success Screen
 *
 * Celebrates successful account creation with particle burst animation.
 *
 * Editorial Learning Aesthetic:
 * - Celebratory and memorable
 * - Particle burst animation
 * - Sophisticated typography
 * - Warm, welcoming atmosphere
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Animated,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
 Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import Logo from '@/components/Logo';

interface Particle {
  x: number;
  y: number;
  color: string;
  size: number;
  anim: Animated.ValueXY;
  opacity: Animated.Value;
}

export default function OnboardingSuccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useOnboarding();
  const { register } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);

  const particlesRef = useRef<Particle[]>([]);
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslate = useRef(new Animated.Value(30)).current;

  // Create particles for burst animation
  useEffect(() => {
    const particles: Particle[] = Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2;
      const distance = 80 + Math.random() * 60;
      return {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        color: i % 3 === 0 ? Colors.primary : i % 3 === 1 ? Colors.primaryLight : Colors.secondary,
        size: 6 + Math.random() * 6,
        anim: new Animated.ValueXY({ x: 0, y: 0 }),
        opacity: new Animated.Value(1),
      };
    });

    particlesRef.current = particles;

    // Trigger particle burst
    const animations = particles.map((particle) => {
      const sequence = Animated.sequence([
        Animated.parallel([
          Animated.timing(particle.anim, {
            toValue: { x: particle.x, y: particle.y },
            duration: 800 + Math.random() * 400,
            useNativeDriver: true,
          }),
          Animated.timing(particle.opacity, {
            toValue: 0,
            duration: 300,
            delay: 500,
            useNativeDriver: true,
          }),
        ]),
      ]);

      return Animated.sequence([
        Animated.delay(100),
        sequence,
      ]);
    });

    // Animate content
    const contentAnimation = Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 600,
        delay: 400,
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslate, {
        toValue: 0,
        duration: 600,
        delay: 400,
        useNativeDriver: true,
      }),
    ]);

    Animated.parallel([...animations, contentAnimation]).start();
  }, []);

  const handleStartLearning = async () => {
    if (isRegistering) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      setIsRegistering(true);

      // Call the real registration API
      const parsedAge = state.age ? parseInt(state.age, 10) : undefined;

      // Map auth method to backend expected values
      const authMethodMap: Record<string, 'normal' | 'google' | 'apple' | 'facebook' | 'instagram' | 'twitter'> = {
        'email': 'normal',
        'apple': 'apple',
        'google': 'google',
        'facebook': 'facebook',
        'instagram': 'instagram',
        'twitter': 'twitter',
      };

      const registrationData = {
        name: state.name,
        email: state.email,
        password: state.password,
        country: state.country?.name || undefined, // Send country name, not code
        method: authMethodMap[state.authMethod] ?? 'normal',
        howDidYouFindUs: state.howDidYouHear || undefined,
        whoAreYou: state.whoAreYou || undefined,
        age: isNaN(parsedAge) ? undefined : parsedAge, // Only send valid numbers
        privacyPolicy: true, // Assuming this was agreed to during signup
        referralCode: state.referralCode || undefined,
      };


      await register(registrationData);

      // Navigate to dashboard after successful registration
      // This screen is a celebration screen after onboarding is complete
      router.replace('/dashboard');
    } catch (error: any) {
      console.error('Registration error:', error);
      setIsRegistering(false);

      // Show error and allow retry
      Alert.alert(
        'Registration Failed',
        error.message || 'An error occurred during registration. Please try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => handleStartLearning() }
        ]
      );
    }
  };

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + Spacing.lg }]}>
      {/* Particle Container */}
      <View style={styles.particleContainer}>
        {particlesRef.current.map((particle, index) => (
          <Animated.View
            key={index}
            style={[
              {
                position: 'absolute',
                top: '30%',
                width: particle.size,
                height: particle.size,
                borderRadius: particle.size / 2,
                backgroundColor: particle.color,
              },
              {
                transform: [
                  { translateX: particle.anim.x },
                  { translateY: particle.anim.y },
                ],
                opacity: particle.opacity,
              },
            ]}
          />
        ))}
      </View>

      {/* Illustration Zone */}
      <Animated.View
        style={[
          styles.illustrationContainer,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <View style={styles.celebrationCircle}>
          {/* Large celebration circle */}
          <View style={[styles.circleOuter, { backgroundColor: Colors.primaryLight }]} />

          {/* Checkmark */}
          <View style={styles.checkmarkContainer}>
            <Text style={styles.checkmark}>✓</Text>
          </View>

          {/* Decorative elements - unexpected positioning */}
          <View style={[styles.decorDot, { backgroundColor: Colors.primary, transform: [{ rotate: '15deg' }] }]} />
          <View style={[styles.decorDot, { backgroundColor: Colors.warning, bottom: 20, left: 15, transform: [{ rotate: '-20deg' }] }]} />
          <View style={[styles.decorDot, { backgroundColor: Colors.secondary, top: 30, left: 25, transform: [{ rotate: '30deg' }] }]} />
        </View>
      </Animated.View>

      {/* Logo */}
      <Animated.View
        style={[
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <Logo size={40} variant="centered" showWordmark={false} />
      </Animated.View>

      {/* Content */}
      <Animated.View
        style={[
          styles.contentContainer,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <Text style={styles.title}>{copy.success.title}</Text>
        <Text style={styles.subtitle}>{copy.success.subtitle}</Text>

        {/* Welcome with name */}
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeText}>{copy.success.welcome}</Text>
          <Text style={styles.userName}>{state.name || 'Student'}</Text>
        </View>
      </Animated.View>

      {/* Spacer */}
      <View style={styles.spacer} />

      {/* CTA */}
      <Animated.View
        style={[
          styles.ctaContainer,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.buttonPrimary, isRegistering && styles.buttonDisabled]}
          onPress={handleStartLearning}
          activeOpacity={0.8}
          disabled={isRegistering}
          accessibilityLabel={copy.success.startLearning}
        >
          {isRegistering ? (
            <ActivityIndicator color={Colors.background.secondary} />
          ) : (
            <Text style={styles.buttonPrimaryText}>{copy.success.startLearning}</Text>
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xxxl,
  },

  particleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },

  illustrationContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xxxl,
  },

  celebrationCircle: {
    position: 'relative',
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },

  circleOuter: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    top: 10,
    left: 10,
  },

  checkmarkContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(26, 95, 159, 0.3)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
  },

  checkmark: {
    fontSize: 40,
    color: Colors.background.secondary,
    fontWeight: 'bold',
  },

  decorDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    zIndex: 1,
  },

  contentContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },

  welcomeContainer: {
    alignItems: 'center',
  },

  welcomeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },

  userName: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: Colors.primary,
  },

  spacer: {
    flex: 1,
  },

  ctaContainer: {
    marginBottom: Spacing.lg,
  },

  buttonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },

  buttonPrimaryText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonDisabled: {
    opacity: 0.6,
  },
});
