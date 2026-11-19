/** Scratch repro: isolate RNTL v13 + fake timers cleanup hang. DELETE after. */
import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';

describe('repro', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('A: plain render + fake timers', () => {
    jest.useFakeTimers();
    render(<Text>hello</Text>);
    jest.useRealTimers();
    expect(true).toBe(true);
  });

  it('B: render a hook harness (useState only) + fake timers', async () => {
    jest.useFakeTimers();
    function Harness() { const [x] = useState(1); return <Text>{x}</Text>; }
    render(<Harness />);
    await act(async () => { await Promise.resolve(); });
    jest.useRealTimers();
    expect(true).toBe(true);
  });

  it('C: harness with a mount effect + mocked expo-updates import', async () => {
    jest.useFakeTimers();
    jest.doMock('expo-updates', () => ({
      useUpdates: () => ({ isDownloading: false, downloadProgress: undefined }),
      checkForUpdateAsync: () => Promise.resolve({ isAvailable: false }),
      fetchUpdateAsync: () => Promise.resolve({}),
      reloadAsync: () => Promise.resolve(),
    }));
    function Harness() {
      const [, setX] = useState(0);
      useEffect(() => { setX(1); }, []);
      return <Text>ok</Text>;
    }
    render(<Harness />);
    await act(async () => { await Promise.resolve(); });
    jest.useRealTimers();
    expect(true).toBe(true);
  });

  it('D: real useOtaUpdate hook (isDev true in this env)', async () => {
    jest.useFakeTimers();
    let captured: string | undefined;
    function Harness() {
      const { phase } = require('@/components/updates/useOtaUpdate').useOtaUpdate();
      captured = phase;
      return <Text>{phase}</Text>;
    }
    render(<Harness />);
    await act(async () => { await Promise.resolve(); });
    jest.useRealTimers();
    expect(captured).toBe('none');
  });

  it('E: real OtaUpdateGate with children', async () => {
    jest.useFakeTimers();
    const { OtaUpdateGate } = require('@/components/updates/useOtaUpdate');
    const { getByText } = render(
      <OtaUpdateGate><Text>CHILDREN OK</Text></OtaUpdateGate>,
    );
    await act(async () => { await Promise.resolve(); });
    jest.useRealTimers();
    expect(getByText('CHILDREN OK')).toBeTruthy();
  });
});
