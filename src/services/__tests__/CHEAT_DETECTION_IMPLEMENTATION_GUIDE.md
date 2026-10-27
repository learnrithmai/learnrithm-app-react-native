# Quiz Cheat Detection Implementation Guide

<!-- STATUS CORRECTION (2026-10-27, due diligence): READ THIS FIRST -->
> ⚠️ **STATUS: INACTIVE — THE INTEGRATION BELOW WAS NEVER APPLIED.** The cheat
> detection chain (types/cheatDetection → utils/cheatDetection →
> services/cheatDetectionStorage → services/cheatDetectionService →
> hooks/useQuizCheatDetection → components/QuizCheatDetection +
> CheatWarningModal) has **no importers outside the chain itself** — no quiz
> screen, route or layout mounts it. This file is an integration *manual*, not
> evidence of an integration: the shipped app performs no cheat detection.


## Overview
The Quiz Cheat Detection system provides comprehensive cheating detection for quiz sessions including:
- Tab switching detection
- Screenshot attempt detection
- Time-based pattern analysis
- Rapid selection detection
- Answer pattern analysis
- User warnings and penalties
- Quiz cancellation for severe violations

## Architecture

### Core Components
1. **Types** (`src/types/cheatDetection.ts`) - Type definitions
2. **Utilities** (`src/utils/cheatDetection.ts`) - Detection algorithms
3. **Storage Service** (`src/services/cheatDetectionStorage.ts`) - Data persistence
4. **Main Service** (`src/services/cheatDetectionService.ts`) - Orchestration
5. **UI Components** (`src/components/CheatWarningModal.tsx`) - User interface
6. **React Hook** (`src/hooks/useQuizCheatDetection.ts`) - React integration

### Data Flow
```
Quiz Screen → Cheat Detection Service → Detection Algorithms
                                          ↓
                                    Storage Service
                                          ↓
                                    Warning System → User Interface
```

## Integration into Quiz Screen

### Step 1: Add Cheat Detection to Quiz Screen

Import the necessary components at the top of your quiz screen:

```typescript
import { QuizCheatDetection } from '@/components/QuizCheatDetection';
import type { CheatPenalty, QuizCheatReport } from '@/types/cheatDetection';
import CheatDetectionService from '@/services/cheatDetectionService';
```

### Step 2: Add State Management

Add these state variables to your quiz component:

```typescript
const [cheatDetectionEnabled, setCheatDetectionEnabled] = useState(true);
const [integrityScore, setIntegrityScore] = useState(100);
const [cheatReport, setCheatReport] = useState<QuizCheatReport | null>(null);
const [currentPenalty, setCurrentPenalty] = useState<CheatPenalty | null>(null);
```

### Step 3: Wrap Quiz Content

Wrap your quiz content with the `QuizCheatDetection` component:

```typescript
<QuizCheatDetection
  quizId={currentQuizId}
  enabled={cheatDetectionEnabled}
  maxTabSwitches={3}
  maxScreenshots={2}
  onQuizCancelled={handleQuizCancelled}
  onPenaltyApplied={handlePenaltyApplied}
  onIntegrityScoreChange={handleIntegrityScoreChange}
  onReportGenerated={handleReportGenerated}
  totalQuestions={questions.length}
>
  {/* Your existing quiz content */}
</QuizCheatDetection>
```

### Step 4: Implement Callbacks

Add these callback functions:

```typescript
const handleQuizCancelled = (reason: string) => {
  console.log('Quiz cancelled due to cheating:', reason);

  // Show alert to user
  Alert.alert(
    'Quiz Cancelled',
    `Your quiz has been cancelled due to: ${reason}`,
    [
      {
        text: 'OK',
        onPress: () => {
          router.back();
        }
      }
    ]
  );
};

const handlePenaltyApplied = (penalty: CheatPenalty) => {
  console.log('Penalty applied:', penalty);
  setCurrentPenalty(penalty);

  // Apply point deduction
  if (penalty.type === 'POINT_DEDUCTION' && penalty.points) {
    setScore(prevScore => Math.max(0, prevScore - penalty.points!));
  }
};

const handleIntegrityScoreChange = (score: number) => {
  console.log('Integrity score updated:', score);
  setIntegrityScore(score);
};

const handleReportGenerated = (report: QuizCheatReport) => {
  console.log('Cheat report generated:', report);
  setCheatReport(report);
};
```

### Step 5: Update Answer Submission

Modify your answer submission to record timing:

```typescript
const handleAnswerSelect = async (answerIndex: number) => {
  if (!currentQuestion || selectedAnswer !== null) return;

  const correctAnswer = currentQuestion.correctAnswer;
  const isCorrect = answerIndex === correctAnswer;

  // Record answer timing for cheat detection
  await cheatDetectionService?.recordAnswer(currentQuestionIndex, String.fromCharCode(65 + answerIndex));

  // ... rest of your answer handling logic
};
```

