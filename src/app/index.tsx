import React from 'react';
import { Redirect } from 'expo-router';

export default function Root() {
  // Redirect to dashboard as the main entry point
  return <Redirect href="/dashboard" />;
}
