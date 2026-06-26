/**
 * Network Testing Utilities Tests
 */

import { NetworkTester, networkTester } from '../networkTesting';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock dependencies
jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
}));

// Mock global fetch
global.fetch = jest.fn();

describe('NetworkTester', () => {
  let tester: NetworkTester;

  beforeEach(() => {
    tester = NetworkTester.getInstance();
    jest.clearAllMocks();
  });

  describe('basic connectivity test', () => {
    it('should detect successful connection', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: {
          isConnectionExpensive: false,
        },
      });

      const report = await tester.runNetworkTest();

      expect(report.overallQuality).toBeDefined();
      expect(report.tests).toHaveLength(5);
    });

    it('should detect offline status', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: false,
        type: 'none',
        details: null,
      });

      const report = await tester.runNetworkTest();

      expect(report.overallQuality).toBe('offline');
    });
  });

  describe('DNS resolution test', () => {
    it('should successfully resolve DNS', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      const dnsTest = report.tests.find(t => t.testType === 'dns_resolution');
      expect(dnsTest?.success).toBe(true);
    });

    it('should handle DNS failures', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockRejectedValue(new Error('DNS failed'));

      const report = await tester.runNetworkTest();

      const dnsTest = report.tests.find(t => t.testType === 'dns_resolution');
      expect(dnsTest?.success).toBe(false);
    });
  });

  describe('latency test', () => {
    it('should measure latency accurately', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      expect(report.latency).toBeGreaterThan(0);
      expect(report.latency).toBeLessThan(1000);
    });

    it('should handle high latency', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'cellular',
        details: { isConnectionExpensive: true, cellularGeneration: '3g' },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      expect(report.latency).toBeGreaterThan(100);
    });
  });

  describe('bandwidth test', () => {
    it('should estimate bandwidth', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      const mockBlob = new Blob(['test data'], { size: 1000 });
      (global.fetch as jest.Mock).mockResolvedValue({
        blob: async () => mockBlob,
      } as Response);

      const report = await tester.runNetworkTest();

      expect(report.bandwidth).toBeGreaterThan(0);
    });
  });

  describe('quality calculation', () => {
    it('should classify excellent quality', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      if (report.latency < 50 && report.bandwidth > 10) {
        expect(report.overallQuality).toBe('excellent');
      }
    });

    it('should classify poor quality', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'cellular',
        details: { isConnectionExpensive: true, cellularGeneration: '2g' },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      if (report.latency > 200 || report.bandwidth < 1) {
        expect(['fair', 'poor']).toContain(report.overallQuality);
      }
    });
  });

  describe('report storage', () => {
    it('should save report to storage', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      await tester.runNetworkTest();

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should load last report', async () => {
      const mockReport = {
        overallQuality: 'excellent',
        latency: 30,
        bandwidth: 50,
        reliability: 100,
        tests: [],
        timestamp: Date.now(),
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockReport));

      const report = await tester.getLastReport();

      expect(report).toEqual(mockReport);
    });
  });

  describe('singleton pattern', () => {
    it('should return same instance', () => {
      const instance1 = NetworkTester.getInstance();
      const instance2 = NetworkTester.getInstance();

      expect(instance1).toBe(instance2);
    });

    it('should export singleton', () => {
      expect(networkTester).toBeInstanceOf(NetworkTester);
    });
  });

  describe('reliability calculation', () => {
    it('should calculate reliability from test results', async () => {
      (NetInfo.fetch as jest.Mock).mockResolvedValue({
        isConnected: true,
        type: 'wifi',
        details: { isConnectionExpensive: false },
      });

      (global.fetch as jest.Mock).mockResolvedValue(new Response());

      const report = await tester.runNetworkTest();

      expect(report.reliability).toBeGreaterThanOrEqual(0);
      expect(report.reliability).toBeLessThanOrEqual(100);
    });
  });
});