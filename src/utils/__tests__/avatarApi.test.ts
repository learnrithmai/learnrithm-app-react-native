jest.mock('../../lib/api/client', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));
import apiClient from '../../lib/api/client';
import { avatarApi } from '../../lib/api/avatarApi';

describe('avatarApi', () => {
  it('getCredits hits /avatar/credits and unwraps balance', async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({ data: { success: true, balance: 7 } });
    expect(await avatarApi.getCredits()).toBe(7);
    expect(apiClient.get).toHaveBeenCalledWith('/avatar/credits');
  });

  it('startTutorSession posts lesson ids and returns the payload', async () => {
    const payload = { success: true, sessionToken: 'jwt', sessionId: 's1', reservedCredits: 4, sessionStartedAt: 123 };
    (apiClient.post as jest.Mock).mockResolvedValue({ data: payload });
    const out = await avatarApi.startTutorSession({ courseId: 'c1', lessonId: 'lesson-0-0' });
    expect(apiClient.post).toHaveBeenCalledWith('/avatar/session-token', { courseId: 'c1', lessonId: 'lesson-0-0' });
    expect(out).toEqual(payload);
  });

  it('settleTutorSession sends only the sessionId', async () => {
    (apiClient.post as jest.Mock).mockResolvedValue({ data: { success: true, refunded: 3 } });
    const out = await avatarApi.settleTutorSession('s1');
    expect(apiClient.post).toHaveBeenCalledWith('/avatar/session/settle', { sessionId: 's1' });
    expect(out.refunded).toBe(3);
  });
});
