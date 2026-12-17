import { CompletedSessionRecord, ConfidenceLevel, SessionAttemptSummary, UserAnswer } from '../types';
import { parseChapterHeadingPairs } from './studyLocator';

export const CISSP_EXAM_TARGET_SECONDS = 72;
export const CISSP_PASSING_THRESHOLD = 70;

export const CISSP_DOMAIN_META: Record<number, { weight: number; shortTitle: string }> = {
  1: { weight: 0.16, shortTitle: 'Security & Risk Mgmt' },
  2: { weight: 0.10, shortTitle: 'Asset Security' },
  3: { weight: 0.13, shortTitle: 'Security Architecture' },
  4: { weight: 0.13, shortTitle: 'Comm & Network Security' },
  5: { weight: 0.13, shortTitle: 'Identity & Access Mgmt' },
  6: { weight: 0.12, shortTitle: 'Security Assessment' },
  7: { weight: 0.13, shortTitle: 'Security Operations' },
  8: { weight: 0.10, shortTitle: 'Software Dev Security' },
};

export interface DomainReadinessItem {
  domainNum: number;
  shortTitle: string;
  weightPct: number;
  total: number;
  correct: number;
  mastery: number;
  accuracyPct: number | null;
  masteryPct: number | null;
  status: 'untested' | 'blocker' | 'passing' | 'strong';
}

export interface WeightedReadinessResult {
  weightedAccuracyPct: number;
  weightedMasteryPct: number;
  domainsTestedCount: number;
  domainsPassingCount: number;
  passBlockers: DomainReadinessItem[];
  domainBreakdown: DomainReadinessItem[];
  confidenceEnabled: boolean;
}

export interface CalibrationTier {
  count: number;
  correct: number;
  accuracyPct: number | null;
}

export interface CalibrationStats {
  high: CalibrationTier;
  medium: CalibrationTier;
  low: CalibrationTier;
  totalRated: number;
  calibrationScore: number | null;
  overconfidenceAlert: boolean;
}

export interface TimeTrapItem {
  label: string;
  wrongCount: number;
  avgWrongSeconds: number;
  totalWrongSeconds: number;
}

export interface PacingStats {
  timedCount: number;
  totalSeconds: number;
  avgSeconds: number | null;
  avgCorrectSeconds: number | null;
  avgIncorrectSeconds: number | null;
  targetSeconds: number;
  paceStatus: 'no_data' | 'on_pace' | 'slightly_over' | 'over_pace';
  timeTraps: TimeTrapItem[];
}

export interface WeakHeadingStat {
  key: string;
  chapter: string;
  heading: string;
  attempts: number;
  misses: number;
  dangerCount: number;
  missRatePct: number;
  questionKeys: string[];
}

export interface CrossSessionStats {
  sessionsCount: number;
  totalAnswersLogged: number;
  uniqueQuestionsAttempted: number;
  uniqueQuestionsMastered: number;
  uniqueQuestionsCorrect: number;
  coveragePct: number | null;
  rollingReadiness: WeightedReadinessResult | null;
  trendPoints: {
    id: string;
    dateLabel: string;
    accuracyPct: number;
    masteryPct: number;
    weightedReadinessPct: number | null;
    totalQuestions: number;
  }[];
  weakestHeadings: WeakHeadingStat[];
  weakQuestionKeys: string[];
  dangerQuestionKeys: string[];
  seenQuestionKeys: Set<string>;
}

/**
 * Canonical key for matching a question across sessions (prefers refId when available,
 * falling back to stripped numeric/string ID so it matches across merged sources).
 */
export const getCanonicalQuestionKey = (q: { id?: string | number; questionId?: string | number; refId?: string }): string => {
  if (q.refId && q.refId.trim()) return `ref:${q.refId.trim().toUpperCase()}`;
  const raw = String(q.questionId ?? q.id ?? '').trim();
  const tail = raw.includes('_') ? raw.split('_').pop() || raw : raw;
  return `id:${tail}`;
};

