/**
 * Individual Bookmark Collection Detail Screen
 *
 * Displays all bookmarks within a specific collection with management capabilities.
 * Users can view, search, filter, and manage individual bookmarks.
 * Performance optimized with FlatList for large bookmark collections.
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import {
  BookmarkCollection,
  QuizQuestionBookmark,
} from '@/types/quizBookmarks';
import {
  getCollectionById,
  getAllBookmarks,
  removeBookmarkFromCollection,
  BookmarkStorageError,
} from '@/services/quizBookmarkStorage';

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function BookmarkCollectionDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();

  // State
  const [collection, setCollection] = useState<BookmarkCollection | null>(null);
  const [bookmarks, setBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [collectionBookmarks, setCollectionBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Performance optimization: Fixed height for bookmark items
  const BOOKMARK_ITEM_HEIGHT = 140; // Approximate height per bookmark item in collection view

  // Performance optimization: getItemLayout for fixed-size items
  const getBookmarkItemLayout = useCallback((data: any, index: number) => ({
    length: BOOKMARK_ITEM_HEIGHT,
    offset: BOOKMARK_ITEM_HEIGHT * index,
    index,
  }), []);

  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookmark, setSelectedBookmark] = useState<QuizQuestionBookmark | null>(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [bookmarkNotes, setBookmarkNotes] = useState('');

  // ============================================================================
  // DATA LOADING
  // ============================================================================

  const loadData = useCallback(async () => {
    if (!id || typeof id !== 'string') {
      setError('Invalid collection ID');
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const [collectionData, allBookmarksData] = await Promise.all([
        getCollectionById(id),
        getAllBookmarks(),
      ]);

      if (!collectionData) {
        setError('Collection not found');
        setCollection(null);
        setCollectionBookmarks([]);
        return;
      }

      setCollection(collectionData);
      setBookmarks(allBookmarksData);

      // Get bookmarks for this collection
      const collectionBookmarkList = allBookmarksData.filter((bookmark) =>
        collectionData.bookmarkIds.includes(bookmark.id)
      );

      setCollectionBookmarks(collectionBookmarkList);
    } catch (err) {
      console.error('Failed to load collection data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load collection');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  const filterBookmarks = useCallback(() => {
    if (!searchQuery) return collectionBookmarks;

    const query = searchQuery.toLowerCase();
    return collectionBookmarks.filter(
      (bookmark) =>
        bookmark.question.toLowerCase().includes(query) ||
        bookmark.topic?.toLowerCase().includes(query) ||
        bookmark.subject?.toLowerCase().includes(query) ||
        bookmark.tags?.some((tag) => tag.toLowerCase().includes(query)) ||
        bookmark.notes?.toLowerCase().includes(query)
    );
  }, [collectionBookmarks, searchQuery]);

  const getBookmarkStatistics = useCallback(() => {
    const difficultyCounts: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};

    collectionBookmarks.forEach((bookmark) => {
      difficultyCounts[bookmark.difficulty] = (difficultyCounts[bookmark.difficulty] || 0) + 1;
      if (bookmark.topic) {
        topicCounts[bookmark.topic] = (topicCounts[bookmark.topic] || 0) + 1;
      }
    });

    return {
      total: collectionBookmarks.length,
      difficultyCounts,
      topicCounts,
    };
  }, [collectionBookmarks]);

  // ============================================================================
  // BOOKMARK OPERATIONS
  // ============================================================================

  const handleRemoveBookmark = async () => {
    if (!selectedBookmark || !collection) return;

    try {
      await removeBookmarkFromCollection(selectedBookmark.id, collection.id);
      Alert.alert('Success', 'Bookmark removed from collection');
      setShowDeleteConfirm(false);
      setSelectedBookmark(null);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof BookmarkStorageError ? err.message : 'Failed to remove bookmark');
    }
  };

  const handleUpdateNotes = async () => {
    // This would integrate with the updateBookmark function
    Alert.alert('Info', 'Notes update functionality would integrate with updateBookmark');
    setShowNotesModal(false);
  };

  const openNotesModal = (bookmark: QuizQuestionBookmark) => {
    setSelectedBookmark(bookmark);
    setBookmarkNotes(bookmark.notes || '');
    setShowNotesModal(true);
  };

  const openDeleteConfirm = (bookmark: QuizQuestionBookmark) => {
    setSelectedBookmark(bookmark);
    setShowDeleteConfirm(true);
  };

  const navigateToQuiz = (bookmark: QuizQuestionBookmark) => {
    // Navigate to the original quiz or question
    router.push(`/quiz/${bookmark.quizId}`);
  };

  // ============================================================================
  // RENDER FUNCTIONS
  // ============================================================================

  const renderBookmarkItem = useCallback(({ item }: { item: QuizQuestionBookmark }) => {
    return (
      <TouchableOpacity
        style={styles.bookmarkItem}
        onPress={() => navigateToQuiz(item)}
        accessibilityLabel={`Bookmark: ${item.question}`}
        accessibilityRole="button"
      >
        <View style={styles.bookmarkHeader}>
          <View style={styles.bookmarkMetaRow}>
            <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(item.difficulty) }]}>
              <Text style={styles.difficultyText}>{item.difficulty}</Text>
            </View>
            {item.topic && (
              <Text style={styles.topicText}>{item.topic}</Text>
            )}
          </View>
          <TouchableOpacity
            onPress={() => openNotesModal(item)}
            accessibilityLabel="View notes"
            accessibilityRole="button"
          >
            <Ionicons
              name={item.notes ? "document-text" : "document-text-outline"}
              size={20}
              color={item.notes ? Colors.primary : Colors.text.tertiary}
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.questionText} numberOfLines={3}>
          {item.question}
        </Text>

        {item.notes && (
          <View style={styles.notesSection}>
            <Ionicons name="create-outline" size={16} color={Colors.text.tertiary} />
            <Text style={styles.notesText} numberOfLines={2}>
              {item.notes}
            </Text>
          </View>
        )}

        {item.tags && item.tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {item.tags.slice(0, 3).map((tag, index) => (
              <View key={index} style={styles.tag}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
            {item.tags.length > 3 && (
              <Text style={styles.moreTagsText}>+{item.tags.length - 3}</Text>
            )}
          </View>
        )}

        <View style={styles.bookmarkFooter}>
          <Text style={styles.bookmarkDate}>
            Bookmarked {formatDate(item.bookmarkedAt)}
          </Text>
          {item.reviewCount > 0 && (
            <View style={styles.reviewCount}>
              <Ionicons name="eye-outline" size={16} color={Colors.text.tertiary} />
              <Text style={styles.reviewCountText}>{item.reviewCount}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => openDeleteConfirm(item)}
          accessibilityLabel="Remove from collection"
          accessibilityRole="button"
        >
          <Ionicons name="remove-circle-outline" size={20} color={Colors.error} />
          <Text style={styles.removeButtonText}>Remove</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }, [navigateToQuiz, openNotesModal, openDeleteConfirm]);

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="bookmark-outline" size={64} color={Colors.text.tertiary} />
      <Text style={styles.emptyTitle}>No Bookmarks Yet</Text>
      <Text style={styles.emptyDescription}>
        This collection doesn&apos;t have any bookmarks yet. Start adding questions to build your collection!
      </Text>
      <TouchableOpacity
        style={styles.browseButton}
        onPress={() => router.push('/quiz')}
        accessibilityLabel="Browse quizzes"
        accessibilityRole="button"
      >
        <Text style={styles.browseButtonText}>Browse Quizzes</Text>
      </TouchableOpacity>
    </View>
  );

  const renderLoadingState = () => (
    <View style={styles.loadingState}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.loadingText}>Loading collection...</Text>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorState}>
      <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
      <Text style={styles.errorTitle}>Error Loading Collection</Text>
      <Text style={styles.errorDescription}>{error}</Text>
      <TouchableOpacity
        style={styles.retryButton}
        onPress={loadData}
        accessibilityLabel="Retry loading collection"
        accessibilityRole="button"
      >
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStats = () => {
    const stats = getBookmarkStatistics();

    return (
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{Object.keys(stats.topicCounts).length}</Text>
          <Text style={styles.statLabel}>Topics</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{Object.keys(stats.difficultyCounts).length}</Text>
          <Text style={styles.statLabel}>Levels</Text>
        </View>
      </View>
    );
  };

  const filteredBookmarks = filterBookmarks();

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {renderLoadingState()}
      </View>
    );
  }

  if (error || !collection) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {renderErrorState()}
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{collection.name}</Text>
          <Text style={styles.headerSubtitle}>
            {collectionBookmarks.length} bookmarks
          </Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/bookmark-collections')}>
          <Ionicons name="grid-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Collection Info */}
      {collection.description && (
        <View style={styles.collectionInfo}>
          <Text style={styles.collectionDescription}>{collection.description}</Text>
        </View>
      )}

      {/* Statistics */}
      {renderStats()}

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={Colors.text.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search bookmarks..."
            placeholderTextColor={Colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Search bookmarks"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={20} color={Colors.text.secondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Bookmarks List */}
      {filteredBookmarks.length === 0 ? (
        searchQuery ? (
          <View style={styles.noResultsState}>
            <Ionicons name="search-outline" size={48} color={Colors.text.tertiary} />
            <Text style={styles.noResultsTitle}>No Results Found</Text>
            <Text style={styles.noResultsDescription}>
              Try adjusting your search terms
            </Text>
          </View>
        ) : (
          renderEmptyState()
        )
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
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Notes Modal */}
      <Modal
        visible={showNotesModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNotesModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bookmark Notes</Text>
              <TouchableOpacity onPress={() => setShowNotesModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.questionPreview}>
                <Text style={styles.questionPreviewText}>
                  {selectedBookmark?.question}
                </Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Your Notes</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  placeholder="Add your notes here..."
                  placeholderTextColor={Colors.text.tertiary}
                  value={bookmarkNotes}
                  onChangeText={setBookmarkNotes}
                  multiline
                  numberOfLines={8}
                  textAlignVertical="top"
                  accessibilityLabel="Bookmark notes"
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowNotesModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleUpdateNotes}
              >
                <Text style={styles.confirmButtonText}>Save Notes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteConfirm}
        animationType="fade"
        transparent
        onRequestClose={() => setShowDeleteConfirm(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <View style={styles.confirmIconContainer}>
              <Ionicons name="warning" size={48} color={Colors.warning} />
            </View>
            <Text style={styles.confirmTitle}>Remove Bookmark?</Text>
            <Text style={styles.confirmMessage}>
              Are you sure you want to remove this bookmark from "{collection.name}"? The bookmark will be kept but removed from this collection.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.cancelConfirmButton]}
                onPress={() => {
                  setShowDeleteConfirm(false);
                  setSelectedBookmark(null);
                }}
              >
                <Text style={styles.cancelConfirmText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.deleteConfirmButton]}
                onPress={handleRemoveBookmark}
              >
                <Text style={styles.deleteConfirmText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'today';
  } else if (diffDays === 1) {
    return 'yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} month${months > 1 ? 's' : ''} ago`;
  } else {
    const years = Math.floor(diffDays / 365);
    return `${years} year${years > 1 ? 's' : ''} ago`;
  }
}

