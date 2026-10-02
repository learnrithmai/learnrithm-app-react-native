import React, { useEffect, useState } from 'react';
import { View, Text, Modal, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Purchases from 'react-native-purchases'; // default export — named import is undefined at runtime (typings lie)
import RevenueCatUI from 'react-native-purchases-ui'; // same native package the Pro paywall uses — no rebuild needed
import { logPurchaseEvent } from '@/services/firebaseAnalytics';
import { appsFlyerService } from '@/services/appsflyer';
import { Typography, Spacing, BorderRadius } from '@/styles/theme';

// Fallback only — the primary UI is the RC dashboard-designed paywall
// attached to the 'credits' offering
const PACK_IDS = ['credits_3', 'credits_10', 'credits_20', 'credits_60', 'credits_150'];

/** Buy-credits sheet — renders the RevenueCat Paywall for the `credits`
 *  offering (designed/updated in the RC dashboard, zero app releases).
 *  Falls back to a plain pack list if the offering can't be fetched, so the
 *  sheet never dead-ends. Credits are granted server-side by the RC webhook
 *  (NON_RENEWING_PURCHASE → PURCHASE). */
export default function CreditPackSheet({ visible, onClose, onPurchased }: {
  visible: boolean;
  onClose: () => void;
  onPurchased: () => void;
}) {
  const [offering, setOffering] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Fallback-list state (only used when the offering is unavailable)
  const [products, setProducts] = useState<any[]>([]);
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const offerings = await Purchases.getOfferings();
        if (cancelled) return;
        const credits = offerings.all?.credits ?? offerings.all?.['credits'] ?? null;
        console.log('[CreditPacks] offering found:', !!credits, '| ids:', Object.keys(offerings.all ?? {}));
        if (credits) {
          setOffering(credits);
        } else {
          // Offering unavailable → prime the fallback list
          const resolved = await Purchases.getProducts(PACK_IDS, 'inapp' as any).catch(() => [] as any[]);
          if (!cancelled) setProducts(resolved);
        }
      } catch (e: any) {
        console.warn('[CreditPacks] load error:', e?.message);
        if (!cancelled) setError('Credit packs are not available yet. Try again soon.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [visible]);

  const handlePurchaseCompleted = async (event?: any) => {
    // Purchase analytics — same convention as services/revenuecat.ts, so
    // consumable credit revenue reaches the Firebase/AppsFlyer attribution
    // stack (Meta/TikTok) instead of staying invisible. Resolve price from
    // the offering's packages; skip attribution rather than fabricate amounts.
    const purchasedId = event?.productIdentifier ?? null;
    const pack = offering?.availablePackages?.find?.(
      (p: any) => p?.product?.identifier === purchasedId,
    )?.product;
    if (pack) {
      const transactionId = `purchase_${Date.now()}`;
      logPurchaseEvent({
        transactionId,
        amount: pack.price,
        currency: pack.currencyCode || 'USD',
        itemName: (pack.title || '').replace('Learnrithm ', ''),
        itemId: pack.identifier,
      }).catch(() => {});
      appsFlyerService.logPurchase({
        transactionId,
        amount: pack.price,
        currency: pack.currencyCode || 'USD',
        productName: (pack.title || '').replace('Learnrithm ', ''),
        itemId: pack.identifier,
      }).catch(() => {});
    }
    onPurchased();
  };

  // Fallback-list purchase (offering path failed but products resolved by id)
  const buy = async (product: any) => {
    setBuying(product.identifier);
    try {
      await Purchases.purchaseStoreProduct(product);
      await handlePurchaseCompleted({ productIdentifier: product.identifier });
    } catch (e: any) {
      if (!e?.userCancelled) setError('Purchase failed. Please try again.');
    } finally {
      setBuying(null);
    }
  };

  // Row label comes from the product IDENTIFIER, not the store title —
  // Apple's localized display name ("Credits", localized price tiers) says
  // nothing about what the buyer gets. credits_3 → "3 credits · 3 min".
  const packLabel = (p: any): string => {
    const m = /^credits_(\d+)$/i.exec(String(p?.identifier ?? ''));
    if (m) {
      const n = parseInt(m[1]!, 10);
      return `${n} credit${n === 1 ? '' : 's'} · ${n} min with your teacher`;
    }
    return p?.title ?? 'Credit pack';
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.full}>
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#4ADE80" />
          </View>
        ) : offering ? (
          // Full-screen RC Paywall — design it in the RC dashboard:
          // Paywalls → attach to the 'credits' offering. Copy like
          // "3 credits · 3 min" is set per-package there, dashboard-only.
          <RevenueCatUI.Paywall
            options={{ offering, displayCloseButton: true }}
            onPurchaseCompleted={handlePurchaseCompleted}
            onPurchaseCancelled={onClose}
            onDismiss={onClose}
          />
        ) : error ? (
          <FallbackShell onClose={onClose}>
            <Text style={styles.error}>{error}</Text>
          </FallbackShell>
        ) : (
          <FallbackShell onClose={onClose}>
            <Text style={styles.title}>Tutor credits</Text>
            <Text style={styles.subtitle}>1 credit = 1 minute with your AI teacher</Text>
            <FlatList
              data={products}
              keyExtractor={(p) => p.identifier}
              style={{ width: '100%' }}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.packRow} onPress={() => buy(item)} disabled={buying !== null}>
                  <Text style={styles.packTitle}>{packLabel(item)}</Text>
                  <Text style={styles.packPrice}>{buying === item.identifier ? 'Buying…' : item.priceString}</Text>
                </TouchableOpacity>
              )}
            />
          </FallbackShell>
        )}
      </View>
    </Modal>
  );
}

function FallbackShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <View style={styles.fallbackSheet}>
      {children}
      <TouchableOpacity onPress={onClose} style={styles.closeRow}>
        <Text style={styles.closeText}>Close</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    flex: 1,
    backgroundColor: '#0B1210',
  },
  fallbackSheet: {
    flex: 1,
    backgroundColor: '#12211C',
    padding: Spacing.lg,
    paddingTop: Spacing.xl + Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontSize: Typography.fontSize.lg,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: Typography.fontSize.sm,
    marginBottom: Spacing.sm,
  },
  error: {
    color: '#FF8A80',
    fontSize: Typography.fontSize.sm,
    textAlign: 'center',
    padding: Spacing.md,
  },
  packRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    width: '100%',
  },
  packTitle: {
    color: '#fff',
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
  },
  packPrice: {
    color: '#4ADE80',
    fontSize: Typography.fontSize.md,
    fontWeight: '700',
  },
  closeRow: {
    paddingVertical: Spacing.sm,
    marginTop: Spacing.xs,
  },
  closeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: Typography.fontSize.sm,
  },
});
