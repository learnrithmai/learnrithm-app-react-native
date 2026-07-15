import React from 'react';
import { Redirect } from 'expo-router';

export default function Root() {
  // Redirect to welcome screen - auth check will happen in protected routes
  return <Redirect href="/auth/WelcomeScreen" />;
}