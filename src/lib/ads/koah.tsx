/**
 * Koah (fallback ad network): one client for the whole app.
 *
 * Koah bids in a slot only after Hola has had its turn and come back empty
 * (see ChatAdBanner). The publisher ID is public (it's the same token the web
 * app's Koah script uses). If Koah fails to initialise, the app renders
 * exactly as before, Hola-only.
 */
import React from 'react';
import { Koah, KoahBrowserModal, KoahProvider } from 'koah-react-native';

const PUBLISHER_ID = process.env.EXPO_PUBLIC_KOAH_PUBLISHER_ID || 'e98378cd-419c-4067-ac45-b10175f96b7c';

function initKoah(): ReturnType<typeof Koah.init> | null {
  try {
    return Koah.init({ publisherId: PUBLISHER_ID });
  } catch (error) {
    console.warn('[Koah] init failed, Hola only:', error);
    return null;
  }
}

export const koahClient = initKoah();

/** Wraps the app with Koah's provider and its in-app browser for ad clicks. */
export function KoahRoot({ children }: { children: React.ReactNode }) {
  if (!koahClient) return <>{children}</>;
  return (
    <KoahProvider client={koahClient}>
      {children}
      <KoahBrowserModal />
    </KoahProvider>
  );
}
