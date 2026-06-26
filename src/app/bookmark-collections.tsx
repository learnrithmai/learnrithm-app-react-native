/**
 * Bookmark Collections Screen
 *
 * Comprehensive screen for managing bookmark collections and organizing bookmarked questions.
 * Integrates with existing bookmark infrastructure (types, reducers, storage service).
 *
 * Features:
 * - Display collections in grid/list view
 * - Create, edit, delete collections
 * - Move bookmarks between collections
 * - Search and filter functionality
 * - Collection stats and metadata
 * - Empty states and loading states
 * - Accessibility support
 */

import React, { useState, useEffect, useCallback } from 'react';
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
  ScrollView,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import {
  BookmarkCollection,
  QuizQuestionBookmark,
  BookmarkCollectionStats,
  CollectionFilters,
} from '@/types/quizBookmarks';
import {
  getAllCollections,
  getAllBookmarks,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookmarkToCollection,
  removeBookmarkFromCollection,
  BookmarkStorageError,
} from '@/services/quizBookmarkStorage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

type ViewMode = 'grid' | 'list';
type SortOption = 'recent' | 'name' | 'bookmarkCount' | 'updated';

interface CollectionWithStats extends BookmarkCollection {
  stats?: {
    totalBookmarks: number;
    topicCounts: Record<string, number>;
    lastUpdated: string;
  };
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function BookmarkCollectionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // State
  const [collections, setCollections] = useState<CollectionWithStats[]>([]);
  const [bookmarks, setBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // UI State
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [filters, setFilters] = useState<CollectionFilters>({});

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<CollectionWithStats | null>(null);
  const [selectedBookmark, setSelectedBookmark] = useState<QuizQuestionBookmark | null>(null);

  // Form State
  const [collectionName, setCollectionName] = useState('');
  const [collectionDescription, setCollectionDescription] = useState('');
  const [collectionColor, setCollectionColor] = useState('#0E5F9F');

  // ============================================================================
  // DATA LOADING
  // ============================================================================

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [collectionsData, bookmarksData] = await Promise.all([
        getAllCollections(),
        getAllBookmarks(),
      ]);

      // Enrich collections with stats
      const collectionsWithStats = collectionsData.map((collection) => ({
        ...collection,
        stats: {
          totalBookmarks: collection.bookmarkIds.length,
          topicCounts: calculateTopicCounts(collection.bookmarkIds, bookmarksData),
          lastUpdated: collection.updatedAt,
        },
      }));

      setCollections(collectionsWithStats);
      setBookmarks(bookmarksData);
    } catch (err) {
      console.error('Failed to load bookmark data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load collections');
    } finally {
      setIsLoading(false);
    }
  }, []);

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

  const calculateTopicCounts = (bookmarkIds: string[], allBookmarks: QuizQuestionBookmark[]) => {
    const counts: Record<string, number> = {};
    bookmarkIds.forEach((id) => {
      const bookmark = allBookmarks.find((b) => b.id === id);
      if (bookmark?.topic) {
        counts[bookmark.topic] = (counts[bookmark.topic] || 0) + 1;
      }
    });
    return counts;
  };

  const filterAndSortCollections = useCallback(() => {
    let filtered = [...collections];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (collection) =>
          collection.name.toLowerCase().includes(query) ||
          collection.description?.toLowerCase().includes(query) ||
          collection.topic?.toLowerCase().includes(query) ||
          collection.subject?.toLowerCase().includes(query)
      );
    }

    // Apply topic filter
    if (filters.topics && filters.topics.length > 0) {
      filtered = filtered.filter((collection) =>
        filters.topics!.some((topic) => collection.topic === topic)
      );
    }

    // Apply subject filter
    if (filters.subjects && filters.subjects.length > 0) {
      filtered = filtered.filter((collection) =>
        filters.subjects!.some((subject) => collection.subject === subject)
      );
    }

    // Apply minimum bookmarks filter
    if (filters.minBookmarks) {
      filtered = filtered.filter((collection) => collection.bookmarkIds.length >= filters.minBookmarks!);
    }

    // Sort collections
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'bookmarkCount':
          return b.bookmarkIds.length - a.bookmarkIds.length;
        case 'updated':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'recent':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    return filtered;
  }, [collections, searchQuery, filters, sortBy]);

  const getAvailableTopics = useCallback(() => {
    const topics = new Set<string>();
    bookmarks.forEach((bookmark) => {
      if (bookmark.topic) topics.add(bookmark.topic);
    });
    return Array.from(topics);
  }, [bookmarks]);

  const getAvailableSubjects = useCallback(() => {
    const subjects = new Set<string>();
    bookmarks.forEach((bookmark) => {
      if (bookmark.subject) subjects.add(bookmark.subject);
    });
    return Array.from(subjects);
  }, [bookmarks]);

  // ============================================================================
  // COLLECTION OPERATIONS
  // ============================================================================

  const handleCreateCollection = async () => {
    if (!collectionName.trim()) {
      Alert.alert('Error', 'Please enter a collection name');
      return;
    }

    try {
      const newCollection = await createCollection({
        name: collectionName.trim(),
        description: collectionDescription.trim() || undefined,
        color: collectionColor,
        bookmarkIds: [],
        isPublic: false,
      });

      Alert.alert('Success', 'Collection created successfully');
      setShowCreateModal(false);
      resetForm();
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof BookmarkStorageError ? err.message : 'Failed to create collection');
    }
  };

  const handleUpdateCollection = async () => {
    if (!selectedCollection || !collectionName.trim()) {
      Alert.alert('Error', 'Please enter a collection name');
      return;
    }

    try {
      await updateCollection(selectedCollection.id, {
        name: collectionName.trim(),
        description: collectionDescription.trim() || undefined,
        color: collectionColor,
      });

      Alert.alert('Success', 'Collection updated successfully');
      setShowEditModal(false);
      setSelectedCollection(null);
      resetForm();
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof BookmarkStorageError ? err.message : 'Failed to update collection');
    }
  };

  const handleDeleteCollection = async () => {
    if (!selectedCollection) return;

    try {
      await deleteCollection(selectedCollection.id);
      Alert.alert('Success', 'Collection deleted successfully');
      setShowDeleteConfirm(false);
      setSelectedCollection(null);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof BookmarkStorageError ? err.message : 'Failed to delete collection');
    }
  };

  const handleMoveBookmark = async (targetCollectionId: string) => {
    if (!selectedBookmark) return;

    try {
      // Remove from current collection if any
      if (selectedBookmark.collectionId) {
        await removeBookmarkFromCollection(selectedBookmark.id, selectedBookmark.collectionId);
      }

      // Add to new collection
      if (targetCollectionId) {
        await addBookmarkToCollection(selectedBookmark.id, targetCollectionId);
      }

      Alert.alert('Success', 'Bookmark moved successfully');
      setShowMoveModal(false);
      setSelectedBookmark(null);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof BookmarkStorageError ? err.message : 'Failed to move bookmark');
    }
  };

  const resetForm = () => {
    setCollectionName('');
    setCollectionDescription('');
    setCollectionColor('#0E5F9F');
  };

  const openEditModal = (collection: CollectionWithStats) => {
    setSelectedCollection(collection);
    setCollectionName(collection.name);
    setCollectionDescription(collection.description || '');
    setCollectionColor(collection.color || '#0E5F9F');
    setShowEditModal(true);
  };

  const openDeleteConfirm = (collection: CollectionWithStats) => {
    setSelectedCollection(collection);
    setShowDeleteConfirm(true);
  };

  const openMoveModal = (bookmark: QuizQuestionBookmark) => {
    setSelectedBookmark(bookmark);
    setShowMoveModal(true);
  };

  // ============================================================================
  // RENDER FUNCTIONS
  // ============================================================================

  const renderCollectionCard = ({ item }: { item: CollectionWithStats }) => (
    <TouchableOpacity
      style={[styles.collectionCard, { borderLeftColor: item.color || Colors.primary }]}
      onPress={() => router.push(`/bookmarks/${item.id}`)}
      accessibilityLabel={`Collection: ${item.name}. ${item.stats?.totalBookmarks || 0} bookmarks`}
      accessibilityRole="button"
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleRow}>
          <View style={[styles.colorIndicator, { backgroundColor: item.color || Colors.primary }]} />
          <Text style={styles.collectionName} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => openEditModal(item)}
            accessibilityLabel="Edit collection"
            accessibilityRole="button"
          >
            <Ionicons name="create-outline" size={20} color={Colors.text.secondary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => openDeleteConfirm(item)}
            accessibilityLabel="Delete collection"
            accessibilityRole="button"
          >
            <Ionicons name="trash-outline" size={20} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      {item.description && (
        <Text style={styles.collectionDescription} numberOfLines={2}>
          {item.description}
        </Text>
      )}

      <View style={styles.cardStats}>
        <View style={styles.statItem}>
          <Ionicons name="bookmark-outline" size={16} color={Colors.text.secondary} />
          <Text style={styles.statText}>{item.stats?.totalBookmarks || 0} bookmarks</Text>
        </View>

        {item.topic && (
          <View style={styles.statItem}>
            <Ionicons name="pricetag-outline" size={16} color={Colors.text.secondary} />
            <Text style={styles.statText}>{item.topic}</Text>
          </View>
        )}

        {item.subject && (
          <View style={styles.statItem}>
            <Ionicons name="book-outline" size={16} color={Colors.text.secondary} />
            <Text style={styles.statText}>{item.subject}</Text>
          </View>
        )}
      </View>

      <Text style={styles.lastUpdated}>
        Updated {formatDate(item.updatedAt)}
      </Text>
    </TouchableOpacity>
  );

  const renderCollectionListItem = ({ item }: { item: CollectionWithStats }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={() => router.push(`/bookmarks/${item.id}`)}
      accessibilityLabel={`Collection: ${item.name}. ${item.stats?.totalBookmarks || 0} bookmarks`}
      accessibilityRole="button"
    >
      <View style={[styles.listColorStrip, { backgroundColor: item.color || Colors.primary }]} />
      <View style={styles.listContentFlex}>
        <Text style={styles.listName} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.listStats}>
          <Text style={styles.listStatText}>
            {item.stats?.totalBookmarks || 0} bookmarks
          </Text>
          {item.topic && (
            <>
              <Text style={styles.listStatSeparator}>•</Text>
              <Text style={styles.listStatText}>{item.topic}</Text>
            </>
          )}
        </View>
      </View>
      <View style={styles.listActions}>
        <TouchableOpacity
          onPress={() => openEditModal(item)}
          accessibilityLabel="Edit collection"
          accessibilityRole="button"
        >
          <Ionicons name="create-outline" size={20} color={Colors.text.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => openDeleteConfirm(item)}
          accessibilityLabel="Delete collection"
          accessibilityRole="button"
        >
          <Ionicons name="trash-outline" size={20} color={Colors.error} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="bookmark-outline" size={64} color={Colors.text.tertiary} />
      <Text style={styles.emptyTitle}>No Collections Yet</Text>
      <Text style={styles.emptyDescription}>
        Create your first collection to organize your bookmarked questions
      </Text>
      <TouchableOpacity
        style={styles.emptyButton}
        onPress={() => setShowCreateModal(true)}
        accessibilityLabel="Create first collection"
        accessibilityRole="button"
      >
        <Ionicons name="add" size={24} color={Colors.background.secondary} />
        <Text style={styles.emptyButtonText}>Create Collection</Text>
      </TouchableOpacity>
    </View>
  );

  const renderLoadingState = () => (
    <View style={styles.loadingState}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.loadingText}>Loading collections...</Text>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorState}>
      <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
      <Text style={styles.errorTitle}>Error Loading Collections</Text>
      <Text style={styles.errorDescription}>{error}</Text>
      <TouchableOpacity
        style={styles.retryButton}
        onPress={loadData}
        accessibilityLabel="Retry loading collections"
        accessibilityRole="button"
      >
        <Ionicons name="refresh" size={24} color={Colors.background.secondary} />
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  const filteredCollections = filterAndSortCollections();

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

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
        <Text style={styles.headerTitle}>Bookmark Collections</Text>
        <TouchableOpacity
          onPress={() => setShowCreateModal(true)}
          accessibilityLabel="Create new collection"
          accessibilityRole="button"
        >
          <Ionicons name="add" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Search and Filters */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={Colors.text.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search collections..."
            placeholderTextColor={Colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Search collections"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={20} color={Colors.text.secondary} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <TouchableOpacity
              style={[styles.filterChip, sortBy === 'recent' && styles.activeFilter]}
              onPress={() => setSortBy('recent')}
            >
              <Text style={[styles.filterChipText, sortBy === 'recent' && styles.activeFilterText]}>
                Recent
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterChip, sortBy === 'name' && styles.activeFilter]}
              onPress={() => setSortBy('name')}
            >
              <Text style={[styles.filterChipText, sortBy === 'name' && styles.activeFilterText]}>
                Name
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterChip, sortBy === 'bookmarkCount' && styles.activeFilter]}
              onPress={() => setSortBy('bookmarkCount')}
            >
              <Text style={[styles.filterChipText, sortBy === 'bookmarkCount' && styles.activeFilterText]}>
                Most Bookmarks
              </Text>
            </TouchableOpacity>
          </ScrollView>

          <TouchableOpacity
            style={styles.viewToggle}
            onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            accessibilityLabel={`Switch to ${viewMode === 'grid' ? 'list' : 'grid'} view`}
          >
            <Ionicons
              name={viewMode === 'grid' ? 'list-outline' : 'grid-outline'}
              size={24}
              color={Colors.primary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      {isLoading ? (
        renderLoadingState()
      ) : error ? (
        renderErrorState()
      ) : filteredCollections.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={filteredCollections}
          renderItem={viewMode === 'grid' ? renderCollectionCard : renderCollectionListItem}
          keyExtractor={(item) => item.id}
          numColumns={viewMode === 'grid' ? 2 : 1}
          key={viewMode} // Force re-render when changing view mode
          contentContainerStyle={[
            styles.listContent,
            viewMode === 'grid' && styles.gridContent,
          ]}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Create Collection Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Collection</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Collection Name *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Enter collection name"
                  placeholderTextColor={Colors.text.tertiary}
                  value={collectionName}
                  onChangeText={setCollectionName}
                  accessibilityLabel="Collection name"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Description</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  placeholder="Enter description (optional)"
                  placeholderTextColor={Colors.text.tertiary}
                  value={collectionDescription}
                  onChangeText={setCollectionDescription}
                  multiline
                  numberOfLines={3}
                  accessibilityLabel="Collection description"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Color</Text>
                <View style={styles.colorPicker}>
                  {['#0E5F9F', '#22C55E', '#FF8C42', '#EF4444', '#8B5CF6', '#EC4899'].map((color) => (
                    <TouchableOpacity
                      key={color}
                      style={[styles.colorOption, { backgroundColor: color }]}
                      onPress={() => setCollectionColor(color)}
                    >
                      {collectionColor === color && (
                        <Ionicons name="checkmark" size={20} color={Colors.background.secondary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleCreateCollection}
              >
                <Text style={styles.confirmButtonText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Collection Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Collection</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Collection Name *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Enter collection name"
                  placeholderTextColor={Colors.text.tertiary}
                  value={collectionName}
                  onChangeText={setCollectionName}
                  accessibilityLabel="Collection name"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Description</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  placeholder="Enter description (optional)"
                  placeholderTextColor={Colors.text.tertiary}
                  value={collectionDescription}
                  onChangeText={setCollectionDescription}
                  multiline
                  numberOfLines={3}
                  accessibilityLabel="Collection description"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Color</Text>
                <View style={styles.colorPicker}>
                  {['#0E5F9F', '#22C55E', '#FF8C42', '#EF4444', '#8B5CF6', '#EC4899'].map((color) => (
                    <TouchableOpacity
                      key={color}
                      style={[styles.colorOption, { backgroundColor: color }]}
                      onPress={() => setCollectionColor(color)}
                    >
                      {collectionColor === color && (
                        <Ionicons name="checkmark" size={20} color={Colors.background.secondary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setShowEditModal(false);
                  setSelectedCollection(null);
                  resetForm();
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleUpdateCollection}
              >
                <Text style={styles.confirmButtonText}>Update</Text>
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
            <Text style={styles.confirmTitle}>Delete Collection?</Text>
            <Text style={styles.confirmMessage}>
              Are you sure you want to delete &quot;{selectedCollection?.name}&quot;? This action cannot be undone.
              Bookmarks will be kept but removed from this collection.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.cancelConfirmButton]}
                onPress={() => {
                  setShowDeleteConfirm(false);
                  setSelectedCollection(null);
                }}
              >
                <Text style={styles.cancelConfirmText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.deleteConfirmButton]}
                onPress={handleDeleteCollection}
              >
                <Text style={styles.deleteConfirmText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Move Bookmark Modal */}
      <Modal
        visible={showMoveModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowMoveModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Move to Collection</Text>
              <TouchableOpacity onPress={() => setShowMoveModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <TouchableOpacity
                style={styles.moveOption}
                onPress={() => handleMoveBookmark('')}
              >
                <Ionicons name="bookmark-outline" size={24} color={Colors.text.secondary} />
                <View style={styles.moveOptionContent}>
                  <Text style={styles.moveOptionTitle}>No Collection</Text>
                  <Text style={styles.moveOptionDescription}>Remove from current collection</Text>
                </View>
              </TouchableOpacity>

              {collections.map((collection) => (
                <TouchableOpacity
                  key={collection.id}
                  style={styles.moveOption}
                  onPress={() => handleMoveBookmark(collection.id)}
                >
                  <View style={[styles.moveColorDot, { backgroundColor: collection.color || Colors.primary }]} />
                  <View style={styles.moveOptionContent}>
                    <Text style={styles.moveOptionTitle}>{collection.name}</Text>
                    <Text style={styles.moveOptionDescription}>
                      {collection.bookmarkIds.length} bookmarks
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },

  // Search Section
  searchSection: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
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
    marginBottom: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    marginLeft: Spacing.xs,
    fontSize: 16,
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.ui.cardShadow,
    marginRight: Spacing.xs,
  },
  activeFilter: {
    backgroundColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  activeFilterText: {
    color: Colors.background.secondary,
    fontWeight: '600',
  },
  viewToggle: {
    padding: Spacing.xs,
  },

  // List Content
  listContent: {
    padding: Spacing.md,
  },
  gridContent: {
    paddingHorizontal: Spacing.md,
  },
  gridRow: {
    justifyContent: 'space-between',
  },

  // Grid Card
  collectionCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderLeftWidth: 4,
    ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  colorIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: Spacing.xs,
  },
  collectionName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    flex: 1,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  collectionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: Spacing.sm,
    lineHeight: 20,
  },
  cardStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  lastUpdated: {
    fontSize: 12,
    color: Colors.text.tertiary,
    fontFamily: Typography.body.fontFamily,
  },

  // List Item
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderLeftWidth: 4,
  },
  listColorStrip: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: Spacing.sm,
  },
  listContentFlex: {
    flex: 1,
  },
  listName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: 4,
  },
  listStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listStatText: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },
  listStatSeparator: {
    marginHorizontal: Spacing.xs,
    color: Colors.text.tertiary,
  },
  listActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },

  // Empty State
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
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  emptyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
    fontFamily: Typography.body.fontFamily,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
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
    height: 80,
    textAlignVertical: 'top',
  },
  colorPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  colorOption: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.ui.border,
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

  // Move Options
  moveOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.ui.cardShadow,
    marginBottom: Spacing.sm,
  },
  moveColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: Spacing.md,
  },
  moveOptionContent: {
    flex: 1,
  },
  moveOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    fontFamily: Typography.body.fontFamily,
    marginBottom: 2,
  },
  moveOptionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontFamily: Typography.body.fontFamily,
  },
});