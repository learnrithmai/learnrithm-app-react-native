/**
 * QuizSoundControls Component Tests
 *
 * Tests for the QuizSoundControls component
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizSoundControls } from '../QuizSoundControls';
import { quizSoundManager } from '@/utils/quizSoundManager';

// Mock dependencies
jest.mock('@/utils/quizSoundManager');
jest.mock('expo-haptics');

// Mock safe area insets
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 34, top: 44 }),
}));

describe('QuizSoundControls Component', () => {
  const mockSettings = {
    soundsEnabled: true,
    hapticsEnabled: true,
    masterVolume: 1.0,
    correctSoundEnabled: true,
    incorrectSoundEnabled: true,
    completionSoundEnabled: true,
    streakSoundEnabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (quizSoundManager.getSettings as jest.Mock).mockReturnValue(mockSettings);
    (quizSoundManager.loadSettings as jest.Mock).mockResolvedValue(undefined);
    (quizSoundManager.updateSettings as jest.Mock).mockImplementation(updates => {
      (quizSoundManager.getSettings as jest.Mock).mockReturnValue({
        ...mockSettings,
        ...updates,
      });
    });
    (quizSoundManager.saveSettings as jest.Mock).mockResolvedValue(undefined);
    (quizSoundManager.resetSettings as jest.Mock).mockImplementation(() => {
      (quizSoundManager.getSettings as jest.Mock).mockReturnValue(mockSettings);
    });
    (quizSoundManager.playSound as jest.Mock).mockResolvedValue(undefined);
  });

  it('should render correctly', () => {
    const { getByText } = render(<QuizSoundControls visible={true} />);

    expect(getByText('Sound Settings')).toBeTruthy();
    expect(getByText('Master Mute')).toBeTruthy();
    expect(getByText('Haptic Feedback')).toBeTruthy();
  });

  it('should render sound effect controls', () => {
    const { getByText } = render(<QuizSoundControls visible={true} />);

    expect(getByText('Correct Answer')).toBeTruthy();
    expect(getByText('Incorrect Answer')).toBeTruthy();
    expect(getByText('Quiz Completion')).toBeTruthy();
    expect(getByText('Streak Bonus')).toBeTruthy();
  });

  it('should toggle master mute', async () => {
    const onSettingsChange = jest.fn();
    const { getByText } = render(
      <QuizSoundControls visible={true} onSettingsChange={onSettingsChange} />
    );

    const muteSwitch = getByText('Master Mute').parent?.parent?.findByType('Switch');
    if (muteSwitch) {
      fireEvent(muteSwitch, 'onValueChange', false);

      await waitFor(() => {
        expect(quizSoundManager.updateSettings).toHaveBeenCalledWith(
          expect.objectContaining({ soundsEnabled: false })
        );
      });
    }
  });

  it('should toggle haptic feedback', async () => {
    const { getByText } = render(<QuizSoundControls visible={true} />);

    const hapticSwitch = getByText('Haptic Feedback').parent?.parent?.findByType('Switch');
    if (hapticSwitch) {
      fireEvent(hapticSwitch, 'onValueChange', false);

      await waitFor(() => {
        expect(quizSoundManager.updateSettings).toHaveBeenCalledWith(
          expect.objectContaining({ hapticsEnabled: false })
        );
      });
    }
  });

  it('should toggle correct sound', async () => {
    const { getByText } = render(<QuizSoundControls visible={true} />);

    const correctSwitch = getByText('Correct Answer').parent?.parent?.findByType('Switch');
    if (correctSwitch) {
      fireEvent(correctSwitch, 'onValueChange', false);

      await waitFor(() => {
        expect(quizSoundManager.updateSettings).toHaveBeenCalledWith(
          expect.objectContaining({ correctSoundEnabled: false })
        );
      });
    }
  });

  it('should test correct sound', async () => {
    const { getByText } = render(<QuizSoundControls visible={true} />);

    const testButton = getByText('Correct Answer').parent?.parent?.findByType('TouchableOpacity');
    if (testButton) {
      fireEvent.press(testButton);

      await waitFor(() => {
        expect(quizSoundManager.playSound).toHaveBeenCalledWith('correct', expect.any(Object));
      });
    }
  });

  it('should reset settings to defaults', async () => {
    const onSettingsChange = jest.fn();
    const { getByText } = render(
      <QuizSoundControls visible={true} onSettingsChange={onSettingsChange} />
    );

    const resetButton = getByText('Reset to Defaults');
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(quizSoundManager.resetSettings).toHaveBeenCalled();
    });
  });

  it('should call onSettingsChange when settings change', async () => {
    const onSettingsChange = jest.fn();
    const { getByText } = render(
      <QuizSoundControls visible={true} onSettingsChange={onSettingsChange} />
    );

    const muteSwitch = getByText('Master Mute').parent?.parent?.findByType('Switch');
    if (muteSwitch) {
      fireEvent(muteSwitch, 'onValueChange', false);

      await waitFor(() => {
        expect(onSettingsChange).toHaveBeenCalled();
      });
    }
  });

  it('should not render when visible is false', () => {
    const { queryByText } = render(<QuizSoundControls visible={false} />);

    expect(queryByText('Sound Settings')).toBeNull();
  });

  it('should render close button when onClose is provided', () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <QuizSoundControls visible={true} onClose={onClose} />
    );

    const closeButton = getByTestId('close-button');
    expect(closeButton).toBeTruthy();

    fireEvent.press(closeButton);
    expect(onClose).toHaveBeenCalled();
  });

  it('should disable controls when loading', async () => {
    (quizSoundManager.loadSettings as jest.Mock).mockImplementation(() => new Promise(() => {}));

    const { getByText } = render(<QuizSoundControls visible={true} />);

    // Controls should be disabled while loading
    const switches = getByText('Master Mote').parent?.parent?.findAllByType('Switch');
    switches?.forEach(sw => {
      expect(sw.props.disabled).toBe(true);
    });
  });
});
