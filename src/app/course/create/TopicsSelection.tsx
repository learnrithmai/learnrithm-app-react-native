/**
 * Topics Selection Page
 *
 * User selects topics and subtopics for their course.
 */

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import AppButton from '@/components/AppButton';
import * as Haptics from 'expo-haptics';
import { aiApi } from '@/lib/api/aiApi';

interface Subtopic {
  id: string;
  name: string;
}

interface Topic {
  id: string;
  name: string;
  subtopics: Subtopic[];
}

export default function TopicsSelection() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, updateMultiple } = useCourseCreation();

  const { courseSubject, focusAreas, educationLevel } = state;

  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [aiTopics, setAiTopics] = useState<Topic[] | null>(null);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);
  const [topicsError, setTopicsError] = useState<string | null>(null);
  // Double-tap protection (BUG-018 class): a second press before the
  // navigation commits pushed the generation screen TWICE — two mounts, two
  // identical generateCourse fires. The AI layer now de-dupes in-flight
  // identical requests, and this ref kills the duplicate push at the source.
  const isNavigatingRef = useRef(false);

  // Fetch AI-generated topics
  useEffect(() => {
    const fetchAITopics = async () => {
      if (focusAreas.length === 0) return;

      setIsLoadingTopics(true);
      setTopicsError(null);

      try {
        const topicsData = await aiApi.generateTopics({
          courseName: courseSubject || 'General Course',
          description: `Focus areas: ${focusAreas.join(', ')}`,
          educationLevel: educationLevel || 'High School',
          numberOfTopics: 5,
          focusAreas: focusAreas
        });

        // Transform AI response to match our Topic interface
        const transformedTopics: Topic[] = (topicsData.topics || []).map((aiTopic: any, index: number) => ({
          id: `ai-topic-${index}`,
          name: aiTopic.title || `Topic ${index + 1}`,
          subtopics: (aiTopic.subtopics || []).map((subtopic: any, subIndex: number) => ({
            id: `ai-topic-${index}-sub-${subIndex}`,
            name: typeof subtopic === 'string' ? subtopic : (subtopic.title || `Subtopic ${subIndex + 1}`)
          }))
        }));

        setAiTopics(transformedTopics);
      } catch (error) {
        console.error('Error fetching AI topics:', error);
        setTopicsError('Failed to generate topics. Using fallback.');
        // Fallback to basic topics
        setAiTopics(generateFallbackTopics());
      } finally {
        setIsLoadingTopics(false);
      }
    };

    fetchAITopics();
  }, [focusAreas, courseSubject, educationLevel]);

  // Generate fallback topics if AI fails
  const generateFallbackTopics = (): Topic[] => {
    return focusAreas.map((area, index) => ({
      id: `fallback-topic-${index}`,
      name: area,
      subtopics: [
        { id: `fallback-topic-${index}-sub-1`, name: 'Introduction' },
        { id: `fallback-topic-${index}-sub-2`, name: 'Core Concepts' },
        { id: `fallback-topic-${index}-sub-3`, name: 'Advanced Topics' },
        { id: `fallback-topic-${index}-sub-4`, name: 'Practical Applications' }
      ]
    }));
  };

  // Use AI topics or fallback to hardcoded if not loaded yet
  const topics: Topic[] = useMemo(() => {
    if (aiTopics && aiTopics.length > 0) {
      return aiTopics;
    }

    // Fallback to basic generation if no AI topics
    const baseTopics: Topic[] = [];

    // Generate topics based on focus areas
    focusAreas.forEach((area, index) => {
      baseTopics.push({
        id: `topic-${index}`,
        name: area,
        subtopics: [
          { id: `topic-${index}-sub-1`, name: 'Introduction' },
          { id: `topic-${index}-sub-2`, name: 'Core Concepts' },
          { id: `topic-${index}-sub-3`, name: 'Advanced Topics' },
          { id: `topic-${index}-sub-4`, name: 'Practical Applications' },
          { id: `topic-${index}-sub-5`, name: 'Review & Practice' },
        ],
      });
    });

    // Add some general topics if focus areas are limited
    if (baseTopics.length < 3) {
      const generalTopics = ['Fundamentals', 'Core Concepts', 'Advanced Topics'];
      generalTopics.forEach((topicName, index) => {
        if (!baseTopics.find(t => t.name === topicName)) {
          baseTopics.push({
            id: `general-topic-${index}`,
            name: topicName,
            subtopics: [
              { id: `general-topic-${index}-sub-1`, name: 'Overview' },
              { id: `general-topic-${index}-sub-2`, name: 'Key Concepts' },
              { id: `general-topic-${index}-sub-3`, name: 'Applications' },
            ],
          });
        }
      });
    }

    return baseTopics;
  }, [aiTopics, focusAreas]);

  const selectedSubtopicsCount = useMemo(() => {
    let count = 0;
    topics.forEach((topic) => {
      topic.subtopics.forEach((subtopic) => {
        if (selectedTopics.has(subtopic.id)) {
          count++;
        }
      });
    });
    return count;
  }, [selectedTopics, topics]);

  const canProceed = useMemo(() => {
    return selectedSubtopicsCount >= 3;
  }, [selectedSubtopicsCount]);

  const toggleTopicExpansion = (topicId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpandedTopics((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(topicId)) {
        newSet.delete(topicId);
      } else {
        newSet.add(topicId);
      }
      return newSet;
    });
  };

  const toggleSubtopicSelection = (subtopicId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedTopics((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(subtopicId)) {
        newSet.delete(subtopicId);
      } else {
        newSet.add(subtopicId);
      }
      return newSet;
    });
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;

    // Save selected topics with their subtopics to context
    const selectedTopicsData: { id: string; name: string; subtopics: string[] }[] = [];

    topics.forEach((topic) => {
      const selectedSubtopicsInTopic = topic.subtopics
        .filter((subtopic) => selectedTopics.has(subtopic.id))
        .map((subtopic) => subtopic.name);

      if (selectedSubtopicsInTopic.length > 0) {
        selectedTopicsData.push({
          id: topic.id,
          name: topic.name,
          subtopics: selectedSubtopicsInTopic
        });
      }
    });

    updateMultiple({
      selectedSubtopics: selectedTopicsData
    });

    router.push('/course/create/CourseCreatedSuccess');
    // Re-arm shortly after the push settles; if the user navigates back the
    // button works again, but a same-tick second press is swallowed.
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1500);
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace('/courses');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleBack}
          activeOpacity={0.6}
        >
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Select Topics</Text>
          <Text style={styles.subtitle}>
            Choose at least 3 topics from your course. You can expand each topic to see subtopics.
          </Text>
        </View>

        {/* Selection Count */}
        <View style={styles.selectionCount}>
          <Text style={styles.selectionCountText}>
            {selectedSubtopicsCount} subtopic{selectedSubtopicsCount !== 1 ? 's' : ''} selected
          </Text>
          <Text style={styles.selectionCountSubtext}>(Minimum 3 required)</Text>
        </View>

        {/* Topics List */}
        <View style={styles.topicsContainer}>
          {isLoadingTopics ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#4F46E5" />
              <Text style={styles.loadingText}>Generating topics with AI...</Text>
            </View>
          ) : (
            <>
              {topicsError && (
                /* AI topics failed — show WHY, but the fallback topic list
                   below stays selectable. The old ternary REPLACED the list
                   with the error box, dead-ending the wizard (BUG-018 class:
                   a generation error must surface, not strand). */
                <View style={styles.errorContainer}>
                  <Ionicons name="alert-circle" size={24} color={Colors.text.secondary} />
                  <Text style={styles.errorText}>{topicsError}</Text>
                </View>
              )}
              {topics.map((topic) => {
            const isExpanded = expandedTopics.has(topic.id);
            const selectedSubtopicsInTopic = topic.subtopics.filter((subtopic) =>
              selectedTopics.has(subtopic.id)
            ).length;

            return (
              <View key={topic.id} style={styles.topicCard}>
                <TouchableOpacity
                  style={styles.topicHeader}
                  onPress={() => toggleTopicExpansion(topic.id)}
                  activeOpacity={0.8}
                >
                  <View style={styles.topicInfo}>
                    <View style={[styles.topicIcon, { backgroundColor: Colors.primary + '20' }]}>
                      <Text style={styles.topicEmoji}>📚</Text>
                    </View>
                    <View>
                      <Text style={styles.topicName}>{topic.name}</Text>
                      <Text style={styles.topicSubtext}>
                        {selectedSubtopicsInTopic > 0
                          ? `${selectedSubtopicsInTopic}/${topic.subtopics.length} selected`
                          : `${topic.subtopics.length} subtopics`
                        }
                      </Text>
                    </View>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={Colors.text.secondary}
                  />
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.subtopicsList}>
                    {topic.subtopics.map((subtopic) => {
                      const isSelected = selectedTopics.has(subtopic.id);
                      return (
                        <TouchableOpacity
                          key={subtopic.id}
                          style={[styles.subtopicItem, isSelected && styles.subtopicItemSelected]}
                          onPress={() => toggleSubtopicSelection(subtopic.id)}
                          activeOpacity={0.8}
                        >
                          <View style={[styles.subtopicCheckbox, isSelected && styles.subtopicCheckboxSelected]}>
                            {isSelected && (
                              <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                            )}
                          </View>
                          <Text style={[styles.subtopicText, isSelected && styles.subtopicTextSelected]}>
                            {subtopic.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
              })}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <AppButton
          title="Create Course"
          onPress={handleContinue}
          disabled={!canProceed}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  topBar: { paddingHorizontal: Spacing.sm, paddingTop: Spacing.sm, paddingBottom: Spacing.xs, height: 50 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  scrollView: { flex: 1 },
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  title: { fontFamily: 'Urbanist_600SemiBold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  selectionCount: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.primaryLight, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, marginHorizontal: Spacing.md, marginBottom: Spacing.lg, borderRadius: 12 },
  selectionCountText: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.primary, fontWeight: '700' },
  selectionCountSubtext: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.secondary },
  topicsContainer: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  topicCard: { backgroundColor: Colors.background.secondary, borderRadius: 16, marginBottom: Spacing.md, overflow: 'hidden' },
  topicHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  topicInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  topicIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  topicEmoji: { fontSize: 20 },
  topicName: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.primary, fontWeight: '700', marginBottom: 2 },
  topicSubtext: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.secondary },
  subtopicsList: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  subtopicItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm, marginBottom: Spacing.sm },
  subtopicItemSelected: { backgroundColor: Colors.primaryLight + '30', borderRadius: 8, paddingHorizontal: Spacing.sm },
  subtopicCheckbox: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.ui.border, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.sm },
  subtopicCheckboxSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  subtopicText: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.primary },
  subtopicTextSelected: { color: Colors.primary, fontWeight: '600' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  loadingContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.xl },
  loadingText: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, marginLeft: Spacing.md },
  errorContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.lg, backgroundColor: Colors.ui.error + '10', borderRadius: 12, marginBottom: Spacing.md },
  errorText: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, marginLeft: Spacing.md, textAlign: 'center' },
});
