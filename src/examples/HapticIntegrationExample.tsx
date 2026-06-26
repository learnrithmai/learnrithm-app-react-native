/**
 * Haptic Feedback Integration Examples
 *
 * This file demonstrates how to integrate haptic feedback
 * into existing components and interactions
 */

import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import { HapticButton } from '@/components/HapticButton';
import { HapticCard } from '@/components/HapticCard';
import { HapticSettings } from '@/components/HapticSettings';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography } from '@/styles/theme';

export const HapticIntegrationExample: React.FC = () => {
  const {
    settings,
    triggerButtonPress,
    triggerCardPress,
    triggerToggle,
    triggerSuccess,
    triggerWarning,
    triggerError,
    triggerAchievement,
    triggerTabChange,
    triggerRefresh,
    triggerDelete,
  } = useHapticFeedback();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Basic Interactions</Text>

        <View style={styles.buttonGroup}>
          <HapticButton
            title="Button Press (Light)"
            onPress={async () => {
              console.log('Button pressed');
            }}
            intensity="light"
            buttonType="primary"
            fullWidth
          />

          <HapticButton
            title="Button Press (Medium)"
            onPress={async () => {
              console.log('Button pressed');
            }}
            intensity="medium"
            buttonType="secondary"
            fullWidth
          />

          <HapticButton
            title="Button Press (Heavy)"
            onPress={async () => {
              console.log('Button pressed');
            }}
            intensity="heavy"
            buttonType="outline"
            fullWidth
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Card Interactions</Text>

        <HapticCard
          title="Card Press (Light)"
          subtitle="Light haptic feedback"
          onPress={async () => {
            console.log('Card pressed');
          }}
          intensity="light"
          icon={<Ionicons name="document" size={24} color={Colors.primary.main} />}
          fullWidth
        />

        <HapticCard
          title="Card Press (Medium)"
          subtitle="Medium haptic feedback"
          onPress={async () => {
            console.log('Card pressed');
          }}
          intensity="medium"
          icon={<Ionicons name="folder" size={24} color={Colors.primary.main} />}
          fullWidth
        />

        <HapticCard
          title="Card Press (Heavy)"
          subtitle="Heavy haptic feedback"
          onPress={async () => {
            console.log('Card pressed');
          }}
          intensity="heavy"
          icon={<Ionicons name="archive" size={24} color={Colors.primary.main} />}
          fullWidth
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notification Feedback</Text>

        <View style={styles.buttonGroup}>
          <HapticButton
            title="Success"
            onPress={async () => {
              await triggerSuccess();
              console.log('Success action');
            }}
            buttonType="primary"
            icon={<Ionicons name="checkmark-circle" size={20} color={Colors.white} />}
            fullWidth
          />

          <HapticButton
            title="Warning"
            onPress={async () => {
              await triggerWarning();
              console.log('Warning action');
            }}
            buttonType="outline"
            icon={<Ionicons name="warning" size={20} color={Colors.warning.main} />}
            fullWidth
          />

          <HapticButton
            title="Error"
            onPress={async () => {
              await triggerError();
              console.log('Error action');
            }}
            buttonType="outline"
            icon={<Ionicons name="close-circle" size={20} color={Colors.error.main} />}
            fullWidth
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Special Interactions</Text>

        <View style={styles.buttonGroup}>
          <HapticButton
            title="Achievement"
            onPress={async () => {
              await triggerAchievement();
              console.log('Achievement unlocked');
            }}
            buttonType="primary"
            icon={<Ionicons name="trophy" size={20} color={Colors.white} />}
            fullWidth
          />

          <HapticButton
            title="Tab Change"
            onPress={async () => {
              await triggerTabChange();
              console.log('Tab changed');
            }}
            buttonType="secondary"
            icon={<Ionicons name="swap-horizontal" size={20} color={Colors.white} />}
            fullWidth
          />

          <HapticButton
            title="Refresh"
            onPress={async () => {
              await triggerRefresh();
              console.log('Content refreshed');
            }}
            buttonType="outline"
            icon={<Ionicons name="refresh" size={20} color={Colors.primary.main} />}
            fullWidth
          />

          <HapticButton
            title="Delete"
            onPress={async () => {
              await triggerDelete();
              console.log('Item deleted');
            }}
            buttonType="outline"
            icon={<Ionicons name="trash" size={20} color={Colors.error.main} />}
            fullWidth
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quiz Interactions</Text>

        <View style={styles.buttonGroup}>
          <HapticButton
            title="Correct Answer"
            onPress={async () => {
              await triggerSuccess();
              console.log('Correct answer');
            }}
            buttonType="primary"
            icon={<Ionicons name="checkmark" size={20} color={Colors.white} />}
            fullWidth
          />

          <HapticButton
            title="Incorrect Answer"
            onPress={async () => {
              await triggerError();
              console.log('Incorrect answer');
            }}
            buttonType="outline"
            icon={<Ionicons name="close" size={20} color={Colors.error.main} />}
            fullWidth
          />

          <HapticButton
            title="Streak Milestone"
            onPress={async () => {
              await triggerAchievement();
              console.log('Streak milestone');
            }}
            buttonType="primary"
            icon={<Ionicons name="flash" size={20} color={Colors.white} />}
            fullWidth
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <Text style={styles.settingsInfo}>
          Current: {settings.enabled ? 'Enabled' : 'Disabled'} | {settings.intensity} intensity
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  section: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray.light,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  settingsInfo: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
  },
  buttonGroup: {
    gap: Spacing.sm,
  },
});

