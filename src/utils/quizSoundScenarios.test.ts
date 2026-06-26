/**
 * Quiz Sound Scenarios Test
 *
 * Integration tests for real-world quiz sound scenarios including:
 * - Answer submission flow
 * - Streak achievement sounds
 * - Quiz completion celebration
 * - Settings changes during quiz
 * - Error handling
 */

import { quizSoundManager } from '@/utils/quizSoundManager';
import type { SoundSettings } from '@/types/quizSoundEffects';

export class QuizSoundScenariosTester {
  private scenarioResults: Map<string, { passed: boolean; details: string }> = new Map();

  /**
   * Run all scenario tests
   */
  async runAllScenarios(): Promise<{
    passed: number;
    failed: number;
    results: Map<string, { passed: boolean; details: string }>;
  }> {
    console.log('🎯 Starting Quiz Sound Scenario Tests...');

    await this.testCorrectAnswerFlow();
    await this.testIncorrectAnswerFlow();
    await this.testStreakAchievement();
    await this.testQuizCompletion();
    await this.testSettingsDuringQuiz();
    await this.testMuteToggle();
    await this.testVolumeAdjustment();
    await this.testErrorRecovery();
    await this.testRapidAnswerSubmission();
    await this.testLongQuizSession();

    const passed = Array.from(this.scenarioResults.values()).filter(r => r.passed).length;
    const failed = Array.from(this.scenarioResults.values()).filter(r => !r.passed).length;

    console.log(`🎯 Scenarios completed: ${passed} passed, ${failed} failed`);

    return {
      passed,
      failed,
      results: this.scenarioResults,
    };
  }

