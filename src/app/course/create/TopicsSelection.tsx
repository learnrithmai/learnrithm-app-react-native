/**
 * Topics Selection Page
 *
 * User selects topics and subtopics for their course.
 */

import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import * as Haptics from 'expo-haptics';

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
  const { state } = useCourseCreation();

  const { courseSubject, focusAreas } = state;

  const [selectedTopics, setSelectedTopics] = useState<Set<string>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());

  // Generate topics based on subject and focus areas
  const topics: Topic[] = useMemo(() => {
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
  }, [focusAreas]);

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
    router.push('/course/create/CourseCreatedSuccess');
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
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.button, !canProceed && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!canProceed}
        >
          <Text style={styles.buttonText}>Create Course</Text>
        </TouchableOpacity>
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
  title: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  selectionCount: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.primaryLight, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, marginHorizontal: Spacing.md, marginBottom: Spacing.lg, borderRadius: 12 },
  selectionCountText: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.primary, fontWeight: '700' },
  selectionCountSubtext: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: Colors.text.secondary },
  topicsContainer: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  topicCard: { backgroundColor: Colors.background.secondary, borderRadius: 16, marginBottom: Spacing.md, overflow: 'hidden' },
  topicHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  topicInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  topicIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  topicEmoji: { fontSize: 20 },
  topicName: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.primary, fontWeight: '700', marginBottom: 2 },
  topicSubtext: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: Colors.text.secondary },
  subtopicsList: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  subtopicItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm, marginBottom: Spacing.sm },
  subtopicItemSelected: { backgroundColor: Colors.primaryLight + '30', borderRadius: 8, paddingHorizontal: Spacing.sm },
  subtopicCheckbox: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.ui.border, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.sm },
  subtopicCheckboxSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  subtopicText: { flex: 1, fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.primary },
  subtopicTextSelected: { color: Colors.primary, fontWeight: '600' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  button: { backgroundColor: Colors.primary, borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 6 },
  buttonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  buttonDisabled: { opacity: 0.5 },
});
