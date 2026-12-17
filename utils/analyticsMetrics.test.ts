import { describe, it, expect } from 'vitest';
import {
  computeWeightedReadiness,
  computeCalibrationStats,
  computePacingStats,
  buildCompletedSessionRecord,
  aggregateCrossSessionStats,
  getCanonicalQuestionKey,
} from './analyticsMetrics';
import { Question, UserAnswer } from '../types';

const makeQ = (overrides: Partial<Question> = {}): Question => ({
  id: 1,
  refId: 'OSG_Ch01_Q01',
  question_text: 'Sample?',
  choices: { A: 'A', B: 'B' },
  correct_answer: 'A',
  explanation: 'Because A.',
  domain: 'Domain 1',
  subDomain: '1.1',
  topic: '1.1.1',
  chapter: 'Chapter 1',
  heading: 'Security Governance',
  ...overrides,
});

const makeA = (overrides: Partial<UserAnswer> = {}, qOverrides: Partial<Question> = {}): UserAnswer => {
  const q = makeQ(qOverrides);
  return {
    questionId: q.id,
    question: q,
    selectedOption: 'A',
    isCorrect: true,
    confidence: 'high',
    timeSpentSeconds: 50,
    ...overrides,
  };
};

describe('computeWeightedReadiness', () => {
  it('returns null for non-CISSP custom domains', () => {
    const res = computeWeightedReadiness([
      { domain: 'AWS Cloud Practitioner', isCorrect: true, confidence: 'high' },
    ]);
    expect(res).toBeNull();
  });

  it('weights Domain 1 (16%) and Domain 2 (10%) accurately and flags pass blockers below 70%', () => {
    // Domain 1: 60% (3/5), Domain 2: 90% (9/10)
    // Weighted = (0.60 * 0.16 + 0.90 * 0.10) / (0.16 + 0.10) = 0.186 / 0.26 = 71.54% -> 72%
    const answers = [
      ...Array.from({ length: 3 }, () => ({ domain: 'Domain 1', isCorrect: true, confidence: 'high' as const })),
      ...Array.from({ length: 2 }, () => ({ domain: 'Domain 1', isCorrect: false, confidence: 'low' as const })),
      ...Array.from({ length: 9 }, () => ({ domain: 'Domain 2', isCorrect: true, confidence: 'high' as const })),
      ...Array.from({ length: 1 }, () => ({ domain: 'Domain 2', isCorrect: false, confidence: 'low' as const })),
    ];
    const res = computeWeightedReadiness(answers);
    expect(res).not.toBeNull();
    expect(res!.weightedAccuracyPct).toBe(72);
    expect(res!.domainsTestedCount).toBe(2);
    expect(res!.domainsPassingCount).toBe(1);
    expect(res!.passBlockers.map((b) => b.domainNum)).toEqual([1]);
  });
});

describe('computeCalibrationStats', () => {
  it('detects overconfidence when high-confidence accuracy is below 85% with >= 3 items', () => {
    const answers = [
      makeA({ isCorrect: true, confidence: 'high' }, { id: 1 }),
      makeA({ isCorrect: false, confidence: 'high' }, { id: 2 }),
      makeA({ isCorrect: false, confidence: 'high' }, { id: 3 }),
      makeA({ isCorrect: false, confidence: 'low' }, { id: 4 }),
    ];
    const stats = computeCalibrationStats(answers);
    expect(stats.high.accuracyPct).toBe(33);
    expect(stats.low.accuracyPct).toBe(0);
    expect(stats.overconfidenceAlert).toBe(true);
    expect(stats.calibrationScore).not.toBeNull();
  });
});

describe('computePacingStats', () => {
  it('computes average pace and identifies time traps', () => {
    const answers = [
      makeA({ isCorrect: true, timeSpentSeconds: 40 }, { id: 1, chapter: 'Chapter 1' }),
      makeA({ isCorrect: false, timeSpentSeconds: 120 }, { id: 2, chapter: 'Chapter 6' }),
      makeA({ isCorrect: false, timeSpentSeconds: 110 }, { id: 3, chapter: 'Chapter 6' }),
    ];
    const stats = computePacingStats(answers);
    expect(stats.avgSeconds).toBe(90);
    expect(stats.paceStatus).toBe('over_pace');
    expect(stats.timeTraps[0].label).toBe('Chapter 6');
    expect(stats.timeTraps[0].wrongCount).toBe(2);
    expect(stats.timeTraps[0].avgWrongSeconds).toBe(115);
  });

  it('handles sessions without timing data gracefully', () => {
    const stats = computePacingStats([makeA({ timeSpentSeconds: undefined })]);
    expect(stats.paceStatus).toBe('no_data');
    expect(stats.avgSeconds).toBeNull();
  });
});

describe('aggregateCrossSessionStats', () => {
  it('uses latest attempt per question so mastered retries leave the weak pool', () => {
    const sess1 = buildCompletedSessionRecord(
      [
        makeA({ isCorrect: false, confidence: 'high' }, { id: 1, refId: 'PT_1.1', domain: 'Domain 1', chapter: 'Chapter 2', heading: 'Risk Responses' }),
        makeA({ isCorrect: false, confidence: 'low' }, { id: 2, refId: 'PT_1.2', domain: 'Domain 2', chapter: 'Chapter 5', heading: 'Data Classification' }),
      ],
      'Session 1',
      'STANDARD'
    );
    sess1.timestamp = 1000;

    // Session 2: user masters PT_1.1!
    const sess2 = buildCompletedSessionRecord(
      [
        makeA({ isCorrect: true, confidence: 'high' }, { id: 1, refId: 'PT_1.1', domain: 'Domain 1', chapter: 'Chapter 2', heading: 'Risk Responses' }),
      ],
      'Session 2',
      'STANDARD'
    );
    sess2.timestamp = 2000;

    const agg = aggregateCrossSessionStats([sess1, sess2], 100);
    expect(agg.sessionsCount).toBe(2);
    expect(agg.uniqueQuestionsAttempted).toBe(2);
    expect(agg.uniqueQuestionsMastered).toBe(1);
    expect(agg.coveragePct).toBe(2);
    expect(agg.weakQuestionKeys).toEqual([getCanonicalQuestionKey({ refId: 'PT_1.2' })]);
    expect(agg.dangerQuestionKeys).toEqual([]);
  });
});
