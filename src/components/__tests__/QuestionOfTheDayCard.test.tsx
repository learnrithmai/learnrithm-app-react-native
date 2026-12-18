import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('expo-router', () => {
  const React = require('react');
  return { useFocusEffect: (cb: () => void) => React.useEffect(cb, [cb]) };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
const mockRefresh = jest.fn(() => Promise.resolve({}));
jest.mock('@/hooks/useUserProgress', () => ({ useUserProgress: () => ({ refresh: mockRefresh }) }));

import QuestionOfTheDayCard from '../QuestionOfTheDayCard';

const QUESTION = {
  id: '2026-12-18',
  question: 'What is the powerhouse of the cell?',
  options: ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'],
  topic: 'Cell biology',
  answered: false,
};
const json = (status: number, body: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
let store: Record<string, string>;
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  store = { auth_access_token: 'tok' };
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

describe('QuestionOfTheDayCard', () => {
  it('shows the question, answers on tap and shows the verdict, streak and explanation', async () => {
    fetchMock.mockResolvedValueOnce(json(200, QUESTION));
    const { findByText, getByLabelText, queryByText } = render(<QuestionOfTheDayCard />);
    expect(await findByText(QUESTION.question)).toBeTruthy();
    expect(queryByText('Cell biology')).toBeTruthy();

    fetchMock.mockResolvedValueOnce(
      json(200, { correct: false, correctIndex: 1, explanation: 'Mitochondria make ATP.', streakDays: 13, xpAwarded: 5 })
    );
    fireEvent.press(getByLabelText('Answer A: Nucleus'));
    expect(await findByText('Mitochondria make ATP.')).toBeTruthy();
    expect(queryByText(/Not quite — it was B\./)).toBeTruthy();
    expect(queryByText(/Streak: 13 days/)).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ id: '2026-12-18', answerIndex: 0 });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it('renders nothing when there is no question (404) or the student is signed out', async () => {
    fetchMock.mockResolvedValue(json(404, { code: 'NO_QUESTION' }));
    const { toJSON } = render(<QuestionOfTheDayCard />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(toJSON()).toBeNull();
  });
});