export const extractCisspDomainNumbers = (domainStr?: string): number[] => {
  if (!domainStr) return [];
  const nums = new Set<number>();
  const parts = domainStr.split('|').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const match = part.match(/\bdomain\s*([1-8])\b/i);
    if (match) {
      nums.add(Number(match[1]));
    }
  }
  return Array.from(nums);
};

interface ReadinessAnswerLike {
  domain?: string;
  isCorrect: boolean;
  confidence: ConfidenceLevel | null;
  isSkipped?: boolean;
}

export const computeWeightedReadiness = (answers: ReadinessAnswerLike[]): WeightedReadinessResult | null => {
  const buckets = new Map<number, { total: number; correct: number; mastery: number }>();
  for (let d = 1; d <= 8; d++) {
    buckets.set(d, { total: 0, correct: 0, mastery: 0 });
  }

  let matchedAny = false;
  let confidenceEnabled = false;

  for (const ans of answers) {
    if (ans.confidence !== null) confidenceEnabled = true;
    const domNums = extractCisspDomainNumbers(ans.domain);
    if (domNums.length === 0) continue;
    matchedAny = true;

    for (const d of domNums) {
      const b = buckets.get(d)!;
      b.total += 1;
      if (ans.isCorrect) {
        b.correct += 1;
        if (ans.confidence === 'high') b.mastery += 1;
      }
    }
  }

  if (!matchedAny) return null;

  let weightedAccNumerator = 0;
  let weightedMasteryNumerator = 0;
  let testedWeightSum = 0;
  let domainsTestedCount = 0;
  let domainsPassingCount = 0;
  const domainBreakdown: DomainReadinessItem[] = [];
  const passBlockers: DomainReadinessItem[] = [];

  for (let d = 1; d <= 8; d++) {
    const meta = CISSP_DOMAIN_META[d];
    const b = buckets.get(d)!;
    const accuracyPct = b.total > 0 ? Math.round((b.correct / b.total) * 100) : null;
    const masteryPct = b.total > 0 ? Math.round((b.mastery / b.total) * 100) : null;

    let status: DomainReadinessItem['status'] = 'untested';
    if (accuracyPct !== null) {
      domainsTestedCount += 1;
      testedWeightSum += meta.weight;
      weightedAccNumerator += (b.correct / b.total) * meta.weight;
      weightedMasteryNumerator += (b.mastery / b.total) * meta.weight;

      if (accuracyPct >= 80) {
        status = 'strong';
        domainsPassingCount += 1;
      } else if (accuracyPct >= CISSP_PASSING_THRESHOLD) {
        status = 'passing';
        domainsPassingCount += 1;
      } else {
        status = 'blocker';
      }
    }

    const item: DomainReadinessItem = {
      domainNum: d,
      shortTitle: meta.shortTitle,
      weightPct: Math.round(meta.weight * 100),
      total: b.total,
      correct: b.correct,
      mastery: b.mastery,
      accuracyPct,
      masteryPct,
      status,
    };

    domainBreakdown.push(item);
    if (status === 'blocker') passBlockers.push(item);
  }

  passBlockers.sort((a, b) => (a.accuracyPct ?? 0) - (b.accuracyPct ?? 0));

  const weightedAccuracyPct = testedWeightSum > 0 ? Math.round((weightedAccNumerator / testedWeightSum) * 100) : 0;
  const weightedMasteryPct = testedWeightSum > 0 ? Math.round((weightedMasteryNumerator / testedWeightSum) * 100) : 0;

  return {
    weightedAccuracyPct,
    weightedMasteryPct,
    domainsTestedCount,
    domainsPassingCount,
    passBlockers,
    domainBreakdown,
    confidenceEnabled,
  };
};

