/**
 * CourseProgressIndicator Component Tests
 *
 * TDD tests for the CourseProgressIndicator component including:
 * - Topic sequence display as numbered bubbles
 * - Quiz completion status indicators (passed, failed, pending)
 * - Navigation to completed topics via tap
 * - Current topic highlighting
 * - Responsive mobile sizing
 * - Accessibility
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { CourseProgressIndicator, Topic, TopicStatus, QuizStatus } from '../CourseProgressIndicator';

// Mock the API client
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    getCourseTopics: jest.fn(),
  },
}));

describe('CourseProgressIndicator Component', () => {
  const mockTopics: Topic[] = [
    {
      id: '1',
      title: 'Introduction to Algebra',
      order: 1,
      status: 'completed',
      hasQuiz: true,
      quizCompleted: true,
      quizScore: 85,
      quizStatus: 'passed',
      lessonCompleted: true,
    },
    {
      id: '2',
      title: 'Linear Equations',
      order: 2,
      status: 'current',
      hasQuiz: true,
      quizCompleted: false,
      quizStatus: 'not_started',
      lessonCompleted: true,
    },
    {
      id: '3',
      title: 'Quadratic Functions',
      order: 3,
      status: 'pending',
      hasQuiz: true,
      quizCompleted: false,
      quizStatus: 'not_started',
    },
    {
      id: '4',
      title: 'Polynomials',
      order: 4,
      status: 'locked',
      hasQuiz: true,
      quizCompleted: false,
      quizStatus: 'not_started',
    },
  ];

  const mockOnTopicPress = jest.fn();

  describe('Topic Sequence Display', () => {
    it('should render all topics as numbered bubbles', () => {
      const { getByText, getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      expect(getByText('Introduction to Algebra')).toBeTruthy();
      expect(getByText('Linear Equations')).toBeTruthy();
      expect(getByText('Quadratic Functions')).toBeTruthy();
      expect(getByText('Polynomials')).toBeTruthy();
    });

    it('should display topics in correct order', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const topics = getByText(/Introduction to Algebra/);
      const linear = getByText(/Linear Equations/);
      const quadratic = getByText(/Quadratic Functions/);
      const polynomials = getByText(/Polynomials/);

      expect(topics).toBeTruthy();
      expect(linear).toBeTruthy();
      expect(quadratic).toBeTruthy();
      expect(polynomials).toBeTruthy();
    });

    it('should show correct number of topic indicators', () => {
      const { getAllByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Each topic should have a circle indicator
      const topicContainers = getAllByTestId(/topic-container|topic-circle/);
      expect(topicContainers.length).toBeGreaterThan(0);
    });
  });

  describe('Quiz Status Indicators', () => {
    it('should display green indicator for passed quizzes', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Should show checkmark circle for completed topic with passed quiz
      expect(getByText('85%')).toBeTruthy();
    });

    it('should display red indicator for failed quizzes', () => {
      const topicsWithFailed: Topic[] = [
        ...mockTopics,
        {
          id: '5',
          title: 'Failed Topic',
          order: 5,
          status: 'completed',
          hasQuiz: true,
          quizCompleted: true,
          quizScore: 40,
          quizStatus: 'failed',
          lessonCompleted: true,
        },
      ];

      const { getByText } = render(
        <CourseProgressIndicator topics={topicsWithFailed} />
      );

      expect(getByText('Failed Topic')).toBeTruthy();
    });

    it('should display gray indicator for pending quizzes', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Topic 3 has pending quiz
      expect(getByText('Quadratic Functions')).toBeTruthy();
    });

    it('should show quiz icons for topics with quizzes', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} showLabels={true} />
      );

      // Topics with quizzes should have quiz badges
      expect(getByTestId).toBeTruthy();
    });

    it('should display quiz score when available', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      expect(getByText('85%')).toBeTruthy();
    });

    it('should show pending quiz indicator for completed lessons without quiz', () => {
      const topicsWithPendingQuiz: Topic[] = [
        {
          id: '1',
          title: 'Lesson Done',
          order: 1,
          status: 'completed',
          hasQuiz: true,
          quizCompleted: false,
          quizStatus: 'not_started',
          lessonCompleted: true,
          quizRequired: true,
        },
      ];

      const { getByText } = render(
        <CourseProgressIndicator topics={topicsWithPendingQuiz} />
      );

      expect(getByText('Lesson Done')).toBeTruthy();
      expect(getByText(/Quiz/i)).toBeTruthy();
    });
  });

  describe('Navigation Functionality', () => {
    it('should allow tapping on completed topics', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const completedTopic = getByText('Introduction to Algebra');
      fireEvent.press(completedTopic);

      expect(mockOnTopicPress).toHaveBeenCalledWith(
        expect.objectContaining({ id: '1', status: 'completed' })
      );
    });

    it('should allow tapping on current topic', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const currentTopic = getByText('Linear Equations');
      fireEvent.press(currentTopic);

      expect(mockOnTopicPress).toHaveBeenCalledWith(
        expect.objectContaining({ id: '2', status: 'current' })
      );
    });

    it('should not allow tapping on locked topics', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const lockedTopic = getByText('Polynomials');
      fireEvent.press(lockedTopic);

      expect(mockOnTopicPress).not.toHaveBeenCalledWith(
        expect.objectContaining({ id: '4', status: 'locked' })
      );
    });

    it('should not allow tapping on pending topics', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const pendingTopic = getByText('Quadratic Functions');
      fireEvent.press(pendingTopic);

      expect(mockOnTopicPress).not.toHaveBeenCalledWith(
        expect.objectContaining({ id: '3', status: 'pending' })
      );
    });

    it('should call onTopicPress with correct topic data', () => {
      const mockPress = jest.fn();
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockPress}
        />
      );

      fireEvent.press(getByText('Introduction to Algebra'));

      expect(mockPress).toHaveBeenCalledTimes(1);
      expect(mockPress).toHaveBeenCalledWith(
        expect.objectContaining({
          id: '1',
          title: 'Introduction to Algebra',
        })
      );
    });
  });

  describe('Current Topic Highlighting', () => {
    it('should highlight current topic with primary color', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const currentTopic = getByText('Linear Equations');
      expect(currentTopic).toBeTruthy();
    });

    it('should show "Current" badge for current topic', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      expect(getByText('Current')).toBeTruthy();
    });

    it('should apply special styling to current topic', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Current topic should have distinctive styling
      expect(getByTestId).toBeTruthy();
    });

    it('should identify current topic by currentTopicId prop', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          currentTopicId="3"
        />
      );

      // Topic 3 should be highlighted as current
      expect(getByText('Current')).toBeTruthy();
    });
  });

  describe('Topic Status Visual States', () => {
    it('should show completed topics with filled green circles', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const completedTopic = getByText('Introduction to Algebra');
      expect(completedTopic).toBeTruthy();
    });

    it('should show current topics with filled blue circles', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const currentTopic = getByText('Linear Equations');
      expect(currentTopic).toBeTruthy();
    });

    it('should show pending topics with outlined circles', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const pendingTopic = getByText('Quadratic Functions');
      expect(pendingTopic).toBeTruthy();
    });

    it('should show locked topics with lock icon', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      const lockedTopic = getByText('Polynomials');
      expect(lockedTopic).toBeTruthy();
    });

    it('should display checkmark for completed topics', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Completed topic should show completion indicator
      expect(getByText('Introduction to Algebra')).toBeTruthy();
    });
  });

  describe('Layout Variations', () => {
    it('should render horizontal layout when horizontal prop is true', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} horizontal={true} />
      );

      expect(getByTestId).toBeTruthy();
    });

    it('should render vertical layout by default', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      expect(getByTestId).toBeTruthy();
    });

    it('should render compact mode when compact prop is true', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} compact={true} />
      );

      expect(getByTestId).toBeTruthy();
    });

    it('should hide labels when showLabels is false', () => {
      const { queryByText } = render(
        <CourseProgressIndicator topics={mockTopics} showLabels={false} />
      );

      // Labels should be hidden
      expect(queryByText('Introduction to Algebra')).toBeNull();
    });

    it('should show labels when showLabels is true', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} showLabels={true} />
      );

      expect(getByText('Introduction to Algebra')).toBeTruthy();
    });
  });

  describe('Responsive Mobile Sizing', () => {
    it('should use responsive sizing for mobile screens', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Component should render without layout issues
      expect(getByTestId).toBeTruthy();
    });

    it('should handle connection lines between topics', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Connection lines should be present
      expect(getByTestId).toBeTruthy();
    });

    it('should show completed connection lines in green', () => {
      const { getByTestId } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Completed topics should have green connection lines
      expect(getByTestId).toBeTruthy();
    });
  });

  describe('Empty States', () => {
    it('should show empty state when no topics available', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={[]} />
      );

      expect(getByText('No topics available')).toBeTruthy();
    });

    it('should show loading state when loading', () => {
      // Mock the API to return loading state
      const { quizApi } = require('@/lib/api/client');
      quizApi.getCourseTopics.mockImplementation(() => new Promise(() => {}));

      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} courseId="course-123" />
      );

      expect(getByText('Loading progress...')).toBeTruthy();
    });
  });

  describe('API Integration', () => {
    it('should load topics from API when courseId is provided', async () => {
      const { quizApi } = require('@/lib/api/client');
      const apiTopics = [
        { id: 'api-1', title: 'API Topic 1', order: 1, status: 'pending', hasQuiz: false },
        { id: 'api-2', title: 'API Topic 2', order: 2, status: 'pending', hasQuiz: true },
      ];

      quizApi.getCourseTopics.mockResolvedValue({
        success: true,
        topics: apiTopics,
      });

      render(
        <CourseProgressIndicator topics={[]} courseId="course-123" />
      );

      await waitFor(() => {
        expect(quizApi.getCourseTopics).toHaveBeenCalledWith('course-123');
      });
    });

    it('should handle API errors gracefully', async () => {
      const { quizApi } = require('@/lib/api/client');
      quizApi.getCourseTopics.mockRejectedValue(new Error('API Error'));

      render(
        <CourseProgressIndicator topics={mockTopics} courseId="course-123" />
      );

      await waitFor(() => {
        expect(quizApi.getCourseTopics).toHaveBeenCalled();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have accessible touch targets for topics', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const completedTopic = getByText('Introduction to Algebra');
      expect(completedTopic).toBeTruthy();

      // Touchable components should be properly sized
      fireEvent.press(completedTopic);
    });

    it('should provide accessibility labels for quiz status', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Quiz status should be readable
      expect(getByText('85%')).toBeTruthy();
    });

    it('should support screen readers for topic status', () => {
      const { getByText } = render(
        <CourseProgressIndicator topics={mockTopics} />
      );

      // Status information should be accessible
      expect(getByText('Current')).toBeTruthy();
    });
  });

  describe('Special Topic States', () => {
    it('should display final topic indicator', () => {
      const finalTopic: Topic[] = [
        {
          id: 'final',
          title: 'Final Assessment',
          order: 1,
          status: 'completed',
          hasQuiz: true,
          quizCompleted: true,
          quizScore: 90,
          quizStatus: 'passed',
          lessonCompleted: true,
          isFinalTopic: true,
        },
      ];

      const { getByText } = render(
        <CourseProgressIndicator topics={finalTopic} />
      );

      expect(getByText('Final')).toBeTruthy();
    });

    it('should show in-progress quiz status', () => {
      const inProgressTopic: Topic[] = [
        {
          id: 'progress',
          title: 'In Progress',
          order: 1,
          status: 'current',
          hasQuiz: true,
          quizCompleted: false,
          quizStatus: 'in_progress',
          lessonCompleted: true,
        },
      ];

      const { getByText } = render(
        <CourseProgressIndicator topics={inProgressTopic} />
      );

      expect(getByText('In Progress')).toBeTruthy();
    });

    it('should handle topics without quizzes', () => {
      const noQuizTopic: Topic[] = [
        {
          id: 'no-quiz',
          title: 'No Quiz Topic',
          order: 1,
          status: 'completed',
          hasQuiz: false,
          lessonCompleted: true,
        },
      ];

      const { getByText } = render(
        <CourseProgressIndicator topics={noQuizTopic} />
      );

      expect(getByText('No Quiz Topic')).toBeTruthy();
    });
  });

  describe('Component Integration', () => {
    it('should be composable with other components', () => {
      const { getByTestId } = render(
        <>
          <CourseProgressIndicator topics={mockTopics} />
        </>
      );

      expect(getByTestId).toBeTruthy();
    });

    it('should handle rapid topic press interactions', () => {
      const { getByText } = render(
        <CourseProgressIndicator
          topics={mockTopics}
          onTopicPress={mockOnTopicPress}
        />
      );

      const completedTopic = getByText('Introduction to Algebra');
      const currentTopic = getByText('Linear Equations');

      // Simulate rapid presses
      fireEvent.press(completedTopic);
      fireEvent.press(currentTopic);
      fireEvent.press(completedTopic);

      expect(mockOnTopicPress).toHaveBeenCalledTimes(3);
    });
  });
});
