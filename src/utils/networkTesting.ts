/**
 * Network Testing Utilities
 *
 * Provides tools for testing network scenarios and connection quality
 */

import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface NetworkTestResult {
  testType: string;
  success: boolean;
  duration: number;
  details?: any;
  timestamp: number;
}

export interface NetworkQualityReport {
  overallQuality: 'excellent' | 'good' | 'fair' | 'poor' | 'offline';
  latency: number;
  bandwidth: number;
  reliability: number;
  tests: NetworkTestResult[];
  timestamp: number;
}

export class NetworkTester {
  private static instance: NetworkTester;
  private testResults: NetworkTestResult[] = [];
  private readonly STORAGE_KEY = 'network_test_results';

  private constructor() {}

  public static getInstance(): NetworkTester {
    if (!NetworkTester.instance) {
      NetworkTester.instance = new NetworkTester();
    }
    return NetworkTester.instance;
  }

  /**
   * Run comprehensive network test
   */
  public async runNetworkTest(): Promise<NetworkQualityReport> {
    this.testResults = [];
    const startTime = Date.now();

    console.log('[NetworkTester] Starting comprehensive network test...');

    // Test 1: Basic connectivity
    await this.testBasicConnectivity();

    // Test 2: DNS resolution
    await this.testDNSResolution();

    // Test 3: API endpoint connectivity
    await this.testAPIConnectivity();

    // Test 4: Latency test
    const latency = await this.testLatency();

    // Test 5: Bandwidth test (simplified)
    const bandwidth = await this.testBandwidth();

    const duration = Date.now() - startTime;

    // Calculate overall quality
    const overallQuality = this.calculateOverallQuality(latency, bandwidth);

    const report: NetworkQualityReport = {
      overallQuality,
      latency,
      bandwidth,
      reliability: this.calculateReliability(),
      tests: this.testResults,
      timestamp: Date.now(),
    };

    // Save report
    await this.saveReport(report);

    console.log(`[NetworkTester] Network test completed in ${duration}ms`);
    console.log(`[NetworkTester] Quality: ${overallQuality}, Latency: ${latency}ms, Bandwidth: ${bandwidth}Mbps`);

    return report;
  }

  /**
   * Test basic network connectivity
   */
  private async testBasicConnectivity(): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let details: any = {};

    try {
      const state = await NetInfo.fetch();
      success = state.isConnected ?? false;
      details = {
        isConnected: success,
        type: state.type,
        isConnectionExpensive: state.details?.isConnectionExpensive,
      };
    } catch (error) {
      details = { error: (error as Error).message };
    }

    this.testResults.push({
      testType: 'basic_connectivity',
      success,
      duration: Date.now() - startTime,
      details,
      timestamp: Date.now(),
    });
  }

  /**
   * Test DNS resolution
   */
  private async testDNSResolution(): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let details: any = {};

    try {
      // Try to resolve a common domain
      const testDomain = 'google.com';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      await fetch(`https://${testDomain}`, {
        method: 'HEAD',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      success = true;
      details = { domain: testDomain };
    } catch (error) {
      details = { error: (error as Error).message };
    }

    this.testResults.push({
      testType: 'dns_resolution',
      success,
      duration: Date.now() - startTime,
      details,
      timestamp: Date.now(),
    });
  }

  /**
   * Test API endpoint connectivity
   */
  private async testAPIConnectivity(): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let details: any = {};

    try {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'https://api.learnrithm.com/api/v2';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(`${apiUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      success = response.ok;
      details = {
        url: apiUrl,
        status: response.status,
        ok: response.ok,
      };
    } catch (error) {
      details = { error: (error as Error).message };
    }

    this.testResults.push({
      testType: 'api_connectivity',
      success,
      duration: Date.now() - startTime,
      details,
      timestamp: Date.now(),
    });
  }

  /**
   * Test network latency
   */
  private async testLatency(): Promise<number> {
    const startTime = Date.now();
    let latency = 0;
    let details: any = {};

    try {
      const measurements: number[] = [];

      // Take multiple measurements for accuracy
      for (let i = 0; i < 5; i++) {
        const requestStart = Date.now();
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        await fetch('https://www.google.com/favicon.ico', {
          method: 'HEAD',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        measurements.push(Date.now() - requestStart);

        // Small delay between measurements
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Calculate average latency
      latency = Math.round(measurements.reduce((a, b) => a + b, 0) / measurements.length);
      details = { measurements, average: latency };

    } catch (error) {
      details = { error: (error as Error).message };
      latency = 500; // Default to high latency on error
    }

    this.testResults.push({
      testType: 'latency',
      success: latency < 500,
      duration: Date.now() - startTime,
      details,
      timestamp: Date.now(),
    });

    return latency;
  }

  /**
   * Test network bandwidth (simplified)
   */
  private async testBandwidth(): Promise<number> {
    const startTime = Date.now();
    let bandwidth = 1; // Default to 1 Mbps
    let details: any = {};

    try {
      // Download a small file and measure time
      const testFile = 'https://www.google.com/favicon.ico';
      const downloadStart = Date.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(testFile, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const blob = await response.blob();
      const downloadTime = Date.now() - downloadStart;
      const sizeInBits = blob.size * 8;
      const bandwidthBps = sizeInBits / (downloadTime / 1000);
      bandwidth = Math.round(bandwidthBps / 1000000); // Convert to Mbps

      details = {
        fileSize: blob.size,
        downloadTime,
        bandwidthMbps: bandwidth,
      };
    } catch (error) {
      details = { error: (error as Error).message };
    }

    this.testResults.push({
      testType: 'bandwidth',
      success: bandwidth > 0.5,
      duration: Date.now() - startTime,
      details,
      timestamp: Date.now(),
    });

    return bandwidth;
  }

  /**
   * Calculate overall network quality
   */
  private calculateOverallQuality(latency: number, bandwidth: number): 'excellent' | 'good' | 'fair' | 'poor' | 'offline' {
    if (latency === 0 && bandwidth === 0) {
      return 'offline';
    }

    if (latency < 50 && bandwidth > 10) {
      return 'excellent';
    } else if (latency < 100 && bandwidth > 5) {
      return 'good';
    } else if (latency < 200 && bandwidth > 1) {
      return 'fair';
    } else {
      return 'poor';
    }
  }

  /**
   * Calculate reliability based on test results
   */
  private calculateReliability(): number {
    if (this.testResults.length === 0) {
      return 0;
    }

    const successfulTests = this.testResults.filter(test => test.success).length;
    return Math.round((successfulTests / this.testResults.length) * 100);
  }

  /**
   * Save test report to storage
   */
  private async saveReport(report: NetworkQualityReport): Promise<void> {
    try {
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(report));
    } catch (error) {
      console.error('[NetworkTester] Error saving report:', error);
    }
  }

  /**
   * Get last test report
   */
  public async getLastReport(): Promise<NetworkQualityReport | null> {
    try {
      const data = await AsyncStorage.getItem(this.STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('[NetworkTester] Error loading report:', error);
      return null;
    }
  }

  /**
   * Clear test results
   */
  public clearResults(): void {
    this.testResults = [];
  }

  /**
   * Get test results
   */
  public getResults(): NetworkTestResult[] {
    return [...this.testResults];
  }
}

export const networkTester = NetworkTester.getInstance();

export default NetworkTester;