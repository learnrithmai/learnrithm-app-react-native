/**
 * Tests for PerformanceInsights Component
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { PerformanceInsights } from '../PerformanceInsights';
import { PerformanceInsight, InsightSummary } from '@/types/analytics.types';

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Mock expo-localization
jest.mock('expo-localization', () => ({
  locale: 'en-US',
  getLocales: jest.fn(() => [{ languageCode: 'en', regionCode: 'US' }]),
}));

const mockInsights: PerformanceInsight[] = [
  {
    type: 'strength',
    category: 'Math',
    title: 'Strong in Math',
    description: 'You are performing great in Math with 85% accuracy!',
    value: 85,
    trend: 'up',
    actionable: false,
  },
  {
    type: 'weakness',
    category: 'Science',
    title: 'Improve Science',
    description: 'Science needs attention. Current accuracy: 45%',
    value: 45,
    trend: 'down',
    priority: 'high',
    actionable: true,
  },
  {
    type: 'trend',
    category: 'Overall',
    title: 'Improving trend',
    description: 'Your accuracy has been improving over time!',
    trend: 'up',
    actionable: false,
  },
  {
    type: 'achievement',
    category: 'Performance',
    title: 'Excellent performance!',
    description: "You've achieved 90% overall accuracy!",
    value: 90,
    actionable: false,
  },
  {
    type: 'recommendation',
    category: 'Math',
    title: 'Strengthen Math skills',
    description: 'Focus on Math fundamentals to improve your accuracy',
    priority: 'high',
    actionable: true,
  },
];

const mockInsightSummary: InsightSummary = {
  totalInsights: 5,
  strengths: 1,
  weaknesses: 1,
  trends: 1,
  achievements: 1,
  recommendations: 1,
  priority: 'high',
};

describe('PerformanceInsights Component', () => {
  it('renders loading state correctly', () => {
    const { getByTestId } = render(
      <PerformanceInsights insights={[]} summary={mockInsightSummary} loading />
    );
    expect(getByTestId('insights-loading')).toBeTruthy();
  });

  it('renders empty state when no insights', () => {
    const { getByText } = render(
      <PerformanceInsights insights={[]} summary={mockInsightSummary} />
    );
    expect(getByText('No insights available')).toBeTruthy();
  });

  it('renders insights correctly', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('Performance Insights')).toBeTruthy();
      expect(getByText('Strength')).toBeTruthy();
      expect(getByText('Weakness')).toBeTruthy();
      expect(getByText('Trends')).toBeTruthy();
      expect(getByText('Achievements')).toBeTruthy();
      expect(getByText('Recommendations')).toBeTruthy();
    });
  });

  it('displays insight summary', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('5 Insights')).toBeTruthy();
      expect(getByText('1 Strength')).toBeTruthy();
      expect(getByText('1 Weakness')).toBeTruthy();
    });
  });

  it('displays priority indicator', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('HIGH')).toBeTruthy();
    });
  });

  it('filters insights by type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="strength"
      />
    );

    await waitFor(() => {
      expect(getByText('Strong in Math')).toBeTruthy();
      expect(queryByText('Improve Science')).toBeNull();
    });
  });

  it('displays insight cards with correct styling', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('Strong in Math')).toBeTruthy();
      expect(getByText('You are performing great in Math with 85% accuracy!')).toBeTruthy();
    });
  });

  it('handles actionable insights', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('Improve Science')).toBeTruthy();
      expect(getByText('Science needs attention. Current accuracy: 45%')).toBeTruthy();
    });
  });

  it('displays trend indicators', async () => {
    const { getByText } = render(
      <PerformanceInsights insights={mockInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('Improving trend')).toBeTruthy();
    });
  });

  it('handles custom styles', async () => {
    const customStyle = { backgroundColor: '#f0f0f0' };
    const { getByTestId } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        style={customStyle}
      />
    );

    await waitFor(() => {
      expect(getByTestId('performance-insights-container')).toBeTruthy();
    });
  });

  it('handles onInsightPress callback', async () => {
    const mockPress = jest.fn();
    const { getByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        onInsightPress={mockPress}
      />
    );

    await waitFor(() => {
      const insight = getByText('Strong in Math');
      insight.props.onPress();
    });

    expect(mockPress).toHaveBeenCalled();
  });
});

describe('PerformanceInsights Edge Cases', () => {
  it('handles insights with no description', async () => {
    const noDescInsights: PerformanceInsight[] = [
      {
        type: 'strength',
        category: 'Math',
        title: 'Strong in Math',
        description: '',
        actionable: false,
      },
    ];

    const { getByText } = render(
      <PerformanceInsights insights={noDescInsights} summary={mockInsightSummary} />
    );

    await waitFor(() => {
      expect(getByText('Strong in Math')).toBeTruthy();
    });
  });

  it('handles insights with undefined values', async () => {
    const undefinedValueInsights: PerformanceInsight[] = [
      {
        type: 'trend',
        category: 'Overall',
        title: 'Stable trend',
        description: 'Your performance is stable',
        actionable: false,
      },
    ];

    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={undefinedValueInsights}
        summary={mockInsightSummary}
      />
    );

    await waitFor(() => {
      expect(getByText('Stable trend')).toBeTruthy();
      expect(queryByText(/\d+/)).toBeNull(); // Should not show numeric value
    });
  });

  it('handles empty summary', async () => {
    const emptySummary: InsightSummary = {
      totalInsights: 0,
      strengths: 0,
      weaknesses: 0,
      trends: 0,
      achievements: 0,
      recommendations: 0,
      priority: 'low',
    };

    const { queryByText } = render(
      <PerformanceInsights insights={[]} summary={emptySummary} />
    );

    await waitFor(() => {
      expect(queryByText('Insights')).toBeNull();
    });
  });

  it('handles large number of insights', async () => {
    const manyInsights: PerformanceInsight[] = Array(50)
      .fill(null)
      .map((_, index) => ({
        type: 'strength' as const,
        category: `Topic ${index}`,
        title: `Strong in Topic ${index}`,
        description: `You are performing great in Topic ${index}`,
        value: 80 + index,
        actionable: false,
      }));

    const manySummary: InsightSummary = {
      totalInsights: 50,
      strengths: 50,
      weaknesses: 0,
      trends: 0,
      achievements: 0,
      recommendations: 0,
      priority: 'medium',
    };

    const { getByText } = render(
      <PerformanceInsights insights={manyInsights} summary={manySummary} />
    );

    await waitFor(() => {
      expect(getByText('50 Insights')).toBeTruthy();
    });
  });
});

describe('PerformanceInsights Filtering', () => {
  it('filters by strength type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="strength"
      />
    );

    await waitFor(() => {
      expect(getByText('Strong in Math')).toBeTruthy();
      expect(queryByText('Improve Science')).toBeNull();
    });
  });

  it('filters by weakness type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="weakness"
      />
    );

    await waitFor(() => {
      expect(getByText('Improve Science')).toBeTruthy();
      expect(queryByText('Strong in Math')).toBeNull();
    });
  });

  it('filters by trend type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="trend"
      />
    );

    await waitFor(() => {
      expect(getByText('Improving trend')).toBeTruthy();
      expect(queryByText('Strong in Math')).toBeNull();
    });
  });

  it('filters by achievement type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="achievement"
      />
    );

    await waitFor(() => {
      expect(getByText('Excellent performance!')).toBeTruthy();
      expect(queryByText('Strong in Math')).toBeNull();
    });
  });

  it('filters by recommendation type', async () => {
    const { getByText, queryByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="recommendation"
      />
    );

    await waitFor(() => {
      expect(getByText('Strengthen Math skills')).toBeTruthy();
      expect(queryByText('Strong in Math')).toBeNull();
    });
  });

  it('shows all insights when filter is "all"', async () => {
    const { getByText } = render(
      <PerformanceInsights
        insights={mockInsights}
        summary={mockInsightSummary}
        filter="all"
      />
    );

    await waitFor(() => {
      expect(getByText('Strong in Math')).toBeTruthy();
      expect(getByText('Improve Science')).toBeTruthy();
      expect(getByText('Improving trend')).toBeTruthy();
    });
  });
});