### Step 6: Add Question Start Tracking

Update your question navigation to track timing:

```typescript
const navigateToQuestion = (index: number) => {
  // Start timing for new question
  cheatDetectionService?.startQuestion(index);

  setCurrentQuestionIndex(index);
  setSelectedAnswer(null);
  setShowFeedback(false);
  setQuestionStartTime(Date.now());
};
```

### Step 7: Handle Quiz Completion

Update your quiz completion to generate cheat report:

```typescript
const handleQuizComplete = async () => {
  // Stop cheat detection and get report
  const report = await cheatDetectionService?.getReport();

  if (report) {
    console.log('Final cheat report:', report);

    // You can include this in your quiz results
    setResults(prevResults => ({
      ...prevResults,
      cheatReport: report,
      integrityScore: report.integrityScore
    }));
  }

  await cheatDetectionService?.stop();

  // ... rest of your completion logic
};
```

### Step 8: Display Integrity Score in Results

Add integrity score to your results screen:

```typescript
{/* Add to your results screen */}
<View style={styles.integritySection}>
  <Text style={styles.integrityTitle}>Quiz Integrity</Text>
  <Text style={[
    styles.integrityScore,
    { color: integrityScore >= 80 ? Colors.success : integrityScore >= 60 ? Colors.warning : Colors.error }
  ]}>
    {integrityScore}%
  </Text>
  {cheatReport && cheatReport.recommendations.length > 0 && (
    <View style={styles.recommendations}>
      {cheatReport.recommendations.map((rec, i) => (
        <Text key={i} style={styles.recommendationText}>
          • {rec}
        </Text>
      ))}
    </View>
  )}
</View>
```

## Configuration Options

### Cheat Detection Config

```typescript
interface CheatDetectionConfig {
  enabled: boolean;                      // Enable/disable detection
  maxTabSwitches: number;                 // Max allowed tab switches
  maxScreenshots: number;                 // Max allowed screenshots
  minTimePerQuestion: number;             // Min time per question (ms)
  maxTimeDeviation: number;               // Max std deviations from mean
  rapidSelectionThreshold: number;        // Selections per second threshold
  warnAfterWarnings: number;              # Warnings before penalty
  enableAutoCancel: boolean;             // Auto-cancel on critical violations
  pointDeductionPerViolation: number;    // Points to deduct per violation
}
```

### Severity Levels

- **LOW**: First minor violations (auto-dismiss after 5 seconds)
- **MEDIUM**: Multiple minor violations (requires acknowledgment)
- **HIGH**: Repeated violations (applies penalties)
- **CRITICAL**: Excessive violations (cancels quiz)

## Testing

### Manual Testing Checklist

1. **Tab Switching Detection**
   - Leave app during quiz
   - Return to app
   - Verify warning appears

2. **Screenshot Detection**
   - Take screenshot during quiz
   - Verify warning appears

3. **Time Pattern Detection**
   - Answer questions extremely quickly (< 2 seconds)
   - Verify suspicious timing warning

4. **Rapid Selection Detection**
   - Select multiple answers rapidly
   - Verify rapid selection warning

5. **Answer Pattern Detection**
   - Select same answer for multiple questions
   - Verify pattern warning

6. **Integrity Score**
   - Check score updates in real-time
   - Verify score decreases with violations

7. **Quiz Cancellation**
   - Trigger multiple violations
   - Verify quiz cancellation

## Performance Considerations

1. **Storage**: Cheat detection data is stored in AsyncStorage
2. **Memory**: Service keeps minimal state in memory
3. **Battery**: AppState listener is lightweight
4. **Network**: No network calls required for detection

## Troubleshooting

### Warnings Not Showing
- Check if `enabled` prop is true
- Verify quizId is correct
- Check console for initialization errors

### False Positives
- Adjust `maxTabSwitches` and `maxScreenshots` limits
- Increase `minTimePerQuestion` if users are legitimately fast
- Adjust `maxTimeDeviation` for timing tolerance

### Performance Issues
- Reduce auto-save frequency
- Disable for practice quizzes
- Adjust timing analysis thresholds

## Best Practices

1. **For Exams/Assessments**
   - Use strict settings (maxTabSwitches: 1, maxScreenshots: 0)
   - Enable auto-cancel
   - Higher point deductions

2. **For Practice Quizzes**
   - Use lenient settings (maxTabSwitches: 5, maxScreenshots: 3)
   - Disable auto-cancel
   - Lower point deductions
   - Focus on warnings over penalties

3. **For Low-Stakes Quizzes**
   - Consider disabling detection entirely
   - Use only for analytics
   - Focus on learning experience

## Future Enhancements

- Machine learning pattern detection
- Biometric verification integration
- Proctoring mode with camera monitoring
- Real-time proctor notifications
- Advanced statistical analysis
- Custom violation rules per quiz type
