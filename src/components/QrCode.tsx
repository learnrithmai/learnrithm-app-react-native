/**
 * A QR code drawn with react-native-svg from the in-repo encoder
 * (lib/qr/qrMatrix). Renders nothing when the value cannot be encoded.
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { qrMatrix, qrPath } from '@/lib/qr/qrMatrix';

export default function QrCode({
  value,
  size = 180,
  color = '#0A0910',
  testID,
}: {
  value: string;
  size?: number;
  color?: string;
  testID?: string;
}) {
  const path = useMemo(() => {
    const matrix = qrMatrix(value);
    return matrix ? qrPath(matrix) : null;
  }, [value]);
  if (!path) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="QR code to join" testID={testID}>
      <Svg width={size} height={size} viewBox={`0 0 ${path.size} ${path.size}`}>
        <Rect x={0} y={0} width={path.size} height={path.size} fill="#FFFFFF" />
        <Path d={path.d} fill={color} />
      </Svg>
    </View>
  );
}
