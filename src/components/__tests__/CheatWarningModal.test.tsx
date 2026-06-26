/**
 * TDD Tests for CheatWarningModal Component
 *
 * Tests for the cheat warning modal component
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { CheatWarningModal } from '../CheatWarningModal';
import type { CheatWarning } from '@/types/cheatDetection';

describe('CheatWarningModal', () => {
  const mockWarning: CheatWarning = {
    id: 'warn-1',
    cheatType: 'TAB_SWITCH',
    timestamp: Date.now(),
    severity: 'MEDIUM',
    message: 'Leaving the quiz tab (2 times)',
    questionIndex: 3
  };

  it('should render warning modal', () => {
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={mockWarning}
        onDismiss={() => {}}
      />
    );

    expect(getByText('Warning')).toBeTruthy();
    expect(getByText(mockWarning.message)).toBeTruthy();
  });

  it('should call onDismiss when acknowledge button pressed', () => {
    const mockOnDismiss = jest.fn();
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={mockWarning}
        onDismiss={mockOnDismiss}
      />
    );

    fireEvent.press(getByText('I Understand'));
    expect(mockOnDismiss).toHaveBeenCalled();
  });

  it('should show severity-specific UI for LOW severity', () => {
    const lowWarning: CheatWarning = { ...mockWarning, severity: 'LOW' };
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={lowWarning}
        onDismiss={() => {}}
      />
    );

    expect(getByText('⚠️')).toBeTruthy();
  });

  it('should show severity-specific UI for HIGH severity', () => {
    const highWarning: CheatWarning = { ...mockWarning, severity: 'HIGH' };
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={highWarning}
        onDismiss={() => {}}
      />
    );

    expect(getByText('🚨')).toBeTruthy();
    expect(getByText(/penalt/i)).toBeTruthy();
  });

  it('should show severity-specific UI for CRITICAL severity', () => {
    const criticalWarning: CheatWarning = { ...mockWarning, severity: 'CRITICAL' };
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={criticalWarning}
        onDismiss={() => {}}
      />
    );

    expect(getByText('🛑')).toBeTruthy();
    expect(getByText(/cancel/i)).toBeTruthy();
  });

  it('should not render when visible is false', () => {
    const { queryByText } = render(
      <CheatWarningModal
        visible={false}
        warning={mockWarning}
        onDismiss={() => {}}
      />
    );

    expect(queryByText('Warning')).toBeNull();
  });

  it('should display question context if available', () => {
    const { getByText } = render(
      <CheatWarningModal
        visible={true}
        warning={mockWarning}
        onDismiss={() => {}}
      />
    );

    expect(getByText(/Question 4/i)).toBeTruthy();
  });

  it('should auto-dismiss after timeout for LOW severity', async () => {
    jest.useFakeTimers();

    const lowWarning: CheatWarning = { ...mockWarning, severity: 'LOW' };
    const mockOnDismiss = jest.fn();

    render(
      <CheatWarningModal
        visible={true}
        warning={lowWarning}
        onDismiss={mockOnDismiss}
        autoDismiss={true}
        autoDismissDelay={5000}
      />
    );

    jest.advanceTimersByTime(5000);

    await waitFor(() => {
      expect(mockOnDismiss).toHaveBeenCalled();
    });

    jest.useRealTimers();
  });
});
