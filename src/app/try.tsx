/**
 * https://app.learnrithm.com/try opened in the installed app. The demo quiz
 * is for people without the app (App Clip / web); someone who has it goes to
 * the real quiz screen.
 */
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function TryLink() {
  const { isAuthenticated, isInitialLoading } = useAuth();
  if (isInitialLoading) return null;
  return <Redirect href={isAuthenticated ? '/quiz' : '/'} />;
}
