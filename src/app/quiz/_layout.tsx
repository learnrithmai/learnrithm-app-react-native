import { Stack } from 'expo-router';
import { Colors } from '@/styles/theme';

export default function QuizLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'card',
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: Colors.background.primary },
      }}
    />
  );
}
