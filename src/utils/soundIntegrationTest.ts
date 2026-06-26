/**
 * Sound Integration Test Suite
 *
 * Comprehensive testing for quiz sound effects integration including:
 * - Sound playback functionality
 * - UI controls responsiveness
 * - Settings persistence
 * - Cross-platform compatibility
 * - Performance impact
 */

import { quizSoundManager } from '@/utils/quizSoundManager';
import type { SoundEffectType, SoundSettings } from '@/types/quizSoundEffects';

export class SoundIntegrationTester {
  private testResults: Map<string, boolean> = new Map();
  private performanceMetrics: Map<string, number> = new Map();

  /**
   * Run all integration tests
   */
  async runAllTests(): Promise<{
    passed: number;
    failed: number;
    results: Map<string, boolean>;
    performance: Map<string, number>;
  }> {
    console.log('🔬 Starting Sound Integration Tests...');

    await this.testSoundPlayback();
    await this.testHapticFeedback();
    await this.testSettingsPersistence();
    await this.testUIResponsiveness();
    await this.testPerformanceImpact();
    await this.testCrossPlatformCompatibility();

    const passed = Array.from(this.testResults.values()).filter(r => r).length;
    const failed = Array.from(this.testResults.values()).filter(r => !r).length;

    console.log(`✅ Tests completed: ${passed} passed, ${failed} failed`);

    return {
      passed,
      failed,
      results: this.testResults,
      performance: this.performanceMetrics,
    };
  }

  /**
   * Test sound playback functionality
   */
  private async testSoundPlayback(): Promise<void> {
    console.log('🔊 Testing sound playback...');

    const soundTypes: SoundEffectType[] = ['correct', 'incorrect', 'completion', 'streak', 'hint', 'timeout'];

    for (const soundType of soundTypes) {
      try {
        const startTime = Date.now();
        await quizSoundManager.playSound(soundType);
        const duration = Date.now() - startTime;

        this.performanceMetrics.set(`sound_${soundType}_duration`, duration);
        this.testResults.set(`sound_${soundType}_playback`, true);
        console.log(`  ✓ ${soundType} sound played successfully (${duration}ms)`);
      } catch (error) {
        this.testResults.set(`sound_${soundType}_playback`, false);
        console.error(`  ✗ ${soundType} sound failed:`, error);
      }
    }
  }

  /**
   * Test haptic feedback
   */
  private async testHapticFeedback(): Promise<void> {
    console.log('📳 Testing haptic feedback...');

    const patterns: Array<'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'> = [
      'light', 'medium', 'heavy', 'success', 'warning', 'error'
    ];

    for (const pattern of patterns) {
      try {
        await quizSoundManager.triggerHaptic(pattern);
        this.testResults.set(`haptic_${pattern}`, true);
        console.log(`  ✓ ${pattern} haptic triggered`);
      } catch (error) {
        this.testResults.set(`haptic_${pattern}`, false);
        console.error(`  ✗ ${pattern} haptic failed:`, error);
      }
    }
  }

  /**
   * Test settings persistence
   */
  private async testSettingsPersistence(): Promise<void> {
    console.log('💾 Testing settings persistence...');

    try {
      // Save custom settings
      const customSettings: SoundSettings = {
        soundsEnabled: false,
        hapticsEnabled: true,
        masterVolume: 0.5,
        correctSoundEnabled: false,
        incorrectSoundEnabled: true,
        completionSoundEnabled: true,
        streakSoundEnabled: false,
      };

      quizSoundManager.updateSettings(customSettings);
      await quizSoundManager.saveSettings();

      // Load and verify
      await quizSoundManager.loadSettings();
      const loadedSettings = quizSoundManager.getSettings();

      const settingsMatch = Object.keys(customSettings).every(key => {
        return customSettings[key as keyof SoundSettings] === loadedSettings[key as keyof SoundSettings];
      });

      this.testResults.set('settings_persistence', settingsMatch);
      console.log(settingsMatch ? '  ✓ Settings persist correctly' : '  ✗ Settings persistence failed');

      // Reset to defaults
      quizSoundManager.resetSettings();
      await quizSoundManager.saveSettings();
    } catch (error) {
      this.testResults.set('settings_persistence', false);
      console.error('  ✗ Settings persistence failed:', error);
    }
  }