export const computeCalibrationStats = (answers: UserAnswer[]): CalibrationStats => {
  const tiers: Record<'high' | 'medium' | 'low', { count: number; correct: number }> = {
    high: { count: 0, correct: 0 },
    medium: { count: 0, correct: 0 },
    low: { count: 0, correct: 0 },
  };

  // Brier-inspired calibration score: expected probability per confidence level
  const expectedProb: Record<'high' | 'medium' | 'low', number> = {
    high: 0.95,
    medium: 0.65,
    low: 0.30,
  };

  let squaredErrorSum = 0;
  let totalRated = 0;

  for (const ans of answers) {
    if (ans.isSkipped || !ans.confidence) continue;
    tiers[ans.confidence].count += 1;
    if (ans.isCorrect) tiers[ans.confidence].correct += 1;
    const outcome = ans.isCorrect ? 1 : 0;
    const diff = expectedProb[ans.confidence] - outcome;
    squaredErrorSum += diff * diff;
    totalRated += 1;
  }

  const toTier = (t: { count: number; correct: number }): CalibrationTier => ({
    count: t.count,
    correct: t.correct,
    accuracyPct: t.count > 0 ? Math.round((t.correct / t.count) * 100) : null,
  });

  const high = toTier(tiers.high);
  const medium = toTier(tiers.medium);
  const low = toTier(tiers.low);

  // Map Brier MSE (0 = perfect, ~0.25 = random, ~0.5+ = severely miscalibrated) to 0..100
  const calibrationScore =
    totalRated > 0 ? Math.max(0, Math.min(100, Math.round((1 - squaredErrorSum / totalRated / 0.5) * 100))) : null;

  const overconfidenceAlert = high.count >= 3 && high.accuracyPct !== null && high.accuracyPct < 85;

  return {
    high,
    medium,
    low,
    totalRated,
    calibrationScore,
    overconfidenceAlert,
  };
};

export const computePacingStats = (answers: UserAnswer[]): PacingStats => {
  const timed = answers.filter(
    (a) => typeof a.timeSpentSeconds === 'number' && Number.isFinite(a.timeSpentSeconds) && a.timeSpentSeconds > 0
  );

  if (timed.length === 0) {
    return {
      timedCount: 0,
      totalSeconds: 0,
      avgSeconds: null,
      avgCorrectSeconds: null,
      avgIncorrectSeconds: null,
      targetSeconds: CISSP_EXAM_TARGET_SECONDS,
      paceStatus: 'no_data',
      timeTraps: [],
    };
  }

  const totalSeconds = timed.reduce((sum, a) => sum + (a.timeSpentSeconds || 0), 0);
  const avgSeconds = Math.round(totalSeconds / timed.length);

  const correctTimed = timed.filter((a) => a.isCorrect);
  const incorrectTimed = timed.filter((a) => !a.isCorrect && !a.isSkipped);

  const avgCorrectSeconds =
    correctTimed.length > 0
      ? Math.round(correctTimed.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0) / correctTimed.length)
      : null;
  const avgIncorrectSeconds =
    incorrectTimed.length > 0
      ? Math.round(incorrectTimed.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0) / incorrectTimed.length)
      : null;

  let paceStatus: PacingStats['paceStatus'] = 'on_pace';
  if (avgSeconds > CISSP_EXAM_TARGET_SECONDS + 15) paceStatus = 'over_pace';
  else if (avgSeconds > CISSP_EXAM_TARGET_SECONDS) paceStatus = 'slightly_over';

  // Time traps: chapters/domains where the learner spends the most time on wrong answers
  const trapMap = new Map<string, { wrongCount: number; totalWrongSeconds: number }>();
  for (const ans of incorrectTimed) {
    const ch = (ans.question.chapter || '').split('|')[0]?.trim();
    const dom = (ans.question.domain || '').split('|')[0]?.trim();
    const label = ch && !ch.toLowerCase().includes('not directly covered') ? ch : dom || 'General';
    const cur = trapMap.get(label) || { wrongCount: 0, totalWrongSeconds: 0 };
    cur.wrongCount += 1;
    cur.totalWrongSeconds += ans.timeSpentSeconds || 0;
    trapMap.set(label, cur);
  }

  const timeTraps: TimeTrapItem[] = Array.from(trapMap.entries())
    .map(([label, v]) => ({
      label,
      wrongCount: v.wrongCount,
      totalWrongSeconds: v.totalWrongSeconds,
      avgWrongSeconds: Math.round(v.totalWrongSeconds / v.wrongCount),
    }))
    .sort((a, b) => b.totalWrongSeconds - a.totalWrongSeconds)
    .slice(0, 3);

  return {
    timedCount: timed.length,
    totalSeconds,
    avgSeconds,
    avgCorrectSeconds,
    avgIncorrectSeconds,
    targetSeconds: CISSP_EXAM_TARGET_SECONDS,
    paceStatus,
    timeTraps,
  };
};

