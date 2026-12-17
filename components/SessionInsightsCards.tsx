import React, { useMemo, useState } from 'react';
import {
  Award,
  ShieldAlert,
  CheckCircle2,
  Gauge,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { UserAnswer } from '../types';
import {
  computeWeightedReadiness,
  computeCalibrationStats,
  computePacingStats,
} from '../utils/analyticsMetrics';

interface SessionInsightsCardsProps {
  answers: UserAnswer[];
  confidenceEnabled: boolean;
}

const formatDuration = (totalSec: number): string => {
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return `${h}h ${rm}m`;
};

export const SessionInsightsCards: React.FC<SessionInsightsCardsProps> = ({
  answers,
  confidenceEnabled,
}) => {
  const [showAllDomains, setShowAllDomains] = useState(false);

  const readiness = useMemo(
    () =>
      computeWeightedReadiness(
        answers.map((a) => ({
          domain: a.question.domain,
          isCorrect: a.isCorrect,
          confidence: a.confidence,
          isSkipped: a.isSkipped,
        }))
      ),
    [answers]
  );

  const calibration = useMemo(() => computeCalibrationStats(answers), [answers]);
  const pacing = useMemo(() => computePacingStats(answers), [answers]);

  if (answers.length === 0) return null;

  const visibleCardCount = (readiness ? 1 : 0) + (confidenceEnabled ? 1 : 0) + 1;
  const gridCols =
    visibleCardCount === 3
      ? 'grid-cols-1 lg:grid-cols-3'
      : visibleCardCount === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1';

  return (
    <div className={`grid ${gridCols} gap-5 mb-6`}>
      {/* 1. CISSP Weighted Readiness + Domain Gate */}
      {readiness && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400">
                  <Award size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-white">
                    CISSP Weighted Readiness
                  </h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                    ISC2 Blueprint &bull; {readiness.domainsTestedCount}/8 Domains
                  </p>
                </div>
              </div>
              <div className="relative group">
                <Info size={13} className="text-slate-400 cursor-help" />
                <div className="hidden group-hover:block absolute right-0 top-full mt-1.5 w-64 p-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 shadow-2xl z-50 text-[10px] leading-relaxed font-medium">
                  Weights each tested domain by its official ISC2 CISSP exam weight (D1 16%, D2/D8 10%, D3/D4/D5/D7 13%, D6 12%) and flags domains under the 70% passing gate.
                </div>
              </div>
            </div>

            <div className="flex items-baseline gap-4 mb-3">
              <div>
                <div
                  className={`text-3xl font-black ${
                    readiness.weightedAccuracyPct >= 75
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : readiness.weightedAccuracyPct >= 70
                      ? 'text-amber-500'
                      : 'text-red-500'
                  }`}
                >
                  {readiness.weightedAccuracyPct}%
                </div>
                <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                  Weighted Accuracy
                </div>
              </div>
              {confidenceEnabled && (
                <div className="pl-4 border-l border-slate-200 dark:border-slate-800">
                  <div className="text-xl font-black text-brand-600 dark:text-brand-400">
                    {readiness.weightedMasteryPct}%
                  </div>
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                    Weighted Mastery
                  </div>
                </div>
              )}
            </div>

            {/* Domain Gate Status */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                <span className="text-slate-500 dark:text-slate-400">Domain Gate (&ge;70%)</span>
                <span
                  className={
                    readiness.passBlockers.length === 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-500'
                  }
                >
                  {readiness.domainsPassingCount} / {readiness.domainsTestedCount} Passing
                </span>
              </div>

              {readiness.passBlockers.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {readiness.passBlockers.map((b) => (
                    <span
                      key={b.domainNum}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-[9px] font-black uppercase"
                      title={`${b.shortTitle} (${b.weightPct}% exam weight): ${b.correct}/${b.total}`}
                    >
                      <ShieldAlert size={9} /> D{b.domainNum}: {b.accuracyPct}%
                    </span>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={12} /> No pass blockers in tested domains
                </div>
              )}
            </div>

            {showAllDomains && (
              <div className="mt-3 space-y-1.5 animate-in fade-in duration-150">
                {readiness.domainBreakdown.map((d) => (
                  <div key={d.domainNum} className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-slate-600 dark:text-slate-300 truncate">
                      D{d.domainNum} ({d.weightPct}%) &bull; {d.shortTitle}
                    </span>
                    <span
                      className={`font-black shrink-0 ${
                        d.status === 'untested'
                          ? 'text-slate-400'
                          : d.status === 'blocker'
                          ? 'text-red-500'
                          : d.status === 'strong'
                          ? 'text-emerald-500'
                          : 'text-amber-500'
                      }`}
                    >
                      {d.accuracyPct !== null ? `${d.accuracyPct}% (${d.correct}/${d.total})` : 'Untested'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAllDomains((prev) => !prev)}
            className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 w-full flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
          >
            {showAllDomains ? (
              <>
                Hide Domain Breakdown <ChevronUp size={11} />
              </>
            ) : (
              <>
                View All 8 Domain Weights <ChevronDown size={11} />
              </>
            )}
          </button>
        </div>
      )}

      {/* 2. Confidence Calibration */}
      {confidenceEnabled && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                  <Gauge size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-white">
                    Confidence Calibration
                  </h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                    Accuracy by Certainty Tier
                  </p>
                </div>
              </div>
              {calibration.calibrationScore !== null && (
                <span className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase">
                  {calibration.calibrationScore}/100
                </span>
              )}
            </div>

            <div className="space-y-2.5 mt-2">
              {[
                { label: 'High Confidence', tier: calibration.high, bar: 'bg-emerald-500', target: 'Target 85%+' },
                { label: 'Medium Confidence', tier: calibration.medium, bar: 'bg-amber-400', target: '' },
                { label: 'Low Confidence', tier: calibration.low, bar: 'bg-red-400', target: '' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-600 dark:text-slate-300">{row.label}</span>
                    <span className="font-black text-slate-700 dark:text-slate-200">
                      {row.tier.accuracyPct !== null
                        ? `${row.tier.accuracyPct}% (${row.tier.correct}/${row.tier.count})`
                        : '—'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.bar}`}
                      style={{ width: `${row.tier.accuracyPct ?? 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {calibration.overconfidenceAlert ? (
            <div className="mt-4 p-2.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 flex items-start gap-2 text-[10px] text-red-700 dark:text-red-300 font-semibold">
              <AlertTriangle size={13} className="shrink-0 mt-0.5" />
              <span>
                Overconfidence Alert: High-confidence answers are at{' '}
                <strong>{calibration.high.accuracyPct}%</strong> (target &ge;85%). Slow down and re-check Danger Zone items.
              </span>
            </div>
          ) : (
            <div className="mt-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-semibold text-slate-400">
              {calibration.high.count >= 3
                ? `Well-calibrated: High-confidence accuracy is ${calibration.high.accuracyPct}%.`
                : 'Rate confidence across more items to calibrate your certainty score.'}
            </div>
          )}
        </div>
      )}

      {/* 3. Exam Pacing & Time Traps */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                <Clock size={18} />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-white">
                  Exam Pacing &amp; Time Traps
                </h3>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  Target: {pacing.targetSeconds}s / Question
                </p>
              </div>
            </div>
            {pacing.paceStatus !== 'no_data' && (
              <span
                className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase ${
                  pacing.paceStatus === 'on_pace'
                    ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : pacing.paceStatus === 'slightly_over'
                    ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                    : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                }`}
              >
                {pacing.paceStatus === 'on_pace'
                  ? 'On Pace'
                  : pacing.paceStatus === 'slightly_over'
                  ? 'Slightly Over'
                  : 'Over Pace'}
              </span>
            )}
          </div>

          {pacing.avgSeconds !== null ? (
            <>
              <div className="flex items-baseline gap-4 mb-3">
                <div>
                  <div className="text-3xl font-black text-slate-800 dark:text-white">
                    {pacing.avgSeconds}s
                  </div>
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                    Avg / Question
                  </div>
                </div>
                <div className="pl-4 border-l border-slate-200 dark:border-slate-800 text-[10px] space-y-0.5">
                  <div className="text-slate-500 dark:text-slate-400">
                    Total: <strong className="text-slate-700 dark:text-slate-200">{formatDuration(pacing.totalSeconds)}</strong>
                  </div>
                  {pacing.avgCorrectSeconds !== null && (
                    <div className="text-emerald-600 dark:text-emerald-400">
                      Right avg: <strong>{pacing.avgCorrectSeconds}s</strong>
                    </div>
                  )}
                  {pacing.avgIncorrectSeconds !== null && (
                    <div className="text-red-500 dark:text-red-400">
                      Wrong avg: <strong>{pacing.avgIncorrectSeconds}s</strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                  Top Time Traps (Slow + Wrong)
                </div>
                {pacing.timeTraps.length > 0 ? (
                  pacing.timeTraps.map((trap) => (
                    <div key={trap.label} className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                        {trap.label}
                      </span>
                      <span className="font-mono font-bold text-red-500 shrink-0">
                        {trap.avgWrongSeconds}s avg &bull; {trap.wrongCount} missed
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    No wrong-answer time traps detected!
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 text-center">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                No per-question timing recorded for this session.
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                Live sessions automatically track time per question against the 72s exam pace.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
