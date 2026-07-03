# Theory Storage Integration Guide

## Quick Overview

The `TheoryStorageService` provides simple local storage for raw theory content that can be used directly for AI quiz generation.

**Key Methods:**
- `storeTheories(courseId, topics)` - Store all theories when course loads
- `getTheory(courseId, topicId)` - Get theory for quiz generation  
- `clearCourse(courseId)` - Cleanup when course is exited

## Integration Points

### 1. Course Detail Screen

**File:** `src/app/course/detail/[id].tsx`

**Add this when topics are loaded:**

```typescript
import { TheoryStorageService } from '@/services/theoryStorageService';

// Inside fetchCourseTopics function
const fetchCourseTopics = async (courseId: string) => {
  try {
    // Existing topic fetching
    const topics = await progressTracking.getCourseTopics(courseId);

    // NEW: Store theories locally
    await TheoryStorageService.storeTheories(courseId, topics);
    console.log('[Course] Stored theories for offline quiz generation');

    const formattedTopics = topics.map((topic, index) => ({
      // ... existing formatting
    }));

    setCourseTopics(formattedTopics);
  } catch (error) {
    console.error('Error storing theories:', error);
    // Continue without local storage - non-critical feature
  }
};
```

**Add cleanup when course is exited:**

```typescript
useEffect(() => {
  return () => {
    // Cleanup theories when leaving course
    if (course?.id) {
      TheoryStorageService.clearCourse(course.id).catch(error => {
        console.warn('[Course] Failed to cleanup theories:', error);
      });
    }
  };
}, [course?.id]);
```

### 2. Lesson Screen Quiz Generation

**File:** `src/app/course/lesson/index.tsx`

**Update the quiz generation to use stored theory:**

```typescript
import { TheoryStorageService } from '@/services/theoryStorageService';

// Inside handleGenerateQuiz function
const handleGenerateQuiz = async () => {
  try {
    // NEW: Try to get stored theory first
    const storedTheory = await TheoryStorageService.getTheory(courseId, lesson.id);

    // Use stored theory, or fall back to current lesson theory
    const theoryContent = storedTheory || lesson?.theory || lesson?.content || '';

    console.log('[Quiz] Using theory for quiz generation, length:', theoryContent.length);

    const quizResponse = await quizApi.generateTopicQuiz(lesson.id, theoryContent);

    // ... rest of quiz handling logic
  } catch (error) {
    console.error('[Quiz] Generation failed:', error);
    // ... error handling
  }
};
```

## Data Flow

```
Course Loaded → TheoryStorageService.storeTheories()
                  ↓
         AsyncStorage (theory-{courseId}-{topicId})
                  ↓
         Lesson Screen → TheoryStorageService.getTheory()
                  ↓
         quizApi.generateTopicQuiz(topicId, rawTheory)
                  ↓
         Course Exited → TheoryStorageService.clearCourse()
```

## Usage Example

```typescript
// When course topics are loaded
const topics = await progressTracking.getCourseTopics('course123');
await TheoryStorageService.storeTheories('course123', topics);

// When generating quiz
const theory = await TheoryStorageService.getTheory('course123', 'topic456');
await quizApi.generateTopicQuiz('topic456', theory);

// When leaving course
await TheoryStorageService.clearCourse('course123');
```

## Error Handling

The service is designed to be non-critical:

- If storage fails, quiz generation falls back to current lesson theory
- If retrieval fails, uses lesson's current theory content
- No error shown to user - transparent fallback behavior

## Storage Structure

```
theory-course123-topic456       → Raw theory content string
theory-metadata-course123       → { courseId, topicIds[], storedAt }
```

**Simple and straightforward - just raw theory storage!**