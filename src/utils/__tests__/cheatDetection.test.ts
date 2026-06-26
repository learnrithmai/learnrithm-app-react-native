/**
 * TDD Tests for Cheat Detection Utilities
 *
 * Tests for detecting various forms of quiz cheating
 */

import {
  detectTabSwitch,
  detectScreenshot,
  analyzeTimePattern,
  detectRapidSelection,
  analyzeAnswerPattern,
  calculateIntegrityScore,
  generateBehaviorPattern,
  detectScreenRecording
} from '../cheatDetection';

import type {
  CheatEvent,
  CheatWarning,
  TimeAnalysis,
  BehaviorPattern
} from '@/types/cheatDetection';

describe('CheatDetection - Tab Switch Detection', () => {
  it('should detect single tab switch', () => {
    const event = detectTabSwitch({
      timestamp: Date.now(),
      duration: 5000,
      questionIndex: 2
    });

    expect(event).toBeDefined();
    expect(event.type).toBe('TAB_SWITCH');
    expect(event.duration).toBe(5000);
    expect(event.questionIndex).toBe(2);
  });

  it('should detect multiple tab switches within threshold', () => {
    const baseTime = Date.now();
    const events: CheatEvent[] = [];

    for (let i = 0; i < 3; i++) {
      events.push(detectTabSwitch({
        timestamp: baseTime + i * 10000,
        duration: 3000,
        questionIndex: i
      }));
    }

    expect(events.length).toBe(3);
    expect(events[0].type).toBe('TAB_SWITCH');
    expect(events[1].type).toBe('TAB_SWITCH');
    expect(events[2].type).toBe('TAB_SWITCH');
  });

  it('should calculate warning severity based on tab switch count', () => {
    const config = {
      maxTabSwitches: 2,
      warnAfterWarnings: 1
    };

    const events: CheatEvent[] = [];
    for (let i = 0; i < 4; i++) {
      events.push(detectTabSwitch({
        timestamp: Date.now() + i * 10000,
        duration: 3000,
        questionIndex: i
      }));
    }

    const tabSwitches = events.filter(e => e.type === 'TAB_SWITCH');
    const severity = tabSwitches.length <= config.maxTabSwitches ? 'LOW' :
                     tabSwitches.length <= config.maxTabSwitches + 2 ? 'MEDIUM' : 'HIGH';

    expect(severity).toBe('HIGH');
  });
});

describe('CheatDetection - Screenshot Detection', () => {
  it('should detect screenshot attempt', () => {
    const event = detectScreenshot({
      timestamp: Date.now(),
      questionIndex: 5
    });

    expect(event).toBeDefined();
    expect(event.type).toBe('SCREENSHOT');
    expect(event.questionIndex).toBe(5);
  });

  it('should detect multiple screenshots', () => {
    const baseTime = Date.now();
    const events: CheatEvent[] = [];

    for (let i = 0; i < 3; i++) {
      events.push(detectScreenshot({
        timestamp: baseTime + i * 15000,
        questionIndex: i + 3
      }));
    }

    expect(events.length).toBe(3);
    expect(events.every(e => e.type === 'SCREENSHOT')).toBe(true);
  });
});

describe('CheatDetection - Time Pattern Analysis', () => {
  it('should detect abnormally fast responses', () => {
    const timeAnalysis = analyzeTimePattern({
      questionIndex: 1,
      timeSpent: 1500, // 1.5 seconds
      averageTime: 8000,
      minTimePerQuestion: 3000
    });

    expect(timeAnalysis.isSuspicious).toBe(true);
    expect(timeAnalysis.reason).toContain('too fast');
  });

  it('should detect abnormally slow responses', () => {
    const timeAnalysis = analyzeTimePattern({
      questionIndex: 5,
      timeSpent: 45000, // 45 seconds
      averageTime: 8000,
      minTimePerQuestion: 3000,
      maxTimeDeviation: 3
    });

    expect(timeAnalysis.isSuspicious).toBe(true);
    expect(timeAnalysis.reason).toContain('too slow');
  });

  it('should detect response time outliers', () => {
    const timeAnalysis = analyzeTimePattern({
      questionIndex: 3,
      timeSpent: 500,
      averageTime: 10000,
      minTimePerQuestion: 3000,
      maxTimeDeviation: 2
    });

    expect(timeAnalysis.isSuspicious).toBe(true);
    expect(timeAnalysis.deviation).toBeGreaterThan(2);
  });

  it('should not flag normal response times', () => {
    const timeAnalysis = analyzeTimePattern({
      questionIndex: 2,
      timeSpent: 7500,
      averageTime: 8000,
      minTimePerQuestion: 3000,
      maxTimeDeviation: 2
    });

    expect(timeAnalysis.isSuspicious).toBe(false);
  });
});

describe('CheatDetection - Rapid Selection Detection', () => {
  it('should detect rapid selections within time window', () => {
    const selections = [
      { timestamp: Date.now(), questionIndex: 1 },
      { timestamp: Date.now() + 100, questionIndex: 2 },
      { timestamp: Date.now() + 200, questionIndex: 3 },
      { timestamp: Date.now() + 300, questionIndex: 4 }
    ];

    const event = detectRapidSelection({
      selections,
      threshold: 4, // More than 4 selections per second
      timeWindow: 1000
    });

    expect(event).toBeDefined();
    expect(event.type).toBe('RAPID_SELECTION');
    expect(event.selectionsCount).toBe(4);
  });

  it('should not flag normal selection pace', () => {
    const selections = [
      { timestamp: Date.now(), questionIndex: 1 },
      { timestamp: Date.now() + 3000, questionIndex: 2 },
      { timestamp: Date.now() + 6000, questionIndex: 3 }
    ];

    const event = detectRapidSelection({
      selections,
      threshold: 4,
      timeWindow: 1000
    });

    expect(event).toBeNull();
  });
});