export const buildCompletedSessionRecord = (
  answers: UserAnswer[],
  label: string,
  sessionType: 'STANDARD' | 'MARATHON'
): CompletedSessionRecord => {
  const confidenceEnabled = answers.some((a) => a.confidence !== null);
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const masteryCount = answers.filter((a) => a.isCorrect && a.confidence === 'high').length;
  const accuracyPct = answers.length > 0 ? Math.round((correctCount / answers.length) * 100) : 0;
  const masteryPct = answers.length > 0 ? Math.round((masteryCount / answers.length) * 100) : 0;

  const readiness = computeWeightedReadiness(
    answers.map((a) => ({
      domain: a.question.domain,
      isCorrect: a.isCorrect,
      confidence: a.confidence,
      isSkipped: a.isSkipped,
    }))
  );
  const pacing = computePacingStats(answers);

  const attempts: SessionAttemptSummary[] = answers.map((a) => ({
    questionId: String(a.questionId),
    refId: a.question.refId,
    domain: a.question.domain || '',
    subDomain: a.question.subDomain || '',
    chapter: a.question.chapter || '',
    heading: a.question.heading || '',
    isCorrect: a.isCorrect,
    confidence: a.confidence,
    isSkipped: a.isSkipped,
    timeSpentSeconds: a.timeSpentSeconds,
  }));

  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    timestamp: Date.now(),
    label,
    sessionType,
    totalQuestions: answers.length,
    correctCount,
    accuracyPct,
    masteryPct,
    weightedReadinessPct: readiness ? readiness.weightedAccuracyPct : null,
    avgTimeSeconds: pacing.avgSeconds,
    confidenceEnabled,
    attempts,
  };
};