/**
 * MIGRATION EXAMPLES
 *
 * Here's how to migrate existing components to use haptic feedback:
 */

// BEFORE: Standard TouchableOpacity without haptics
// const OldButton = ({ onPress, title }) => (
//   <TouchableOpacity onPress={onPress}>
//     <Text>{title}</Text>
//   </TouchableOpacity>
// );

// AFTER: Using HapticButton component
// const NewButton = ({ onPress, title }) => (
//   <HapticButton title={title} onPress={onPress} />
// );

// BEFORE: Manual haptic integration
// import * as Haptics from 'expo-haptics';
//
// const ManualButton = ({ onPress, title }) => {
//   const handlePress = async () => {
//     await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
//     onPress();
//   };
//
//   return (
//     <TouchableOpacity onPress={handlePress}>
//       <Text>{title}</Text>
//     </TouchableOpacity>
//   );
// };

// AFTER: Using hook for custom components
// const HookButton = ({ onPress, title }) => {
//   const { triggerButtonPress } = useHapticFeedback();
//
//   const handlePress = async () => {
//     await triggerButtonPress();
//     onPress();
//   };
//
//   return (
//     <TouchableOpacity onPress={handlePress}>
//       <Text>{title}</Text>
//     </TouchableOpacity>
//   );
// };

// BEFORE: Card without haptics
// const OldCard = ({ item, onPress }) => (
//   <TouchableOpacity onPress={() => onPress(item)}>
//     <Text>{item.title}</Text>
//   </TouchableOpacity>
// );

// AFTER: Card with haptics
// const NewCard = ({ item, onPress }) => (
//   <HapticCard
//     title={item.title}
//     onPress={() => onPress(item)}
//     intensity="medium"
//   />
// );

/**
 * BEST PRACTICES
 *
 * 1. Use appropriate intensity levels:
 *    - Light: Buttons, toggles, tabs
 *    - Medium: Cards, important actions
 *    - Heavy: Delete, achievements
 *
 * 2. Use notification types appropriately:
 *    - Success: Correct answers, achievements
 *    - Warning: Long press, important alerts
 *    - Error: Incorrect answers, failures
 *
 * 3. Respect accessibility:
 *    - System automatically respects reduce motion
 *    - Users can disable haptics in settings
 *
 * 4. Test on physical devices:
 *    - Simulators don't support haptics
 *    - Test on iOS and Android devices
 *
 * 5. Don't overuse:
 *    - Avoid haptic spam
 *    - Use for discrete interactions only
 *    - Consider rate limiting for rapid actions
 */