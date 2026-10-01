import React, { useEffect, useState } from 'react';
import { View, Text, Modal, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Purchases } from 'react-native-purchases';
import { logPurchaseEvent } from '@/services/firebaseAnalytics';
import { appsFlyerService } from '@/services/appsflyer';
import { Typography, Spacing, BorderRadius } from '@/styles/theme';

// Fallback only — the sheet primarily reads packs from the RC 'credits' offering
const PACK_IDS = ['credits_3', 'credits_10', 'credits_20', 'credits_60', 'credits_150'];

/** Buy-credits sheet — lists RC consumable packs, purchases on tap. Credits are
 *  granted server-side by the RC webhook (NON_RENEWING_PURCHASE → PURCHASE). */
export default function CreditPackSheet({ visible, onClose, onPurchased }: {
  visible: boolean;
  onClose: () => void;
  onPurchased: () => void;
}) {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        // Read packs from the RC 'credits' OFFERING, not a hardcoded list —
        // adding/retiring pack sizes later is dashboard-only.
        const offerings = await Purchases.getOfferings();
        // .filter(Boolean): RC can hold packages with no store product attached —
        // never render those as rows (they'd have undefined title/price).
        const packs = offerings.all?.credits?.availablePackages?.map((p: any) => p.product).filter(Boolean) ?? [];
        const resolved = packs.length ? packs : await Purchases.getProducts(PACK_IDS).catch(() => []);
        if (!cancelled) setProducts(resolved);
      } catch (e: any) {
        if (!cancelled) setError('Credit packs are not available yet. Try again soon.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [visible]);

  const buy = async (product: any) => {
    setBuying(product.identifier);
    try {
      await Purchases.purchaseStoreProduct(product);
      // Purchase analytics — same convention as services/revenuecat.ts, so
      // consumable credit revenue reaches the Firebase/AppsFlyer attribution
      // stack (Meta/TikTok) instead of staying invisible.
      const transactionId = `purchase_${Date.now()}`;
      logPurchaseEvent({
        transactionId,
        amount: product.price,
        currency: product.currencyCode || 'USD',
        itemName: (product.title || '').replace('Learnrithm ', ''),
        itemId: product.identifier,
      }).catch(() => {});
      appsFlyerService.logPurchase({
        transactionId,
        amount: product.price,
        currency: product.currencyCode || 'USD',
        productName: (product.title || '').replace('Learnrithm ', ''),
        itemId: product.identifier,
      }).catch(() => {});
      onPurchased();
    } catch (e: any) {
      if (!e?.userCancelled) setError('Purchase failed. Please try again.');
    } finally {
      setBuying(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Tutor credits</Text>
          <Text style={styles.subtitle}>1 credit = 1 minute with your AI teacher</Text>
          {loading ? (
            <View style={styles.loadingWrap}><ActivityIndicator size="large" color="#4ADE80" /></View>
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <FlatList
              data={products}
              keyExtractor={(p) => p.identifier}
              style={{ width: '100%' }}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.packRow} onPress={() => buy(item)} disabled={buying !== null}>
                  <Text style={styles.packTitle}>{item.title}</Text>
                  <Text style={styles.packPrice}>{buying === item.identifier ? 'Buying…' : item.priceString}</Text>
                </TouchableOpacity>
              )}
            />
          )}
          <TouchableOpacity onPress={onClose} style={styles.closeRow}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#12211C',
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    maxHeight: '70%',
    alignItems: 'center',
    gap: Spacing.sm,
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
  loadingWrap: {
    padding: Spacing.xl,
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
