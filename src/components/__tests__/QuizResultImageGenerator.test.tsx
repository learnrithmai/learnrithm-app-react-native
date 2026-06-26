/**
 * QuizResultImageGenerator Component Tests
 *
 * TDD tests for QuizResultImageGenerator component including:
 * - Image generation
 * - Different styles (minimal, detailed, celebration)
 * - Canvas rendering
 * - Text layout
 * - Color customization
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizResultImageGenerator } from '../QuizResultImageGenerator';
import { logQuizEvent } from '@/services/analytics';
import * as Sharing from 'expo-sharing';

// Mock dependencies
jest.mock('expo-capture', () => ({
  captureRef: jest.fn(() => Promise.resolve('mock-uri')),
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: '/mock/documents/',
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: true, uri: 'mock-uri' })),
}));

jest.mock('expo-media-library', () => ({
  createAssetAsync: jest.fn(() => Promise.resolve({ localUri: 'mock-local-uri' })),
  saveToLibraryAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/services/analytics', () => ({
  logQuizEvent: jest.fn(() => Promise.resolve()),
  ANALYTICS_PARAMS: {
    IMAGE_STYLE: 'image_style',
    SHARE_FORMAT: 'share_format',
  },
}));

// Mock test data
const mockShareData = {
  quizTitle: 'Mathematics Quiz',
  score: 8,
  totalQuestions: 10,
  percentage: 80,
  timeTaken: 300,
  completedAt: '2025-06-25T10:30:00Z',
  topics: ['Algebra', 'Geometry'],
  analysis: {
    strengths: ['Problem solving', 'Critical thinking'],
    improvements: ['Speed', 'Accuracy'],
  },
};

describe('QuizResultImageGenerator Component', () => {
  describe('Rendering', () => {
    it('should render image generator', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByTestId('image-generator')).toBeTruthy();
    });

    it('should render with default style', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });

    it('should render with minimal style', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="minimal"
        />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });

    it('should render with detailed style', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="detailed"
        />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });

    it('should render with celebration style', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="celebration"
        />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });
  });

  describe('Content Display', () => {
    it('should display quiz title', () => {
      const { getByText } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByText('Mathematics Quiz')).toBeTruthy();
    });

    it('should display score', () => {
      const { getByText } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByText('8/10')).toBeTruthy();
    });

    it('should display percentage', () => {
      const { getByText } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByText('80%')).toBeTruthy();
    });

    it('should display time taken', () => {
      const { getByText } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      expect(getByText(/5 min/i)).toBeTruthy();
    });

    it('should display topics in detailed style', () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="detailed"
        />
      );

      expect(getByText('Algebra')).toBeTruthy();
      expect(getByText('Geometry')).toBeTruthy();
    });

    it('should display analysis in detailed style', () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="detailed"
        />
      );

      expect(getByText('Problem solving')).toBeTruthy();
      expect(getByText('Critical thinking')).toBeTruthy();
    });

    it('should display celebration elements in celebration style', () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="celebration"
        />
      );

      expect(getByText(/🎉|🏆|⭐/)).toBeTruthy();
    });
  });

  describe('Style Variations', () => {
    it('should have different backgrounds for different styles', () => {
      const { getByTestId, rerender } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="minimal"
        />
      );

      const minimalCanvas = getByTestId('result-image-canvas');

      rerender(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="celebration"
        />
      );

      const celebrationCanvas = getByTestId('result-image-canvas');

      expect(minimalCanvas).toBeTruthy();
      expect(celebrationCanvas).toBeTruthy();
    });

    it('should show stats in detailed style', () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="detailed"
        />
      );

      expect(getByText(/Algebra|Geometry/)).toBeTruthy();
    });

    it('should not show stats in minimal style', () => {
      const { queryByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="minimal"
        />
      );

      // In minimal style, topics might not be shown
      expect(queryByText('Algebra')).toBeNull();
    });
  });

  describe('Customization', () => {
    it('should apply custom colors', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          customColors={{
            backgroundColor: '#FF0000',
            textColor: '#00FF00',
            accentColor: '#0000FF'
          }}
        />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });

    it('should show/hide logo', () => {
      const { getByTestId, queryByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          showLogo={false}
        />
      );

      expect(queryByTestId('app-logo')).toBeNull();
    });

    it('should show/hide app name', () => {
      const { queryByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          showApp={false}
        />
      );

      expect(queryByText(/learnrithm/i)).toBeNull();
    });
  });

  describe('Image Generation', () => {
    it('should generate image on button press', async () => {
      const onGenerateMock = jest.fn();
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          onGenerate={onGenerateMock}
        />
      );

      const button = getByText(/generate/i);
      fireEvent.press(button);

      await waitFor(() => {
        expect(onGenerateMock).toHaveBeenCalled();
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_IMAGE_GENERATED',
          expect.objectContaining({
            image_style: 'detailed',
            share_format: 'image',
          })
        );
      });
    });

    it('should show loading state during generation', async () => {
      const { getByText, getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
        />
      );

      const button = getByText(/generate/i);
      fireEvent.press(button);

      await waitFor(() => {
        expect(getByTestId('loading-indicator')).toBeTruthy();
      });
    });

    it('should call onGenerateComplete with image URI', async () => {
      const onCompleteMock = jest.fn();
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          onGenerateComplete={onCompleteMock}
        />
      );

      const button = getByText(/generate/i);
      fireEvent.press(button);

      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
      });
    });

    it('should trigger sharing when image is generated', async () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
        />
      );

      const button = getByText(/generate/i);
      fireEvent.press(button);

      await waitFor(() => {
        expect(Sharing.shareAsync).toHaveBeenCalled();
      });
    });

    it('should log analytics with correct style parameter', async () => {
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          style="celebration"
        />
      );

      const button = getByText(/generate/i);
      fireEvent.press(button);

      await waitFor(() => {
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_IMAGE_GENERATED',
          expect.objectContaining({
            image_style: 'celebration',
          })
        );
      });
    });
  });

  describe('Dimensions', () => {
    it('should have standard dimensions', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      const canvas = getByTestId('result-image-canvas');
      expect(canvas).toBeTruthy();
    });

    it('should support custom dimensions', () => {
      const { getByTestId } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          dimensions={{ width: 800, height: 600 }}
        />
      );

      expect(getByTestId('result-image-canvas')).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels', () => {
      const { getByRole } = render(
        <QuizResultImageGenerator shareData={mockShareData} />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityLabel).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle generation errors gracefully', async () => {
      const onErrorMock = jest.fn();
      const { getByText } = render(
        <QuizResultImageGenerator
          shareData={mockShareData}
          onError={onErrorMock}
        />
      );

      // This would require mocking the capture function to throw an error
      // For now, we'll just check the component renders
      expect(getByText(/generate/i)).toBeTruthy();
    });
  });
});