export const aggregateCrossSessionStats = (
  history: CompletedSessionRecord[],
  totalBankQuestions: number
): CrossSessionStats => {
  const chronological = [...history].sort((a, b) => a.timestamp - b.timestamp);

  // Track the LATEST attempt per canonical question key so improvement updates your standing
  const latestByKey = new Map<string, SessionAttemptSummary>();
  const headingBuckets = new Map<
    string,
    { chapter: string; heading: string; attempts: number; misses: number; dangerCount: number; questionKeys: Set<string> }
  >();

  let totalAnswersLogged = 0;

  for (const session of chronological) {
    for (const att of session.attempts) {
      totalAnswersLogged += 1;
      const qKey = getCanonicalQuestionKey(att);
      latestByKey.set(qKey, att);

      const pairs = parseChapterHeadingPairs({
        id: att.questionId,
        question_text: '',
        choices: {},
        correct_answer: '',
        explanation: '',
        domain: att.domain,
        subDomain: att.subDomain,
        topic: '',
        chapter: att.chapter,
        heading: att.heading,
      });

      const effectivePairs =
        pairs.length > 0
          ? pairs
          : [{ chapter: att.domain || 'General', heading: att.subDomain || 'General' }];

      const isMiss = !att.isCorrect || Boolean(att.isSkipped);
      const isDanger = !att.isCorrect && !att.isSkipped && att.confidence === 'high';

      for (const p of effectivePairs) {
        if (p.chapter.toLowerCase().includes('not directly covered')) continue;
        const hKey = `${p.chapter}|||${p.heading}`;
        if (!headingBuckets.has(hKey)) {
          headingBuckets.set(hKey, {
            chapter: p.chapter,
            heading: p.heading,
            attempts: 0,
            misses: 0,
            dangerCount: 0,
            questionKeys: new Set(),
          });
        }
        const b = headingBuckets.get(hKey)!;
        b.attempts += 1;
        if (isMiss) b.misses += 1;
        if (isDanger) b.dangerCount += 1;
        b.questionKeys.add(qKey);
      }
    }
  }

  const latestAttempts = Array.from(latestByKey.entries());
  const seenQuestionKeys = new Set<string>(latestByKey.keys());

  let uniqueQuestionsCorrect = 0;
  let uniqueQuestionsMastered = 0;
  const dangerQuestionKeys: string[] = [];
  const otherWeakKeys: string[] = [];

  for (const [qKey, att] of latestAttempts) {
    if (att.isCorrect && !att.isSkipped) {
      uniqueQuestionsCorrect += 1;
      if (att.confidence === 'high') {
        uniqueQuestionsMastered += 1;
      } else if (att.confidence !== null) {
        // Lucky guess still worth drilling in weak items
        otherWeakKeys.push(qKey);
      }
    } else {
      if (!att.isSkipped && att.confidence === 'high') {
        dangerQuestionKeys.push(qKey);
      } else {
        otherWeakKeys.push(qKey);
      }
    }
  }

  const weakQuestionKeys = [...dangerQuestionKeys, ...otherWeakKeys];

  const rollingReadiness = computeWeightedReadiness(
    latestAttempts.map(([, att]) => ({
      domain: att.domain,
      isCorrect: att.isCorrect,
      confidence: att.confidence,
      isSkipped: att.isSkipped,
    }))
  );

  const weakestHeadings: WeakHeadingStat[] = Array.from(headingBuckets.entries())
    .map(([key, b]) => ({
      key,
      chapter: b.chapter,
      heading: b.heading,
      attempts: b.attempts,
      misses: b.misses,
      dangerCount: b.dangerCount,
      missRatePct: b.attempts > 0 ? Math.round((b.misses / b.attempts) * 100) : 0,
      questionKeys: Array.from(b.questionKeys),
    }))
    .filter((h) => h.misses > 0)
    .sort((a, b) => {
      if (b.dangerCount !== a.dangerCount) return b.dangerCount - a.dangerCount;
      if (b.misses !== a.misses) return b.misses - a.misses;
      return b.missRatePct - a.missRatePct;
    })
    .slice(0, 12);

  const trendPoints = chronological.slice(-20).map((s) => ({
    id: s.id,
    dateLabel: new Date(s.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    accuracyPct: s.accuracyPct,
    masteryPct: s.masteryPct,
    weightedReadinessPct: s.weightedReadinessPct,
    totalQuestions: s.totalQuestions,
  }));

  const uniqueQuestionsAttempted = seenQuestionKeys.size;
  const coveragePct =
    totalBankQuestions > 0 ? Math.min(100, Math.round((uniqueQuestionsAttempted / totalBankQuestions) * 100)) : null;

  return {
    sessionsCount: history.length,
    totalAnswersLogged,
    uniqueQuestionsAttempted,
    uniqueQuestionsMastered,
    uniqueQuestionsCorrect,
    coveragePct,
    rollingReadiness,
    trendPoints,
    weakestHeadings,
    weakQuestionKeys,
    dangerQuestionKeys,
    seenQuestionKeys,
  };
};