describe('CheatDetection - Answer Pattern Analysis', () => {
  it('should detect all-same answer pattern', () => {
    const answers = ['A', 'A', 'A', 'A', 'A'];

    const event = analyzeAnswerPattern({
      answers,
      startIndex: 0
    });

    expect(event).toBeDefined();
    expect(event.pattern).toBe('ALL_SAME');
  });

  it('should detect alternating answer pattern', () => {
    const answers = ['A', 'B', 'A', 'B', 'A', 'B'];

    const event = analyzeAnswerPattern({
      answers,
      startIndex: 0
    });

    expect(event).toBeDefined();
    expect(event.pattern).toBe('ALTERNATING');
  });

  it('should detect sequential answer pattern', () => {
    const answers = ['A', 'B', 'C', 'D', 'A'];

    const event = analyzeAnswerPattern({
      answers,
      startIndex: 0
    });

    expect(event).toBeDefined();
    expect(event.pattern).toBe('SEQUENTIAL');
  });

  it('should not flag random answer patterns', () => {
    const answers = ['C', 'A', 'D', 'B', 'A', 'C'];

    const event = analyzeAnswerPattern({
      answers,
      startIndex: 0
    });

    expect(event).toBeNull();
  });
});

describe('CheatDetection - Integrity Score', () => {
  it('should calculate perfect integrity score with no violations', () => {
    const score = calculateIntegrityScore({
      totalEvents: 0,
      totalQuestions: 10,
      tabSwitches: 0,
      screenshots: 0,
      timeViolations: 0
    });

    expect(score).toBe(100);
  });

  it('should reduce integrity score for violations', () => {
    const score = calculateIntegrityScore({
      totalEvents: 5,
      totalQuestions: 10,
      tabSwitches: 2,
      screenshots: 1,
      timeViolations: 2
    });

    expect(score).toBeLessThan(100);
    expect(score).toBeGreaterThan(50);
  });

  it('should give very low score for multiple violations', () => {
    const score = calculateIntegrityScore({
      totalEvents: 15,
      totalQuestions: 10,
      tabSwitches: 8,
      screenshots: 4,
      timeViolations: 3
    });

    expect(score).toBeLessThan(40);
  });
});

describe('CheatDetection - Behavior Patterns', () => {
  it('should generate TOO_FAST pattern', () => {
    const pattern = generateBehaviorPattern({
      timeAnalyses: [
        { questionIndex: 0, timeSpent: 1000, averageTime: 8000, isSuspicious: true, reason: 'too fast' },
        { questionIndex: 1, timeSpent: 1200, averageTime: 8000, isSuspicious: true, reason: 'too fast' }
      ],
      totalTime: 2200,
      questionCount: 2
    });

    expect(pattern.type).toBe('TOO_FAST');
    expect(pattern.confidence).toBeGreaterThan(0.8);
  });

  it('should generate SUSPICIOUS_PATTERN for alternating answers', () => {
    const pattern = generateBehaviorPattern({
      answerPattern: 'ALTERNATING',
      consistencyScore: 0.95
    });

    expect(pattern.type).toBe('SUSPICIOUS_PATTERN');
    expect(pattern.description).toContain('alternating');
  });
});

describe('CheatDetection - Screen Recording Detection', () => {
  it('should detect screen recording attempt', () => {
    const event = detectScreenRecording({
      timestamp: Date.now(),
      questionIndex: 3,
      duration: 15000
    });

    expect(event).toBeDefined();
    expect(event.type).toBe('SCREEN_RECORDING');
    expect(event.questionIndex).toBe(3);
    expect(event.duration).toBe(15000);
  });

  it('should detect multiple screen recording sessions', () => {
    const baseTime = Date.now();
    const events = [];

    for (let i = 0; i < 2; i++) {
      events.push(detectScreenRecording({
        timestamp: baseTime + i * 30000,
        questionIndex: i + 5,
        duration: 10000 + i * 5000
      }));
    }

    expect(events.length).toBe(2);
    expect(events[0].type).toBe('SCREEN_RECORDING');
    expect(events[1].type).toBe('SCREEN_RECORDING');
    expect(events[1].duration).toBe(15000);
  });

  it('should track recording duration for severity assessment', () => {
    const shortRecording = detectScreenRecording({
      timestamp: Date.now(),
      questionIndex: 1,
      duration: 5000 // Short recording
    });

    const longRecording = detectScreenRecording({
      timestamp: Date.now() + 10000,
      questionIndex: 2,
      duration: 60000 // Long recording (1 minute)
    });

    expect(shortRecording.duration).toBeLessThan(longRecording.duration);
    expect(longRecording.duration).toBeGreaterThan(30000); // More than 30 seconds
  });

  it('should include question context in recording events', () => {
    const event = detectScreenRecording({
      timestamp: Date.now(),
      questionIndex: 7,
      duration: 20000
    });

    expect(event.questionIndex).toBeDefined();
    expect(event.questionIndex).toBe(7);
    expect(event.timestamp).toBeDefined();
    expect(event.timestamp).toBeLessThanOrEqual(Date.now());
  });
});
