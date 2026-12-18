/**
 * Shop, league and live-activity-token calls. The API client is required
 * lazily so the pure parts of src/lib/xp stay importable from tests.
 */
import { newIdempotencyKey, normalizeLeague, normalizeShop } from './normalize';
import type { LeagueView, PurchaseResult, Shop } from './types';

function client() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/lib/api/client').default as {
    get: (url: string, config?: unknown) => Promise<{ data: any }>;
    post: (url: string, body?: unknown, config?: unknown) => Promise<{ data: any; status?: number }>;
  };
}

export async function getShop(): Promise<Shop> {
  const res = await client().get('/shop');
  return normalizeShop(res.data);
}

export async function getLeague(): Promise<LeagueView> {
  const res = await client().get('/league');
  return normalizeLeague(res.data);
}

export class PurchaseError extends Error {
  constructor(public code: string, message: string, public retryable: boolean) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Buys one item. The same idempotency key is reused on every retry, so a
 * timeout after the server charged replays the first purchase instead of
 * charging twice. Network errors / 5xx / PURCHASE_IN_PROGRESS retry; a coded
 * 4xx answer is final.
 */
export async function purchaseItem(
  itemId: string,
  key: string = newIdempotencyKey(itemId),
  opts: { attempts?: number; backoffMs?: number; post?: (url: string, body: unknown) => Promise<{ data: any }> } = {}
): Promise<PurchaseResult> {
  const attempts = opts.attempts ?? 3;
  const post = opts.post ?? ((u: string, b: unknown) => client().post(u, b, { headers: { 'Idempotency-Key': key } }));
  let last: PurchaseError | null = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await post('/shop/purchase', { itemId, idempotencyKey: key });
      const d = res.data?.data ?? res.data;
      if (res.data?.success === false) throw Object.assign(new Error(res.data.message), { response: { status: 400, data: res.data } });
      return {
        purchaseId: String(d?.purchaseId ?? ''),
        itemId: String(d?.itemId ?? itemId),
        price: Number(d?.price ?? 0),
        coins: Number(d?.coins ?? 0),
        replayed: !!d?.replayed,
        effect: d?.effect ?? {},
      };
    } catch (e: any) {
      const status: number | undefined = e?.response?.status;
      const code: string = e?.response?.data?.code ?? (status ? `HTTP_${status}` : 'NETWORK');
      const message: string = e?.response?.data?.message ?? e?.message ?? 'Purchase failed';
      const retryable = !status || status >= 500 || code === 'PURCHASE_IN_PROGRESS';
      last = new PurchaseError(code, message, retryable);
      if (!retryable) throw last;
      if (i < attempts - 1) await sleep((opts.backoffMs ?? 800) * (i + 1));
    }
  }
  throw last ?? new PurchaseError('NETWORK', 'Purchase failed', true);
}

export type XpLiveActivityKind = 'league' | 'double_xp' | 'pro_pass';

export async function registerXpLiveActivityToken(kind: XpLiveActivityKind, activityId: string, pushToken: string): Promise<void> {
  await client().post('/notifications/live-activity-token', { activityId, pushToken, kind });
}
