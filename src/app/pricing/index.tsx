/**
 * Premium Pricing Page
 *
 * Regular page design with:
 * - Two prominent pricing options (Weekly & Monthly)
 * - Swipeable features section
 * - Child-friendly but premium design
 * - Clear upgrade CTAs
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import * as Haptics from 'expo-haptics';

// Pricing Plans
const pricingPlans = [
  {
    id: 'weekly',
    name: 'Weekly',
    period: 'week',
    price: 0,
    trialDays: 3,
    isPopular: false,
    color: Colors.primary,
  },
  {
    id: 'monthly',
    name: 'Monthly',
    period: 'month',
    price: 0,
    trialDays: 3,
    isPopular: true,
    color: Colors.secondary,
  },
];

// Premium Features for Swipeable Section
const premiumFeatures = [
  {
    icon: 'sparkles',
    title: 'Unlimited AI Conversations',
    description: 'Talk to AI as much as you want, anytime you need help',
    color: Colors.primary,
  },
  {
    icon: 'trophy',
    title: 'Advanced Quiz Analytics',
    description: 'See detailed performance data and track your progress',
    color: Colors.warning,
  },
  {
    icon: 'library',
    title: 'Unlimited Course Creation',
    description: 'Create as many courses as you need for all your subjects',
    color: Colors.secondary,
  },
  {
    icon: 'document-text',
    title: 'Priority AI Response',
    description: 'Get faster, more accurate answers from our AI',
    color: Colors.error,
  },
  {
    icon: 'download',
    title: '5GB File Upload',
    description: 'Upload large documents and files for AI analysis',
    color: Colors.text.secondary,
  },
  {
    icon: 'medal',
    title: 'Exclusive Achievements',
    description: 'Unlock special badges and rewards for premium users',
    color: Colors.primary,
  },
];

export default function Pricing() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handlePlanSelect = (plan: typeof pricingPlans[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    console.log('Starting trial for:', plan.name, 'plan');
    // Use router.replace instead of router.back to avoid navigation errors
    router.replace('/dashboard');
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Use router.replace instead of router.back to avoid navigation errors
    // This will navigate to dashboard and replace the current screen in the stack
    router.replace('/dashboard');
  };

  const renderFeatureCard = (feature: typeof premiumFeatures[0], index: number) => {
    const getLightColor = (color: string) => {
      const colorMap: { [key: string]: string } = {
        '#0E5F9F': '#EDF6FC',
        '#10B981': '#D1FAE5',
        '#F59E0B': '#FEF3C7',
        '#8B5CF6': '#EDE9FE',
        '#EC4899': '#FCE7F3',
      };
      return colorMap[color] || '#F3F4F6';
    };

    return (
      <View key={index} style={styles.featureCard}>
        <View style={[styles.featureIcon, { backgroundColor: getLightColor(feature.color) }]}>
          <Ionicons name={feature.icon as any} size={28} color={feature.color} />
        </View>
        <Text style={styles.featureTitle}>{feature.title}</Text>
        <Text style={styles.featureDescription}>{feature.description}</Text>
      </View>
    );
  };

  const renderPricingButton = (plan: typeof pricingPlans[0], index: number) => (
    <TouchableOpacity
      key={plan.id}
      style={[
        styles.pricingButton,
        plan.isPopular && styles.pricingButtonPopular,
      ]}
      onPress={() => handlePlanSelect(plan)}
      activeOpacity={0.8}
    >
      {plan.isPopular && (
        <View style={styles.popularBadge}>
          <Text style={styles.popularBadgeText}>POPULAR</Text>
        </View>
      )}

      <Text style={styles.planName}>{plan.name}</Text>

      <View style={styles.trialInfo}>
        <Ionicons name="gift" size={14} color={Colors.secondary} />
        <Text style={styles.trialText}>{plan.trialDays} Day Free Trial</Text>
      </View>

      <View style={styles.priceContainer}>
        <Text style={styles.freePrice}>$0</Text>
        <Text style={styles.crossedPrice}>
          ${plan.id === 'weekly' ? '4.99/week' : '14.99/month'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Ionicons name="diamond" size={32} color={Colors.secondary} />
          <Text style={styles.headerTitle}>Upgrade to Pro</Text>
          <Text style={styles.headerSubtitle}>
            Unlock your full learning potential
          </Text>
        </View>

        <View style={styles.headerSpacer} />
      </View>

      {/* Swipeable Features Section */}
      <Text style={styles.sectionTitle}>What You&apos;ll Get</Text>
      <FlatList
        data={premiumFeatures}
        renderItem={({ item, index }) => renderFeatureCard(item, index)}
        keyExtractor={(item, index) => `feature-${index}`}
        horizontal
        showsHorizontalScrollIndicator={true}
        contentContainerStyle={styles.featuresScroll}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
      />

      {/* Pricing Options */}
      <Text style={styles.sectionTitle}>Choose Your Plan</Text>

      <View style={styles.pricingButtons}>
        {pricingPlans.map((plan, index) => renderPricingButton(plan, index))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingBottom: Spacing.xl,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    marginBottom: Spacing.lg,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerContent: {
    flex: 1,
    alignItems: 'center',
  },

  headerTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  headerSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },

  headerSpacer: {
    width: 44,
  },

  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    marginTop: Spacing.xxl,
  },

  featuresScroll: {
    paddingHorizontal: Spacing.lg,
    paddingRight: Spacing.xl,
  },

  featureCard: {
    width: 260,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  featureIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },

  featureTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  featureDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  pricingButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
    marginTop: Spacing.xl,
  },

  pricingButton: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    position: 'relative',
    ...Shadows.small,
  },

  pricingButtonPopular: {
    borderColor: Colors.secondary,
    transform: [{ scale: 1.05 }],
    ...Shadows.medium,
  },

  popularBadge: {
    position: 'absolute',
    top: -10,
    left: '50%',
    marginLeft: -40,
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },

  popularBadgeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  planName: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },

  trialInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },

  trialText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    fontWeight: '600',
  },

  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },

  freePrice: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.secondary,
    fontWeight: '700',
  },

  crossedPrice: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.tertiary,
    textDecorationLine: 'line-through',
    fontWeight: '500',
  },

  spacer: {
    flex: 1,
    minHeight: 150,
  },

  bottomSpacer: {
    height: 250,
  },
});