/**
 * Quiz Sound Effects Hook Integration Tests
 *
 * Tests for the useQuizSoundEffects hook integration
 */

import { renderHook, act } from '@testing-library/react-native-hooks';
import { useQuizSoundEffects } from '../useQuizSoundEffects';
import { quizSoundManager } from '@/utils/quizSoundManager';

// Mock dependencies
jest.mock('@/utils/quizSoundManager');

describe('useQuizSoundEffects Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with default settings', () => {
    const { result } = renderHook(() => useQuizSoundEffects());

    expect(result.current).toBeDefined();
    expect(result.current.playCorrectSound).toBeDefined();
    expect(result.current.playIncorrectSound).toBeDefined();
    expect(result.current.playCompletionSound).toBeDefined();
    expect(result.current.playStreakSound).toBeDefined();
  });

  it('should play correct sound', async () => {
    const mockPlaySound = jest.fn();
    (quizSoundManager.playSound as jest.Mock).mockImplementation(mockPlaySound);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.playCorrectSound();
    });

    expect(mockPlaySound).toHaveBeenCalledWith('correct', expect.any(Object));
  });

  it('should play incorrect sound', async () => {
    const mockPlaySound = jest.fn();
    (quizSoundManager.playSound as jest.Mock).mockImplementation(mockPlaySound);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.playIncorrectSound();
    });

    expect(mockPlaySound).toHaveBeenCalledWith('incorrect', expect.any(Object));
  });

  it('should play completion sound', async () => {
    const mockPlaySound = jest.fn();
    (quizSoundManager.playSound as jest.Mock).mockImplementation(mockPlaySound);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.playCompletionSound();
    });

    expect(mockPlaySound).toHaveBeenCalledWith('completion', expect.any(Object));
  });

  it('should play streak sound', async () => {
    const mockPlaySound = jest.fn();
    (quizSoundManager.playSound as jest.Mock).mockImplementation(mockPlaySound);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.playStreakSound();
    });

    expect(mockPlaySound).toHaveBeenCalledWith('streak', expect.any(Object));
  });

  it('should mute sounds', () => {
    const mockMute = jest.fn();
    (quizSoundManager.mute as jest.Mock).mockImplementation(mockMute);

    const { result } = renderHook(() => useQuizSoundEffects());

    act(() => {
      result.current.mute();
    });

    expect(mockMute).toHaveBeenCalled();
  });

  it('should unmute sounds', () => {
    const mockUnmute = jest.fn();
    (quizSoundManager.unmute as jest.Mock).mockImplementation(mockUnmute);

    const { result } = renderHook(() => useQuizSoundEffects());

    act(() => {
      result.current.unmute();
    });

    expect(mockUnmute).toHaveBeenCalled();
  });

  it('should set volume', () => {
    const mockSetVolume = jest.fn();
    (quizSoundManager.setVolume as jest.Mock).mockImplementation(mockSetVolume);

    const { result } = renderHook(() => useQuizSoundEffects());

    act(() => {
      result.current.setVolume(0.7);
    });

    expect(mockSetVolume).toHaveBeenCalledWith(0.7);
  });

  it('should get settings', () => {
    const mockSettings = {
      soundsEnabled: true,
      hapticsEnabled: true,
      masterVolume: 1.0,
      correctSoundEnabled: true,
      incorrectSoundEnabled: true,
      completionSoundEnabled: true,
      streakSoundEnabled: true,
    };

    const mockGetSettings = jest.fn().mockReturnValue(mockSettings);
    (quizSoundManager.getSettings as jest.Mock).mockImplementation(mockGetSettings);

    const { result } = renderHook(() => useQuizSoundEffects());

    const settings = result.current.getSettings();

    expect(mockGetSettings).toHaveBeenCalled();
    expect(settings).toEqual(mockSettings);
  });

  it('should update settings', async () => {
    const mockUpdateSettings = jest.fn();
    (quizSoundManager.updateSettings as jest.Mock).mockImplementation(mockUpdateSettings);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.updateSettings({ masterVolume: 0.5 });
    });

    expect(mockUpdateSettings).toHaveBeenCalledWith({ masterVolume: 0.5 });
  });

  it('should trigger haptic feedback', async () => {
    const mockTriggerHaptic = jest.fn();
    (quizSoundManager.triggerHaptic as jest.Mock).mockImplementation(mockTriggerHaptic);

    const { result } = renderHook(() => useQuizSoundEffects());

    await act(async () => {
      await result.current.triggerHaptic('success');
    });

    expect(mockTriggerHaptic).toHaveBeenCalledWith('success');
  });

  it('should get state', () => {
    const mockState = {
      isPlaying: false,
      currentSound: null,
      settings: {
        soundsEnabled: true,
        hapticsEnabled: true,
        masterVolume: 1.0,
        correctSoundEnabled: true,
        incorrectSoundEnabled: true,
        completionSoundEnabled: true,
        streakSoundEnabled: true,
      },
    };

    const mockGetState = jest.fn().mockReturnValue(mockState);
    (quizSoundManager.getState as jest.Mock).mockImplementation(mockGetState);

    const { result } = renderHook(() => useQuizSoundEffects());

    const state = result.current.getState();

    expect(mockGetState).toHaveBeenCalled();
    expect(state).toEqual(mockState);
  });
});
