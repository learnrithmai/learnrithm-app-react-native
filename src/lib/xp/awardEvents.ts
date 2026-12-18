/**
 * Response interceptor: any API response that carries an XP award (quiz
 * save-result, topic/lesson completion, study session, course complete,
 * certificate, assignment submit, live quiz create/join/submit, daily tasks)
 * opens the reward sheet and refreshes the shared progress read. Never alters
 * or delays a response.
 */
import { extractAward } from './normalize';
import { publishReward } from './rewardBus';

export function rewardTitleFor(url: string | undefined): string {
  const path = String(url ?? '').split('?')[0];
  if (/save-result|\/quiz-result/.test(path)) return 'Quiz complete';
  if (/\/topic\/[^/]+\/complete$/.test(path)) return 'Lesson complete';
  if (/\/study\/sessions\/[^/]+\/complete$/.test(path)) return 'Session complete';
  if (/\/assignments\/[^/]+\/submit$/.test(path)) return 'Assignment handed in';
  if (/certificate/.test(path)) return 'Certificate claimed';
  if (/\/course[s]?\/[^/]+\/complete$/.test(path)) return 'Course complete';
  if (/\/quiz\/session\/[^/]+\/submit$/.test(path)) return 'Live quiz done';
  if (/\/quiz\/session\/[^/]+\/join$/.test(path)) return 'Joined a live quiz';
  if (/\/quiz\/session/.test(path)) return 'Live quiz created';
  if (/daily-tasks/.test(path)) return 'Daily task done';
  return 'Nice work';
}

interface AxiosLike {
  interceptors: { response: { use(onFulfilled: (response: any) => any): unknown } };
}

export function handleAwardResponse(url: string | undefined, body: unknown, onAward?: () => void): boolean {
  const award = extractAward(body);
  if (!award) return false;
  const shown = publishReward(award, rewardTitleFor(url));
  onAward?.();
  return shown;
}

export function attachXpAwardTracking(client: AxiosLike, onAward?: () => void): void {
  client.interceptors.response.use((response) => {
    try {
      handleAwardResponse(response?.config?.url, response?.data, onAward);
    } catch {
      /* tracking must never break a request */
    }
    return response;
  });
}
