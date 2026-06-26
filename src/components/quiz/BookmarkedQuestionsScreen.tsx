/**
 * Bookmarked Questions Screen Component
 *
 * Displays and manages bookmarked quiz questions with organization by topic.
 * Supports filtering, sorting, and searching bookmarks.
 * Performance optimized with FlatList for large datasets.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizQuestionBookmark } from '@/types/quizBookmarks';
import {
  getUniqueTopics,
  getUniqueSubjects,
  filterBookmarks,
  sortBookmarks,
} from '@/utils/quizBookmarkUtils';
import { QuizBookmarkButton } from './QuizBookmarkButton';
import { BookmarkExportModal } from './BookmarkExportModal';

interface BookmarkedQuestionsScreenProps {
  bookmarks: QuizQuestionBookmark[];
  collections?: any[];
  isLoading?: boolean;
  onBookmarkRemove?: (bookmarkId: string) => void;
  onBookmarkPress?: (bookmark: QuizQuestionBookmark) => void;
  onCollectionSelect?: (collectionId: string) => void;
  testID?: string;
}

export const BookmarkedQuestionsScreen: React.FC<BookmarkedQuestionsScreenProps> = ({
  bookmarks = [],
  collections = [],
  isLoading = false,
  onBookmarkRemove,
  onBookmarkPress,
  onCollectionSelect,
  testID = 'bookmarked-questions-screen',
}) => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'recent' | 'difficulty' | 'points' | 'topic' | 'reviewCount'>('recent');
  const [showExportModal, setShowExportModal] = useState(false);

  // Get unique topics and subjects for filters
  const uniqueTopics = useMemo(() => getUniqueTopics(bookmarks), [bookmarks]);
  const uniqueSubjects = useMemo(() => getUniqueSubjects(bookmarks), [bookmarks]);

  // Approximate height for bookmark items to enable getItemLayout
  const BOOKMARK_ITEM_HEIGHT = 120; // Approximate height per bookmark item

  // Performance optimization: getItemLayout for fixed-size items
  const getBookmarkItemLayout = useCallback((data: any, index: number) => ({
    length: BOOKMARK_ITEM_HEIGHT,
    offset: BOOKMARK_ITEM_HEIGHT * index,
    index,
  }), []);

  // Filter and sort bookmarks
  const filteredBookmarks = useMemo(() => {
    let filtered = filterBookmarks(bookmarks, {
      topics: selectedTopic ? [selectedTopic] : [],
      difficulties: selectedDifficulty ? [selectedDifficulty] : [],
      searchQuery,
    });

    return sortBookmarks(filtered, sortBy);
  }, [bookmarks, selectedTopic, selectedDifficulty, searchQuery, sortBy]);

  // Group bookmarks by topic for display
  const bookmarksByTopic = useMemo(() => {
    const grouped: Record<string, QuizQuestionBookmark[]> = {};
    filteredBookmarks.forEach((bookmark) => {
      const topic = bookmark.topic || 'Uncategorized';
      if (!grouped[topic]) {
        grouped[topic] = [];
      }
      grouped[topic].push(bookmark);
    });
    return grouped;
  }, [filteredBookmarks]);

  const handleBookmarkPress = (bookmark: QuizQuestionBookmark) => {
    if (onBookmarkPress) {
      onBookmarkPress(bookmark);
    } else {
      // Navigate to quiz with this question
      router.push(`/quiz/${bookmark.quizId}`);
    }
  };

  const handleBookmarkRemove = (bookmarkId: string) => {
    Alert.alert(
      'Remove Bookmark',
      'Are you sure you want to remove this bookmark?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            if (onBookmarkRemove) {
              onBookmarkRemove(bookmarkId);
            }
          },
        },
      ]
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedTopic(null);
    setSelectedDifficulty(null);
  };

  const handleExportComplete = (result: any) => {
    if (result.success) {
      // Optional: Track export analytics
      console.log('Export completed:', result.fileName);
    }
  };

  const renderBookmarkItem = useCallback(({ item }: { item: QuizQuestionBookmark }) => {
    return (
      <TouchableOpacity
        style={styles.bookmarkItem}
        onPress={() => handleBookmarkPress(item)}
        testID={`bookmark-item-${item.id}`}
      >
        <View style={styles.bookmarkContent}>
          <View style={styles.bookmarkHeader}>
            <Text style={styles.questionText} numberOfLines={2}>
              {item.question}
            </Text>
            <QuizBookmarkButton
              isBookmarked={true}
              onPress={() => handleBookmarkRemove(item.id)}
              size={20}
              testID={`remove-bookmark-${item.id}`}
            />
          </View>

          <View style={styles.bookmarkMetadata}>
            <View style={styles.metadataItem}>
              <Ionicons name="book-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.metadataText}>{item.topic || 'Uncategorized'}</Text>
            </View>

            <View style={styles.metadataItem}>
              <Ionicons name="trending-up-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.metadataText}>{item.difficulty}</Text>
            </View>

            {item.points && (
              <View style={styles.metadataItem}>
                <Ionicons name="star-outline" size={14} color={Colors.textSecondary} />
                <Text style={styles.metadataText}>{item.points} pts</Text>
              </View>
            )}

            <View style={styles.metadataItem}>
              <Ionicons name="eye-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.metadataText}>Reviewed {item.reviewCount}x</Text>
            </View>
          </View>

          {item.notes && (
            <Text style={styles.notesText} numberOfLines={2}>
              Note: {item.notes}
            </Text>
          )}

          {item.tags && item.tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {item.tags.map((tag, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }, [handleBookmarkPress, handleBookmarkRemove]);

  const renderTopicSection = ({ topic, bookmarks }: { topic: string; bookmarks: QuizQuestionBookmark[] }) => (
    <View key={topic} style={styles.topicSection}>
      <View style={styles.topicHeader}>
        <Text style={styles.topicTitle}>{topic}</Text>
        <Text style={styles.topicCount}>{bookmarks.length} questions</Text>
      </View>
      {bookmarks.map((bookmark) => (
        <View key={bookmark.id}>{renderBookmarkItem({ item: bookmark })}</View>
      ))}
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.centerContainer} testID={testID}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading bookmarks...</Text>
      </View>
    );
  }

  if (bookmarks.length === 0) {
    return (
      <View style={styles.centerContainer} testID={testID}>
        <Ionicons name="bookmark-outline" size={64} color={Colors.textSecondary} />
        <Text style={styles.emptyTitle}>No Bookmarks Yet</Text>
        <Text style={styles.emptyText}>
          Bookmark questions during quizzes to see them here
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container} testID={testID}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search bookmarks..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={Colors.textSecondary}
          testID="search-input"
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')} testID="clear-search">
            <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setShowExportModal(true)}
            style={styles.exportButton}
            testID="export-button"
          >
            <Ionicons name="download-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Options */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          <TouchableOpacity
            style={[styles.filterChip, !selectedTopic && styles.filterChipActive]}
            onPress={() => setSelectedTopic(null)}
            testID="filter-all-topics"
          >
            <Text style={[styles.filterChipText, !selectedTopic && styles.filterChipTextActive]}>
              All Topics
            </Text>
          </TouchableOpacity>

          {uniqueTopics.map((topic) => (
            <TouchableOpacity
              key={topic}
              style={[styles.filterChip, selectedTopic === topic && styles.filterChipActive]}
              onPress={() => setSelectedTopic(topic)}
              testID={`filter-topic-${topic}`}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedTopic === topic && styles.filterChipTextActive,
                ]}
              >
                {topic}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Sort Options */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Sort by:</Text>
        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => {
            const options = ['recent', 'difficulty', 'points', 'topic', 'reviewCount'];
            const currentIndex = options.indexOf(sortBy);
            const nextIndex = (currentIndex + 1) % options.length;
            setSortBy(options[nextIndex] as any);
          }}
          testID="sort-button"
        >
          <Text style={styles.sortButtonText}>
            {sortBy === 'recent' && 'Most Recent'}
            {sortBy === 'difficulty' && 'Difficulty'}
            {sortBy === 'points' && 'Points'}
            {sortBy === 'topic' && 'Topic'}
            {sortBy === 'reviewCount' && 'Most Reviewed'}
          </Text>
          <Ionicons name="chevron-down" size={16} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Bookmarks List */}
      {filteredBookmarks.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="search-outline" size={48} color={Colors.textSecondary} />
          <Text style={styles.emptyTitle}>No Results Found</Text>
          <Text style={styles.emptyText}>Try adjusting your search or filters</Text>
          <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
            <Text style={styles.clearButtonText}>Clear Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredBookmarks}
          renderItem={renderBookmarkItem}
          keyExtractor={(item) => item.id}
          getItemLayout={getBookmarkItemLayout}
          removeClippedSubviews={true}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={50}
          initialNumToRender={8}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.bookmarksListContent}
          ListEmptyComponent={
            <View style={styles.centerContainer}>
              <Ionicons name="search-outline" size={48} color={Colors.textSecondary} />
              <Text style={styles.emptyTitle}>No Results Found</Text>
              <Text style={styles.emptyText}>Try adjusting your search or filters</Text>
            </View>
          }
        />
      )}

      {/* Export Modal */}
      <BookmarkExportModal
        visible={showExportModal}
        onClose={() => setShowExportModal(false)}
        bookmarks={bookmarks}
        collections={collections}
        onExportComplete={handleExportComplete}
      />
    </View>
  );
};

// Add ScrollView import
import { ScrollView } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  emptyText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.textPrimary,
    paddingVertical: Spacing.xs,
  },
  exportButton: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  filterContainer: {
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  filterScroll: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginRight: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.surface,
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  sortLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginRight: Spacing.sm,
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  bookmarksList: {
    flex: 1,
  },
  bookmarksListContent: {
    paddingBottom: Spacing.xl,
  },
  topicSection: {
    marginBottom: Spacing.lg,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  topicTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
  },
  topicCount: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  bookmarkItem: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    ...Shadows.small,
  },
  bookmarkContent: {
    flex: 1,
  },
  bookmarkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  questionText: {
    flex: 1,
    ...Typography.body,
    color: Colors.textPrimary,
    marginRight: Spacing.sm,
  },
  bookmarkMetadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: Spacing.sm,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.md,
    marginBottom: Spacing.xs,
  },
  metadataText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  notesText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: Spacing.sm,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  tagText: {
    ...Typography.caption,
    color: Colors.primary,
  },
  clearButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
  },
  clearButtonText: {
    ...Typography.button,
    color: Colors.surface,
  },
});
