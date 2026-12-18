/**
 * Coin shop (/shop). Coins come from every XP award; this is where they go.
 *
 * Backend: GET /shop, POST /shop/purchase { itemId, idempotencyKey }.
 * One key per tap, reused on retry (src/lib/xp/api.ts purchaseItem), so a
 * timeout never charges twice. Every buy is confirmed first.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Mascot from '@/components/mascot/Mascot';
import AppButton from '@/components/AppButton';
import { CoinGlyph } from '@/components/xp/CoinBadge';
import { useNow } from '@/components/xp/useNow';
import { haptic } from '@/lib/haptics';
import { Colors, Spacing } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { getShop, purchaseItem, PurchaseError } from '@/lib/xp/api';
import {
  formatCountdown,
  limitText,
  newIdempotencyKey,
  secondsUntil,
  shopErrorText,
  shopReasonText,
  visibleShopItems,
} from '@/lib/xp/normalize';
import type { Shop, ShopItem } from '@/lib/xp/types';
import { syncGamificationState } from '@/types/quizGamification';
import { noteServerProPass } from '@/lib/xp/proPassState';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  streak_freeze: 'snow',
  streak_restore: 'refresh',
  double_xp_30: 'flash',
  extra_course: 'book',
  extra_quiz_questions: 'help-circle',
  pro_pass_24h: 'diamond',
};
const TINT: Record<string, { bg: string; fg: string }> = {
  streak_freeze: { bg: Colors.primaryLight, fg: Colors.primary },
  streak_restore: { bg: '#FFF1E6', fg: '#E8590C' },
  double_xp_30: { bg: '#FFF4D1', fg: '#B77900' },
  extra_course: { bg: '#E7F5EC', fg: Colors.secondary },
  extra_quiz_questions: { bg: '#EEF2FF', fg: Colors.primary },
  pro_pass_24h: { bg: Colors.primaryLight, fg: Colors.primary },
};

const PRO_PASS_PERKS = ['Unlimited courses', 'Unlimited videos', 'Every Pro feature, no ads'];

/** What the item does for you right now, under its description. */
function stateLine(item: ShopItem, now: number): string | null {
  const s = item.state ?? {};
  if (item.id === 'streak_freeze' && s.owned != null) return `You hold ${s.owned} of ${s.cap ?? 2}`;
  if (item.id === 'streak_restore' && s.brokenStreak) return `Bring back your ${s.brokenStreak}-day streak`;
  if (item.id === 'double_xp_30' && s.activeUntil && secondsUntil(s.activeUntil, now) > 0) {
    return `Running · ${formatCountdown(secondsUntil(s.activeUntil, now))} left (buying adds 30 min)`;
  }
  return null;
}

