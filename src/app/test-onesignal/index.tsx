/**
 * OneSignal Test Route
 *
 * Test page for OneSignal integration.
 * Access at: /test-onesignal
 */

import React from 'react';
import { View } from 'react-native';
import { OneSignalTestComponent } from '@/components/OneSignalTestComponent';

export default function OneSignalTestPage() {
  return (
    <View style={{ flex: 1 }}>
      <OneSignalTestComponent />
    </View>
  );
}