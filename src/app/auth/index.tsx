import React from 'react';
import { Stack } from 'expo-router';
import { OnboardingProvider } from '@/context/OnboardingContext';
import AuthLayout from './_layout';

/**
 * Auth Route Wrapper
 *
 * Provides the AuthLayout as the route component.
 * This file-based route wrapper is required because AuthLayout
 * manages the Stack structure internally.
 */
export default function AuthRoute() {
  return <AuthLayout />;
}