function ItemCard({ item, now, onBuy, justBought }: { item: ShopItem; now: number; onBuy: () => void; justBought: string | null }) {
  const reason = shopReasonText(item);
  const limit = limitText(item.limit);
  const line = stateLine(item, now);
  const tint = TINT[item.id] ?? TINT.extra_course;
  return (
    <View style={styles.card} testID={`shop-item-${item.id}`}>
      <View style={styles.itemRow}>
        <View style={[styles.itemIcon, { backgroundColor: tint.bg }]}>
          <Ionicons name={ICONS[item.id] ?? 'gift'} size={22} color={tint.fg} />
        </View>
        <View style={styles.itemBody}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemDesc}>{item.description}</Text>
          {line && <Text style={styles.itemState}>{line}</Text>}
          {limit && !reason && <Text style={styles.itemLimit}>{limit}</Text>}
        </View>
      </View>
      {justBought ? (
        <View style={styles.bought} testID={`shop-bought-${item.id}`}>
          <Ionicons name="checkmark-circle" size={18} color={Colors.secondary} />
          <Text style={styles.boughtText}>{justBought}</Text>
        </View>
      ) : null}
      <View style={styles.buyRow}>
        <Text style={[styles.reason, !reason && { opacity: 0 }]} numberOfLines={2}>
          {reason ?? ' '}
        </Text>
        <TouchableOpacity
          style={[styles.priceButton, !item.available && styles.priceButtonOff]}
          onPress={onBuy}
          disabled={!item.available}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Buy ${item.name} for ${item.price} coins`}
          accessibilityState={{ disabled: !item.available }}
          testID={`shop-buy-${item.id}`}
        >
          <CoinGlyph size={14} />
          <Text style={[styles.priceText, !item.available && styles.priceTextOff]}>{item.price}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** Success copy for an item, from the purchase effect. */
function successText(itemId: string, effect: Record<string, any>): string {
  switch (itemId) {
    case 'streak_freeze':
      return `Freeze added. You hold ${effect.streakFreezeCount ?? '?'} of ${effect.cap ?? 2}.`;
    case 'streak_restore':
      return `Your ${effect.currentStreak ?? ''}-day streak is back.`.replace('  ', ' ');
    case 'double_xp_30':
      return 'Double XP is on. Every learning award pays 2×.';
    case 'extra_course':
      return 'One more course added to your allowance.';
    case 'extra_quiz_questions':
      return '25 more quiz questions added to your allowance.';
    case 'pro_pass_24h':
      return 'Pro is on for 24 hours.';
    default:
      return 'Bought.';
  }
}

export default function ShopScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { refreshSubscriptionStatus } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState<ShopItem | null>(null);
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [bought, setBought] = useState<Record<string, string>>({});
  /** The key for the purchase being confirmed: new per tap, kept across retries. */
  const keyRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(false);
      setShop(await getShop());
    } catch (e) {
      console.warn('[Shop] load failed:', e);
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openConfirm = (item: ShopItem) => {
    haptic.tap();
    keyRef.current = newIdempotencyKey(item.id);
    setBuyError(null);
    setConfirm(item);
  };

  const buy = async () => {
    if (!confirm || buying) return;
    const item = confirm;
    setBuying(true);
    setBuyError(null);
    try {
      const result = await purchaseItem(item.id, keyRef.current ?? newIdempotencyKey(item.id));
      haptic.success();
      setBought((b) => ({ ...b, [item.id]: successText(item.id, result.effect) }));
      setShop((s) => (s ? { ...s, coins: result.coins } : s));
      setConfirm(null);
      keyRef.current = null;
      void syncGamificationState();
      if (item.id === 'pro_pass_24h') {
        // Pro is server-side; RevenueCat doesn't know. Note the pass so the
        // Pro check keeps it on, then re-verify so every gate opens now.
        noteServerProPass(result.effect?.proPass?.endsAt);
        refreshSubscriptionStatus().catch(() => {});
      }
      load();
    } catch (e) {
      haptic.error();
      const err = e as PurchaseError;
      // A final answer (coded 4xx) ends this attempt; a network failure keeps
      // the same key so "Try again" can't charge twice.
      if (err?.retryable === false) keyRef.current = null;
      setBuyError(err?.retryable ? "Couldn't reach the shop. Try again, you won't be charged twice." : shopErrorText(err?.code, err?.message));
      if (err?.retryable === false) load();
    } finally {
      setBuying(false);
    }
  };

  const items = shop ? visibleShopItems(shop) : [];
  const passLeft = shop?.proPass ? secondsUntil(shop.proPass.endsAt, now) : 0;
  const doubleLeft = shop?.doubleXp ? secondsUntil(shop.doubleXp.endsAt, now) : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={() => router.back()} accessibilityLabel="Go back" accessibilityRole="button">
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Shop</Text>
        <View style={styles.headerButton} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ flex: 1 }} />
      ) : error || !shop ? (
        <View style={styles.empty}>
          <Mascot mood="sad" size={120} />
          <Text style={styles.emptyTitle}>The shop didn&apos;t load</Text>
          <Text style={styles.emptyBody}>Check your connection and try again.</Text>
          <AppButton title="Try again" onPress={() => { setLoading(true); load(); }} style={{ marginTop: Spacing.md, alignSelf: 'stretch' }} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[Colors.primary]} />}
        >
          <View style={styles.balance}>
            <Mascot mood="wave" size={92} />
            <View style={{ flex: 1 }}>
              <Text style={styles.balanceLabel}>Your coins</Text>
              <View style={styles.balanceRow}>
                <CoinGlyph size={26} />
                <Text style={styles.balanceNumber} testID="shop-coins">{shop.coins.toLocaleString()}</Text>
              </View>
              <Text style={styles.balanceHint}>Every XP award pays coins, about 1 for every 10 XP.</Text>
            </View>
          </View>

          {(passLeft > 0 || doubleLeft > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Running now</Text>
              {passLeft > 0 && (
                <View style={[styles.card, styles.activeCard]} testID="shop-pass-active">
                  <View style={styles.itemRow}>
                    <View style={[styles.itemIcon, { backgroundColor: Colors.primaryLight }]}>
                      <Ionicons name="diamond" size={22} color={Colors.primary} />
                    </View>
                    <View style={styles.itemBody}>
                      <Text style={styles.itemName}>Pro pass</Text>
                      <Text style={styles.countdown}>{formatCountdown(passLeft)} left</Text>
                    </View>
                  </View>
                  {PRO_PASS_PERKS.map((p) => (
                    <View key={p} style={styles.perk}>
                      <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                      <Text style={styles.perkText}>{p}</Text>
                    </View>
                  ))}
                </View>
              )}
              {doubleLeft > 0 && (
                <View style={[styles.card, styles.activeCard]} testID="shop-double-active">
                  <View style={styles.itemRow}>
                    <View style={[styles.itemIcon, { backgroundColor: '#FFF4D1' }]}>
                      <Ionicons name="flash" size={22} color="#B77900" />
                    </View>
                    <View style={styles.itemBody}>
                      <Text style={styles.itemName}>Double XP</Text>
                      <Text style={styles.countdown}>{formatCountdown(doubleLeft)} left</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Spend coins</Text>
            {items.map((item) => (
              <ItemCard key={item.id} item={item} now={now} onBuy={() => openConfirm(item)} justBought={bought[item.id] ?? null} />
            ))}
          </View>
        </ScrollView>
      )}

      <Modal visible={!!confirm} transparent animationType="slide" onRequestClose={() => !buying && setConfirm(null)}>
        <Pressable style={styles.backdrop} onPress={() => !buying && setConfirm(null)} />
        {confirm && (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]} testID="shop-confirm">
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>Buy {confirm.name}?</Text>
            <Text style={styles.sheetBody}>{confirm.description}</Text>
            {confirm.id === 'pro_pass_24h' &&
              PRO_PASS_PERKS.map((p) => (
                <View key={p} style={styles.perk}>
                  <Ionicons name="checkmark" size={16} color={Colors.secondary} />
                  <Text style={styles.perkText}>{p}</Text>
                </View>
              ))}
            <View style={styles.sheetPrice}>
              <CoinGlyph size={18} />
              <Text style={styles.sheetPriceText}>
                {confirm.price} of your {shop?.coins.toLocaleString() ?? 0}
              </Text>
            </View>
            {buyError && <Text style={styles.sheetError}>{buyError}</Text>}
            <AppButton title={buyError ? 'Try again' : `Buy for ${confirm.price}`} onPress={buy} loading={buying} testID="shop-confirm-buy" />
            <AppButton title="Not now" variant="secondary" onPress={() => setConfirm(null)} disabled={buying} style={{ marginTop: Spacing.sm }} />
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 20, color: Colors.text.primary },
  content: { paddingHorizontal: Spacing.md },

  balance: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm },
  balanceLabel: { fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.secondary },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  balanceNumber: { fontFamily: 'Urbanist_700Bold', fontSize: 40, color: Colors.text.primary },
  balanceHint: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.tertiary, marginTop: 2 },

  section: { marginTop: Spacing.lg },
  sectionTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 18, color: Colors.text.primary, marginBottom: Spacing.sm },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  activeCard: { borderColor: Colors.primary },
  itemRow: { flexDirection: 'row', gap: Spacing.md },
  itemIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  itemBody: { flex: 1 },
  itemName: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  itemDesc: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },
  itemState: { fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.primary, marginTop: 6 },
  itemLimit: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.tertiary, marginTop: 4 },
  countdown: { fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.primary, marginTop: 2 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginLeft: 2 },
  perkText: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.primary },

  buyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.sm, gap: Spacing.sm },
  reason: { flex: 1, fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.secondary },
  priceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    borderBottomWidth: 4,
    borderBottomColor: Colors.primaryDark,
  },
  priceButtonOff: { backgroundColor: Colors.ui.divider, borderBottomColor: Colors.ui.border },
  priceText: { fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.white },
  priceTextOff: { color: Colors.text.tertiary },
  bought: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.sm, backgroundColor: '#E7F5EC', borderRadius: 8, padding: Spacing.sm },
  boughtText: { flex: 1, fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.secondaryDark },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  emptyTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 20, color: Colors.text.primary, marginTop: Spacing.md },
  emptyBody: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },

  backdrop: { flex: 1, backgroundColor: 'rgba(10, 9, 16, 0.45)' },
  sheet: { backgroundColor: Colors.background.primary, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.ui.border, marginBottom: Spacing.md },
  sheetTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 22, color: Colors.text.primary },
  sheetBody: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, marginTop: 4 },
  sheetPrice: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: Spacing.md },
  sheetPriceText: { fontFamily: 'Urbanist_600SemiBold', fontSize: 16, color: Colors.text.primary },
  sheetError: { fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.error, marginBottom: Spacing.sm },
});
