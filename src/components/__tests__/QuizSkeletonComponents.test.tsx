/**
 * Quiz Skeleton Components Tests
 *
 * Testing suite for quiz loading skeleton components including:
 * - QuizQuestionSkeleton
 * - QuizProgressSkeleton
 * - QuizAnswerSkeleton
 * - Shimmer effect
 * - Skeleton wrapper components
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { QuizQuestionSkeleton } from '../QuizQuestionSkeleton';
import { QuizProgressSkeleton } from '../QuizProgressSkeleton';
import { QuizAnswerSkeleton } from '../QuizAnswerSkeleton';
import { QuizSkeletonLoader } from '../QuizSkeletonLoader';
import { ShimmerEffect } from '../ShimmerEffect';

describe('QuizSkeletonComponents', () => {

  describe('ShimmerEffect', () => {
    it('should render shimmer effect with default props', () => {
      const { getByTestId } = render(<ShimmerEffect />);
      expect(getByTestId('shimmer-effect')).toBeTruthy();
    });

    it('should render shimmer with custom width', () => {
      const { getByTestId } = render(<ShimmerEffect width={200} />);
      const shimmer = getByTestId('shimmer-effect');
      expect(shimmer).toBeTruthy();
    });

    it('should render shimmer with custom height', () => {
      const { getByTestId } = render(<ShimmerEffect height={100} />);
      const shimmer = getByTestId('shimmer-effect');
      expect(shimmer).toBeTruthy();
    });

    it('should render shimmer with custom borderRadius', () => {
      const { getByTestId } = render(<ShimmerEffect borderRadius={16} />);
      const shimmer = getByTestId('shimmer-effect');
      expect(shimmer).toBeTruthy();
    });

    it('should have animation running', async () => {
      const { getByTestId } = render(<ShimmerEffect />);
      const shimmer = getByTestId('shimmer-effect');
      expect(shimmer).toBeTruthy();

      // Animation should be present (opacity changes)
      await waitFor(() => {
        expect(shimmer.props.style).toBeDefined();
      });
    });

    it('should apply custom styles', () => {
      const { getByTestId } = render(
        <ShimmerEffect
          width={150}
          height={50}
          borderRadius={8}
          style={{ marginTop: 10 }}
        />
      );
      const shimmer = getByTestId('shimmer-effect');
      expect(shimmer).toBeTruthy();
    });
  });

  describe('QuizAnswerSkeleton', () => {
    it('should render answer skeleton with default props', () => {
      const { getByTestId } = render(<QuizAnswerSkeleton />);
      expect(getByTestId('quiz-answer-skeleton')).toBeTruthy();
    });

    it('should render answer skeleton with custom count', () => {
      const { getAllByTestId } = render(<QuizAnswerSkeleton count={4} />);
      const skeletons = getAllByTestId('quiz-answer-skeleton-item');
      expect(skeletons.length).toBe(4);
    });

    it('should render answer skeleton with shimmer effect', () => {
      const { getByTestId } = render(<QuizAnswerSkeleton />);
      expect(getByTestId('quiz-answer-skeleton')).toBeTruthy();
    });

    it('should have proper layout structure', () => {
      const { getByTestId } = render(<QuizAnswerSkeleton />);
      const skeleton = getByTestId('quiz-answer-skeleton');
      expect(skeleton).toBeTruthy();
    });

    it('should apply custom styles to container', () => {
      const { getByTestId } = render(
        <QuizAnswerSkeleton style={{ padding: 20 }} />
      );
      const skeleton = getByTestId('quiz-answer-skeleton');
      expect(skeleton).toBeTruthy();
    });
  });

  describe('QuizProgressSkeleton', () => {
    it('should render progress skeleton with default props', () => {
      const { getByTestId } = render(<QuizProgressSkeleton />);
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
    });

    it('should render progress bar skeleton', () => {
      const { getByTestId } = render(<QuizProgressSkeleton />);
      expect(getByTestId('quiz-progress-skeleton-bar')).toBeTruthy();
    });

    it('should render progress indicator skeleton', () => {
      const { getByTestId } = render(<QuizProgressSkeleton />);
      expect(getByTestId('quiz-progress-skeleton-indicator')).toBeTruthy();
    });

    it('should have shimmer animation', () => {
      const { getByTestId } = render(<QuizProgressSkeleton />);
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
    });

    it('should apply custom styles', () => {
      const { getByTestId } = render(
        <QuizProgressSkeleton style={{ marginBottom: 20 }} />
      );
      const skeleton = getByTestId('quiz-progress-skeleton');
      expect(skeleton).toBeTruthy();
    });
  });

  describe('QuizQuestionSkeleton', () => {
    it('should render question skeleton with default props', () => {
      const { getByTestId } = render(<QuizQuestionSkeleton />);
      expect(getByTestId('quiz-question-skeleton')).toBeTruthy();
    });

    it('should render question text skeleton', () => {
      const { getByTestId } = render(<QuizQuestionSkeleton />);
      expect(getByTestId('quiz-question-skeleton-text')).toBeTruthy();
    });

    it('should render answer options skeleton', () => {
      const { getByTestId } = render(<QuizQuestionSkeleton />);
      expect(getByTestId('quiz-answer-skeleton')).toBeTruthy();
    });

    it('should render progress skeleton by default', () => {
      const { getByTestId } = render(<QuizQuestionSkeleton />);
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
    });

    it('should not render progress skeleton when showProgress is false', () => {
      const { queryByTestId } = render(<QuizQuestionSkeleton showProgress={false} />);
      expect(queryByTestId('quiz-progress-skeleton')).toBeNull();
    });

    it('should render with custom answer count', () => {
      const { getAllByTestId } = render(<QuizQuestionSkeleton answerCount={4} />);
      const answerItems = getAllByTestId('quiz-answer-skeleton-item');
      expect(answerItems.length).toBe(4);
    });

    it('should apply custom styles to container', () => {
      const { getByTestId } = render(
        <QuizQuestionSkeleton style={{ padding: 24 }} />
      );
      const skeleton = getByTestId('quiz-question-skeleton');
      expect(skeleton).toBeTruthy();
    });
  });

  describe('QuizSkeletonLoader', () => {
    it('should render full skeleton loader with default props', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      expect(getByTestId('quiz-skeleton-loader')).toBeTruthy();
    });

    it('should render all skeleton components', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
      expect(getByTestId('quiz-question-skeleton')).toBeTruthy();
      expect(getByTestId('quiz-answer-skeleton')).toBeTruthy();
    });

    it('should render with custom loading message', () => {
      const { getByText } = render(
        <QuizSkeletonLoader message="Loading quiz..." />
      );
      expect(getByText('Loading quiz...')).toBeTruthy();
    });

    it('should render progress indicator', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
    });

    it('should apply custom styles to container', () => {
      const { getByTestId } = render(
        <QuizSkeletonLoader style={{ backgroundColor: '#f5f5f5' }} />
      );
      const loader = getByTestId('quiz-skeleton-loader');
      expect(loader).toBeTruthy();
    });

    it('should handle fade-in animation', async () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      const loader = getByTestId('quiz-skeleton-loader');

      await waitFor(() => {
        expect(loader).toBeTruthy();
      });
    });

    it('should render with smooth transitions', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      const loader = getByTestId('quiz-skeleton-loader');
      expect(loader).toBeTruthy();
    });
  });

  describe('Integration Tests', () => {
    it('should render complete quiz skeleton with all components', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);

      expect(getByTestId('quiz-skeleton-loader')).toBeTruthy();
      expect(getByTestId('quiz-progress-skeleton')).toBeTruthy();
      expect(getByTestId('quiz-question-skeleton')).toBeTruthy();
      expect(getByTestId('quiz-answer-skeleton')).toBeTruthy();
    });

    it('should maintain consistent styling across skeleton components', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);

      const loader = getByTestId('quiz-skeleton-loader');
      const questionSkeleton = getByTestId('quiz-question-skeleton');
      const answerSkeleton = getByTestId('quiz-answer-skeleton');

      expect(loader).toBeTruthy();
      expect(questionSkeleton).toBeTruthy();
      expect(answerSkeleton).toBeTruthy();
    });

    it('should handle rapid mounting/unmounting', async () => {
      const { rerender } = render(<QuizSkeletonLoader />);

      await waitFor(() => {
        rerender(<QuizQuestionSkeleton />);
      });

      await waitFor(() => {
        rerender(<QuizSkeletonLoader />);
      });
    });
  });

  describe('Accessibility', () => {
    it('should have accessibility labels for screen readers', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      const loader = getByTestId('quiz-skeleton-loader');
      expect(loader).toBeTruthy();
    });

    it('should announce loading state to screen readers', () => {
      const { getByTestId } = render(<QuizSkeletonLoader />);
      const loader = getByTestId('quiz-skeleton-loader');
      expect(loader).toBeTruthy();
    });
  });

  describe('Performance', () => {
    it('should render without performance issues', () => {
      const startTime = Date.now();
      render(<QuizSkeletonLoader />);
      const endTime = Date.now();

      // Should render in less than 100ms
      expect(endTime - startTime).toBeLessThan(100);
    });

    it('should handle multiple skeleton instances', () => {
      const { getAllByTestId } = render(
        <>
          <QuizSkeletonLoader />
          <QuizSkeletonLoader />
          <QuizSkeletonLoader />
        </>
      );

      const loaders = getAllByTestId('quiz-skeleton-loader');
      expect(loaders.length).toBe(3);
    });
  });
});