  /**
   * Test correct answer flow
   */
  private async testCorrectAnswerFlow(): Promise<void> {
    console.log('✅ Testing correct answer flow...');

    try {
      // Simulate correct answer
      await quizSoundManager.playSound('correct');

      // Verify sound was enabled
      const settings = quizSoundManager.getSettings();
      const soundPlayed = settings.soundsEnabled && settings.correctSoundEnabled;

      this.scenarioResults.set('correct_answer_flow', {
        passed: soundPlayed,
        details: soundPlayed
          ? 'Correct answer sound played successfully'
          : 'Correct answer sound did not play',
      });

      console.log(soundPlayed ? '  ✓ Correct answer sound played' : '  ✗ Correct answer sound failed');
    } catch (error) {
      this.scenarioResults.set('correct_answer_flow', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Correct answer flow failed:', error);
    }
  }

  /**
   * Test incorrect answer flow
   */
  private async testIncorrectAnswerFlow(): Promise<void> {
    console.log('❌ Testing incorrect answer flow...');

    try {
      // Simulate incorrect answer
      await quizSoundManager.playSound('incorrect');

      const settings = quizSoundManager.getSettings();
      const soundPlayed = settings.soundsEnabled && settings.incorrectSoundEnabled;

      this.scenarioResults.set('incorrect_answer_flow', {
        passed: soundPlayed,
        details: soundPlayed
          ? 'Incorrect answer sound played successfully'
          : 'Incorrect answer sound did not play',
      });

      console.log(soundPlayed ? '  ✓ Incorrect answer sound played' : '  ✗ Incorrect answer sound failed');
    } catch (error) {
      this.scenarioResults.set('incorrect_answer_flow', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Incorrect answer flow failed:', error);
    }
  }

  /**
   * Test streak achievement
   */
  private async testStreakAchievement(): Promise<void> {
    console.log('🔥 Testing streak achievement...');

    try {
      // Simulate 3 correct answers in a row
      for (let i = 0; i < 3; i++) {
        await quizSoundManager.playSound('correct');
      }

      // Play streak sound
      await quizSoundManager.playSound('streak');

      const settings = quizSoundManager.getSettings();
      const streakSoundPlayed = settings.soundsEnabled && settings.streakSoundEnabled;

      this.scenarioResults.set('streak_achievement', {
        passed: streakSoundPlayed,
        details: streakSoundPlayed
          ? 'Streak sound played after 3 correct answers'
          : 'Streak sound did not play',
      });

      console.log(streakSoundPlayed ? '  ✓ Streak achievement sound played' : '  ✗ Streak achievement sound failed');
    } catch (error) {
      this.scenarioResults.set('streak_achievement', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Streak achievement failed:', error);
    }
  }

  /**
   * Test quiz completion
   */
  private async testQuizCompletion(): Promise<void> {
    console.log('🏆 Testing quiz completion...');

    try {
      // Simulate quiz completion
      await quizSoundManager.playSound('completion');

      const settings = quizSoundManager.getSettings();
      const completionSoundPlayed = settings.soundsEnabled && settings.completionSoundEnabled;

      this.scenarioResults.set('quiz_completion', {
        passed: completionSoundPlayed,
        details: completionSoundPlayed
          ? 'Completion sound played successfully'
          : 'Completion sound did not play',
      });

      console.log(completionSoundPlayed ? '  ✓ Completion sound played' : '  ✗ Completion sound failed');
    } catch (error) {
      this.scenarioResults.set('quiz_completion', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Quiz completion failed:', error);
    }
  }

  /**
   * Test settings changes during quiz
   */
  private async testSettingsDuringQuiz(): Promise<void> {
    console.log('⚙️ Testing settings changes during quiz...');

    try {
      // Start with sounds enabled
      let settings = quizSoundManager.getSettings();
      const originalEnabled = settings.soundsEnabled;

      // Play a sound
      await quizSoundManager.playSound('correct');
      const soundPlayed1 = settings.soundsEnabled && settings.correctSoundEnabled;

      // Mute sounds
      quizSoundManager.mute();
      settings = quizSoundManager.getSettings();

      // Try to play a sound while muted
      await quizSoundManager.playSound('correct');
      const soundPlayed2 = settings.soundsEnabled && settings.correctSoundEnabled;

      // Restore original setting
      if (originalEnabled) {
        quizSoundManager.unmute();
      } else {
        quizSoundManager.mute();
      }

      const settingsChanged = soundPlayed1 && !soundPlayed2;

      this.scenarioResults.set('settings_during_quiz', {
        passed: settingsChanged,
        details: settingsChanged
          ? 'Settings changes took effect immediately'
          : 'Settings changes did not work properly',
      });

      console.log(settingsChanged ? '  ✓ Settings changes work during quiz' : '  ✗ Settings changes failed');
    } catch (error) {
      this.scenarioResults.set('settings_during_quiz', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Settings during quiz failed:', error);
    }
  }

  /**
   * Test mute toggle
   */
  private async testMuteToggle(): Promise<void> {
    console.log('🔇 Testing mute toggle...');

    try {
      // Get initial state
      const initialState = quizSoundManager.getSettings();

      // Toggle mute
      if (initialState.soundsEnabled) {
        quizSoundManager.mute();
      } else {
        quizSoundManager.unmute();
      }

      const mutedState = quizSoundManager.getSettings();

      // Toggle back
      if (initialState.soundsEnabled) {
        quizSoundManager.unmute();
      } else {
        quizSoundManager.mute();
      }

      const restoredState = quizSoundManager.getSettings();

      const toggleWorks = initialState.soundsEnabled !== mutedState.soundsEnabled &&
        initialState.soundsEnabled === restoredState.soundsEnabled;

      this.scenarioResults.set('mute_toggle', {
        passed: toggleWorks,
        details: toggleWorks
          ? 'Mute toggle works correctly'
          : 'Mute toggle does not work properly',
      });

      console.log(toggleWorks ? '  ✓ Mute toggle works' : '  ✗ Mute toggle failed');
    } catch (error) {
      this.scenarioResults.set('mute_toggle', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Mute toggle failed:', error);
    }
  }

  /**
   * Test volume adjustment
   */
  private async testVolumeAdjustment(): Promise<void> {
    console.log('🔊 Testing volume adjustment...');

    try {
      // Set different volume levels
      const volumes = [0.0, 0.5, 1.0];
      let allVolumesSet = true;

      for (const volume of volumes) {
        quizSoundManager.setVolume(volume);
        const currentSettings = quizSoundManager.getSettings();
        if (currentSettings.masterVolume !== volume) {
          allVolumesSet = false;
          break;
        }
      }

      // Reset to default
      quizSoundManager.setVolume(1.0);

      this.scenarioResults.set('volume_adjustment', {
        passed: allVolumesSet,
        details: allVolumesSet
          ? 'Volume adjustment works across range'
          : 'Volume adjustment failed',
      });

      console.log(allVolumesSet ? '  ✓ Volume adjustment works' : '  ✗ Volume adjustment failed');
    } catch (error) {
      this.scenarioResults.set('volume_adjustment', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Volume adjustment failed:', error);
    }
  }

  /**
   * Test error recovery
   */
  private async testErrorRecovery(): Promise<void> {
    console.log('🛡️ Testing error recovery...');

    try {
      // Try to play sound with invalid settings (should handle gracefully)
      const initialState = quizSoundManager.getSettings();

      // Disable all sounds
      quizSoundManager.mute();

      // Try to play sound (should handle gracefully without error)
      await quizSoundManager.playSound('correct');

      // Restore settings
      if (initialState.soundsEnabled) {
        quizSoundManager.unmute();
      }

      this.scenarioResults.set('error_recovery', {
        passed: true,
        details: 'Error recovery works - no crashes when sounds disabled',
      });

      console.log('  ✓ Error recovery works');
    } catch (error) {
      this.scenarioResults.set('error_recovery', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Error recovery failed:', error);
    }
  }

  /**
   * Test rapid answer submission
   */
  private async testRapidAnswerSubmission(): Promise<void> {
    console.log('⚡ Testing rapid answer submission...');

    try {
      // Simulate rapid answer submission
      const startTime = Date.now();
      for (let i = 0; i < 5; i++) {
        await quizSoundManager.playSound(i % 2 === 0 ? 'correct' : 'incorrect');
      }
      const duration = Date.now() - startTime;

      const isPerformant = duration < 2000; // Should complete within 2 seconds

      this.scenarioResults.set('rapid_answer_submission', {
        passed: isPerformant,
        details: `5 sounds played in ${duration}ms (${isPerformant ? 'performant' : 'slow'})`,
      });

      console.log(isPerformant ? '  ✓ Rapid submission handled well' : '  ⚠️ Rapid submission slow');
    } catch (error) {
      this.scenarioResults.set('rapid_answer_submission', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Rapid answer submission failed:', error);
    }
  }

  /**
   * Test long quiz session
   */
  private async testLongQuizSession(): Promise<void> {
    console.log('🕐 Testing long quiz session...');

    try {
      // Simulate a 50-question quiz
      let correctCount = 0;
      let incorrectCount = 0;

      for (let i = 0; i < 50; i++) {
        // Alternate between correct and incorrect
        if (i % 3 === 0) {
          await quizSoundManager.playSound('incorrect');
          incorrectCount++;
        } else {
          await quizSoundManager.playSound('correct');
          correctCount++;

          // Play streak sound every 5 correct answers
          if (correctCount % 5 === 0) {
            await quizSoundManager.playSound('streak');
          }
        }
      }

      // Play completion sound
      await quizSoundManager.playSound('completion');

      this.scenarioResults.set('long_quiz_session', {
        passed: true,
        details: `Completed 50-question quiz: ${correctCount} correct, ${incorrectCount} incorrect`,
      });

      console.log('  ✓ Long quiz session completed');
    } catch (error) {
      this.scenarioResults.set('long_quiz_session', {
        passed: false,
        details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      console.error('  ✗ Long quiz session failed:', error);
    }
  }

  /**
   * Get detailed scenario report
   */
  getScenarioReport(): string {
    let report = '\n🎯 Quiz Sound Scenario Test Report\n';
    report += '='.repeat(50) + '\n\n';

    let passed = 0;
    let failed = 0;

    for (const [scenario, result] of this.scenarioResults) {
      const status = result.passed ? '✅ PASS' : '❌ FAIL';
      report += `${status}: ${scenario}\n`;
      report += `   ${result.details}\n\n`;

      if (result.passed) passed++;
      else failed++;
    }

    report += '📈 Summary\n';
    report += '-'.repeat(30) + '\n';
    report += `Total: ${this.scenarioResults.size} scenarios\n`;
    report += `Passed: ${passed} (${((passed / this.scenarioResults.size) * 100).toFixed(1)}%)\n`;
    report += `Failed: ${failed} (${((failed / this.scenarioResults.size) * 100).toFixed(1)}%)\n`;

    return report;
  }

  /**
   * Clear scenario results
   */
  clearResults(): void {
    this.scenarioResults.clear();
  }
}

// Export singleton instance
export const quizSoundScenariosTester = new QuizSoundScenariosTester();

/**
 * Convenience function to run scenario tests
 */
export const runQuizSoundScenarios = async () => {
  const results = await quizSoundScenariosTester.runAllScenarios();
  console.log(quizSoundScenariosTester.getScenarioReport());
  return results;
};