function getDifficultyColor(difficulty: string): string {
  switch (difficulty.toLowerCase()) {
    case 'easy':
      return Colors.secondary;
    case 'medium':
      return Colors.warning;
    case 'hard':
      return Colors.error;
    default:
      return Colors.primary;
  }
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },
  headerSubtitle: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },

  // Collection Info
  collectionInfo: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  collectionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    lineHeight: 20,
  },

  // Statistics
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: Colors.ui.divider,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
    fontFamily: Typography.body.fontFamily,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    marginTop: 2,
  },

  // Search Section
  searchSection: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.cardShadow,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  searchInput: {
    flex: 1,
    marginLeft: Spacing.xs,
    fontSize: 16,
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },

  // List Content
  listContent: {
    padding: Spacing.md,
  },

  // Bookmark Item
  bookmarkItem: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.sm,
  },
  bookmarkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  bookmarkMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  difficultyBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginRight: Spacing.xs,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  topicText: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  questionText: {
    fontSize: 16,
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
  notesSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.ui.cardShadow,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  notesText: {
    flex: 1,
    marginLeft: Spacing.xs,
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    lineHeight: 18,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  tag: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  tagText: {
    fontSize: 12,
    color: Colors.primary,
    fontFamily: Typography.body.fontFamily,
  },
  moreTagsText: {
    fontSize: 12,
    color: Colors.text.tertiary,
    fontFamily: Typography.body.fontFamily,
    marginLeft: Spacing.xs,
  },
  bookmarkFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  bookmarkDate: {
    fontSize: 12,
    color: Colors.text.tertiary,
    fontFamily: Typography.body.fontFamily,
  },
  reviewCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewCountText: {
    fontSize: 12,
    color: Colors.text.tertiary,
    fontFamily: Typography.body.fontFamily,
  },
  removeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: BorderRadius.md,
  },
  removeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.error,
    fontFamily: Typography.body.fontFamily,
  },

  // Empty States
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  emptyDescription: {
    fontSize: 16,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  browseButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  browseButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },

  // No Results State
  noResultsState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  noResultsTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  noResultsDescription: {
    fontSize: 16,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    textAlign: 'center',
  },

  // Loading State
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    marginTop: Spacing.md,
  },

  // Error State
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  errorDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  retryButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },
  modalBody: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: Colors.ui.cardShadow,
  },
  confirmButton: {
    backgroundColor: Colors.primary,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },

  // Question Preview
  questionPreview: {
    backgroundColor: Colors.ui.cardShadow,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  questionPreviewText: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    lineHeight: 20,
  },

  // Form
  formGroup: {
    marginBottom: Spacing.md,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.xs,
  },
  formInput: {
    backgroundColor: Colors.ui.cardShadow,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: 16,
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },

  // Confirmation Modal
  confirmModal: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    margin: Spacing.lg,
    alignItems: 'center',
  },
  confirmIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.warningLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.sm,
  },
  confirmMessage: {
    fontSize: 16,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
  },
  cancelConfirmButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.ui.cardShadow,
    alignItems: 'center',
  },
  deleteConfirmButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.error,
    alignItems: 'center',
  },
  cancelConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },
  deleteConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
  },
});