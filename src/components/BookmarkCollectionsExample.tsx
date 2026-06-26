/**
 * BookmarkCollectionsExample Component
 *
 * Example implementation showing how to integrate bookmark collections
 * into your Learnrithm app. This demonstrates proper patterns and
 * integration with existing infrastructure.
 *
 * Usage:
 * 1. Import the screen components
 * 2. Add navigation to your routing
 * 3. Integrate with existing bookmark functionality
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';

export default function BookmarkCollectionsExample() {
  const router = useRouter();

  const handleNavigateToCollections = () => {
    router.push('/bookmark-collections');
  };

  const handleNavigateToSpecificCollection = (collectionId: string) => {
    router.push(`/bookmarks/${collectionId}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bookmark Collections Integration Example</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Main Collections Screen</Text>
        <Text style={styles.sectionDescription}>
          Navigate to the main bookmark collections management screen
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={handleNavigateToCollections}
        >
          <Ionicons name="grid-outline" size={24} color={Colors.background.secondary} />
          <Text style={styles.buttonText}>Go to Collections</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Integration Patterns</Text>
        <View style={styles.patternBox}>
          <Text style={styles.patternTitle}>A. Hook-based Integration</Text>
          <Text style={styles.patternCode}>
            {`import { useBookmarkCollections } from '@/hooks/useBookmarkCollections';

function MyComponent() {
  const {
    collections,
    bookmarks,
    isLoading,
    createNewCollection,
    updateExistingCollection,
    getCollectionStats,
  } = useBookmarkCollections();

  // Use the data and methods
  return (
    // Your component JSX
  );
}`}
          </Text>
        </View>

        <View style={styles.patternBox}>
          <Text style={styles.patternTitle}>B. Direct Storage Integration</Text>
          <Text style={styles.patternCode}>
            {`import {
  getAllCollections,
  createCollection,
  addBookmarkToCollection,
} from '@/services/quizBookmarkStorage';

async function handleBookmark() {
  // Create collection
  const collection = await createCollection({
    name: 'My Study Notes',
    description: 'Important questions',
    color: '#0E5F9F',
    bookmarkIds: [],
    isPublic: false,
  });

  // Add bookmark to collection
  await addBookmarkToCollection(bookmarkId, collection.id);
}`}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Navigation Integration</Text>
        <View style={styles.patternBox}>
          <Text style={styles.patternTitle}>Add to your existing screens</Text>
          <Text style={styles.patternCode}>
            {`// In your existing quiz or question screen
import { useRouter } from 'expo-router';
import { addBookmarkToCollection } from '@/services/quizBookmarkStorage';

function QuizQuestionScreen() {
  const router = useRouter();

  const handleBookmark = async (questionId) => {
    // Add to bookmarks
    const bookmark = await addBookmark({
      questionId,
      quizId: currentQuiz.id,
      // ... other properties
    });

    // Navigate to collection selection
    router.push('/bookmark-collections');
  };

  return (
    <TouchableOpacity onPress={handleBookmark}>
      <Ionicons name="bookmark" size={24} />
    </TouchableOpacity>
  );
}`}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4. Features Available</Text>
        <View style={styles.featuresList}>
          <FeatureItem
            icon="grid-outline"
            title="Collection Management"
            description="Create, edit, delete collections with custom colors"
          />
          <FeatureItem
            icon="search-outline"
            title="Search & Filter"
            description="Search across collections and filter by topic/subject"
          />
          <FeatureItem
            icon="list-outline"
            title="Bookmark Organization"
            description="Move bookmarks between collections"
          />
          <FeatureItem
            icon="stats-chart-outline"
            title="Collection Statistics"
            description="View stats like bookmark count, topics, difficulty"
          />
          <FeatureItem
            icon="document-text-outline"
            title="Notes & Tags"
            description="Add personal notes and tags to bookmarks"
          />
          <FeatureItem
            icon="eye-outline"
            title="Review Tracking"
            description="Track how many times you've reviewed bookmarks"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>5. Storage Infrastructure</Text>
        <Text style={styles.sectionDescription}>
          All data is persisted using AsyncStorage through the quizBookmarkStorage service.
          The system includes:
        </Text>
        <View style={styles.infrastructureList}>
          <Text style={styles.infrastructureItem}>• Automatic persistence to AsyncStorage</Text>
          <Text style={styles.infrastructureItem}>• Type-safe storage operations</Text>
          <Text style={styles.infrastructureItem}>• Error handling and validation</Text>
          <Text style={styles.infrastructureItem}>• Import/export functionality</Text>
          <Text style={styles.infrastructureItem}>• Collection and bookmark relationship management</Text>
        </View>
      </View>
    </View>
  );
}

function FeatureItem({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.featureItem}>
      <Ionicons name={icon as any} size={24} color={Colors.primary} />
      <View style={styles.featureContent}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDescription}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.lg,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.sm,
  },
  sectionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    gap: Spacing.sm,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  patternBox: {
    backgroundColor: Colors.background.secondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  patternTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.sm,
  },
  patternCode: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  featuresList: {
    gap: Spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: 2,
  },
  featureDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    lineHeight: 18,
  },
  infrastructureList: {
    marginTop: Spacing.sm,
  },
  infrastructureItem: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.xs,
    lineHeight: 18,
  },
});