  /**
   * Test UI responsiveness
   */
  private async testUIResponsiveness(): Promise<void> {
    console.log('🎛️ Testing UI responsiveness...');

    try {
      // Test volume changes
      const startTime = Date.now();
      quizSoundManager.setVolume(0.5);
      const volumeChangeTime = Date.now() - startTime;
      this.performanceMetrics.set('volume_change_duration', volumeChangeTime);

      // Test mute/unmute
      const muteStartTime = Date.now();
      quizSoundManager.mute();
      quizSoundManager.unmute();
      const muteToggleTime = Date.now() - muteStartTime;
      this.performanceMetrics.set('mute_toggle_duration', muteToggleTime);

      this.testResults.set('ui_responsiveness', true);
      console.log(`  ✓ UI responsive (volume: ${volumeChangeTime}ms, mute: ${muteToggleTime}ms)`);
    } catch (error) {
      this.testResults.set('ui_responsiveness', false);
      console.error('  ✗ UI responsiveness failed:', error);
    }
  }

  /**
   * Test performance impact
   */
  private async testPerformanceImpact(): Promise<void> {
    console.log('⚡ Testing performance impact...');

    try {
      // Test rapid sound playback
      const startTime = Date.now();
      const iterations = 10;

      for (let i = 0; i < iterations; i++) {
        await quizSoundManager.playSound('correct', { soundOnly: true });
      }

      const totalTime = Date.now() - startTime;
      const avgTime = totalTime / iterations;
      this.performanceMetrics.set('rapid_playback_avg_duration', avgTime);

      const isPerformant = avgTime < 100; // Should be less than 100ms per sound
      this.testResults.set('performance_impact', isPerformant);

      console.log(`  ${isPerformant ? '✓' : '⚠'} Performance: ${avgTime.toFixed(2)}ms avg (${iterations} iterations)`);
    } catch (error) {
      this.testResults.set('performance_impact', false);
      console.error('  ✗ Performance test failed:', error);
    }
  }

  /**
   * Test cross-platform compatibility
   */
  private async testCrossPlatformCompatibility(): Promise<void> {
    console.log('🌐 Testing cross-platform compatibility...');

    const platform = typeof window !== 'undefined' ? 'web' : 'native';

    try {
      // Test platform-specific audio playback
      const startTime = Date.now();
      await quizSoundManager.playSound('correct');
      const duration = Date.now() - startTime;

      this.performanceMetrics.set('platform_playback_duration', duration);

      const platformWorks = duration < 1000; // Should complete within 1 second
      this.testResults.set('platform_compatibility', platformWorks);

      console.log(`  ${platformWorks ? '✓' : '⚠'} ${platform} platform: ${duration}ms`);
    } catch (error) {
      this.testResults.set('platform_compatibility', false);
      console.error(`  ✗ ${platform} platform failed:`, error);
    }
  }

  /**
   * Get detailed test report
   */
  getTestReport(): string {
    let report = '\n📊 Sound Integration Test Report\n';
    report += '='.repeat(50) + '\n\n';

    let passed = 0;
    let failed = 0;

    for (const [test, result] of this.testResults) {
      const status = result ? '✅ PASS' : '❌ FAIL';
      report += `${status}: ${test}\n`;
      if (result) passed++;
      else failed++;
    }

    report += '\n⚡ Performance Metrics\n';
    report += '-'.repeat(30) + '\n';

    for (const [metric, value] of this.performanceMetrics) {
      report += `${metric}: ${value.toFixed(2)}ms\n`;
    }

    report += '\n📈 Summary\n';
    report += '-'.repeat(30) + '\n';
    report += `Total: ${this.testResults.size} tests\n`;
    report += `Passed: ${passed} (${((passed / this.testResults.size) * 100).toFixed(1)}%)\n`;
    report += `Failed: ${failed} (${((failed / this.testResults.size) * 100).toFixed(1)}%)\n`;

    return report;
  }

  /**
   * Clear test results
   */
  clearResults(): void {
    this.testResults.clear();
    this.performanceMetrics.clear();
  }
}

// Export singleton instance
export const soundIntegrationTester = new SoundIntegrationTester();

/**
 * Convenience function to run tests from console
 */
export const runSoundTests = async () => {
  const results = await soundIntegrationTester.runAllTests();
  console.log(soundIntegrationTester.getTestReport());
  return results;
};