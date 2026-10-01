/**
 * Avatar tutor API. Tokens are minted server-side (credit checks there);
 * the client never sees the Anam API key.
 */
import apiClient from './client';

export interface TutorSessionStart {
  success: boolean;
  sessionToken: string;
  sessionId: string;
  reservedCredits: number;
  sessionStartedAt: number; // server epoch ms
}

export const avatarApi = {
  getCredits: async (): Promise<number> => {
    const { data } = await apiClient.get('/avatar/credits');
    return data.balance ?? 0;
  },

  startTutorSession: async (input: { courseId: string; lessonId: string }): Promise<TutorSessionStart> => {
    const { data } = await apiClient.post('/avatar/session-token', input);
    return data;
  },

  settleTutorSession: async (sessionId: string): Promise<{ success: boolean; minutesUsed: number; refunded: number }> => {
    // Only the sessionId crosses the wire — the server settles against the
    // reservation ledger row (its own timestamps), never client-supplied values.
    const { data } = await apiClient.post('/avatar/session/settle', { sessionId });
    return data;
  },
};
