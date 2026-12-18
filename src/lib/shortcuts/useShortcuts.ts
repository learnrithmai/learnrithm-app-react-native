/**
 * Mount once inside the navigator: routes home-screen quick actions and Siri
 * shortcuts through expo-router, and keeps "Continue {course}" current.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { getWidgetData, subscribeWidgetData } from '@/lib/widgets/widgetData';
import { consumePendingIntentRoute } from './intentLinks';
import { clearQuickActions, listenForQuickActions, syncQuickActions } from './quickActions';
import { quickActionToRoute } from './routes';

export function useShortcuts({ ready, signedIn }: { ready: boolean; signedIn: boolean }) {
  const router = useRouter();
  const pendingRoute = useRef<string | null>(null);
  const canNavigate = ready && signedIn;
  const canNavigateRef = useRef(canNavigate);
  canNavigateRef.current = canNavigate;

  // Taps and Siri hand-offs. Held until the navigator is ready and the
  // learner is signed in, so a cold start never navigates into a blank stack.
  useEffect(() => {
    const go = (route: string | null) => {
      if (!route) return;
      if (!canNavigateRef.current) {
        pendingRoute.current = route;
        return;
      }
      setTimeout(() => router.push(route as any), 0);
    };

    const stopQuickActions = listenForQuickActions((action) => go(quickActionToRoute(action)));
    go(consumePendingIntentRoute());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') go(consumePendingIntentRoute());
    });
    return () => {
      stopQuickActions();
      sub.remove();
    };
  }, [router]);

  useEffect(() => {
    if (!canNavigate || !pendingRoute.current) return;
    const route = pendingRoute.current;
    pendingRoute.current = null;
    setTimeout(() => router.push(route as any), 0);
  }, [canNavigate, router]);

  // Dynamic "Continue {course title}".
  useEffect(() => {
    if (!ready) return;
    if (!signedIn) {
      clearQuickActions();
      return;
    }
    // Same "current course" the Continue-learning widget shows.
    syncQuickActions(getWidgetData().course);
    return subscribeWidgetData((data) => {
      syncQuickActions(data.course);
    });
  }, [ready, signedIn]);
}
