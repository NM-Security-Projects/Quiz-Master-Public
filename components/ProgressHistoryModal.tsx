import React, { useMemo } from 'react';
import {
  X,
  TrendingUp,
  Award,
  ShieldAlert,
  CheckCircle2,
  Target,
  Play,
  Trash2,
  Download,
  BookOpen,
  Layers,
  Sparkles,
  Clock,
} from 'lucide-react';
import { CompletedSessionRecord } from '../types';
import { aggregateCrossSessionStats } from '../utils/analyticsMetrics';

export type TargetedDrillMode = 'weakest' | 'danger' | 'unseen' | 'heading';

interface ProgressHistoryModalProps {
  history: CompletedSessionRecord[];
  totalBankQuestions: number;
  onClose: () => void;
  onStartDrill: (mode: TargetedDrillMode, keys?: string[], label?: string) => void;
  onDeleteSession: (id: string) => void;
  onClearHistory: () => void;
}

export const ProgressHistoryModal: React.FC<ProgressHistoryModalProps> = ({
  history,
  totalBankQuestions,
  onClose,
  onStartDrill,
  onDeleteSession,
  onClearHistory,
}) => {
  const stats = useMemo(
    () => aggregateCrossSessionStats(history, totalBankQuestions),
    [history, totalBankQuestions]
  );

  const unseenCount = Math.max(0, totalBankQuestions - stats.uniqueQuestionsAttempted);
  const canDrill = totalBankQuestions > 0;

  const handleExportHistory = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-master-history-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Build SVG polyline coordinates for Trend Chart
  const chartWidth = 520;
  const chartHeight = 130;
  const padX = 24;
  const padY = 16;

  const toCoords = (vals: number[]) => {
    if (vals.length === 0) return '';
    if (vals.length === 1) {
      const y = padY + ((100 - vals[0]) / 100) * (chartHeight - padY * 2);
      return `${chartWidth / 2},${y}`;
    }
    return vals
      .map((v, i) => {
        const x = padX + (i / (vals.length - 1)) * (chartWidth - padX * 2);
        const y = padY + ((100 - v) / 100) * (chartHeight - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const accPoints = toCoords(stats.trendPoints.map((p) => p.accuracyPct));
  const masteryPoints = toCoords(stats.trendPoints.map((p) => p.masteryPct));
  const y70 = padY + ((100 - 70) / 100) * (chartHeight - padY * 2);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="px-6 md:px-8 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/20">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-brand-600 rounded-2xl text-white shadow-lg shadow-brand-500/20">
              <TrendingUp size={22} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">
                Progress &amp; Insights
              </h2>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Cross-Session History &bull; Stored Locally in Browser
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportHistory}
                  title="Export History JSON"
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                >
                  <Download size={12} /> Export
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Clear all saved cross-session study history from this browser?')) {
                      onClearHistory();
                    }
                  }}
                  title="Clear History"
                  className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              aria-label="Close Progress Modal"
              className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 transition-colors"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-grow overflow-y-auto p-6 md:p-8 space-y-6 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-700">
          {history.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <TrendingUp size={26} />
              </div>
              <h3 className="text-base font-black uppercase text-slate-700 dark:text-slate-200">
                No Completed Sessions Yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Finish any practice or Book Companion session to start tracking your rolling CISSP readiness, question bank coverage, score trend, and weakest chapter headings over time.
              </p>
            </div>
          ) : (
            <>
              {/* Top KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                    Sessions Logged
                  </div>
                  <div className="text-2xl font-black text-slate-800 dark:text-white">{stats.sessionsCount}</div>
                  <div className="text-[10px] font-semibold text-slate-400">{stats.totalAnswersLogged} answers</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                    Bank Coverage
                  </div>
                  <div className="text-2xl font-black text-brand-600 dark:text-brand-400">
                    {stats.coveragePct !== null ? `${stats.coveragePct}%` : stats.uniqueQuestionsAttempted}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {stats.uniqueQuestionsAttempted}
                    {totalBankQuestions > 0 ? ` / ${totalBankQuestions}` : ''} seen
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                    Unique Mastered
                  </div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                    {stats.uniqueQuestionsMastered}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {stats.uniqueQuestionsCorrect} correct latest
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1 flex items-center gap-1">
                    <Award size={10} className="text-cyan-500" /> Rolling Readiness
                  </div>
                  <div
                    className={`text-2xl font-black ${
                      !stats.rollingReadiness
                        ? 'text-slate-500'
                        : stats.rollingReadiness.weightedAccuracyPct >= 75
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : stats.rollingReadiness.weightedAccuracyPct >= 70
                        ? 'text-amber-500'
                        : 'text-red-500'
                    }`}
                  >
                    {stats.rollingReadiness ? `${stats.rollingReadiness.weightedAccuracyPct}%` : 'N/A'}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {stats.rollingReadiness
                      ? `${stats.rollingReadiness.domainsPassingCount}/${stats.rollingReadiness.domainsTestedCount} domains ≥70%`
                      : 'Non-CISSP bank'}
                  </div>
                </div>
              </div>

              {/* Rolling Domain Gate Blockers */}
              {stats.rollingReadiness && (
                <div className="p-4 rounded-2xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/40">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                      <Layers size={12} /> Rolling CISSP Domain Gate ({stats.rollingReadiness.domainsTestedCount}/8 Tested)
                    </span>
                    {stats.rollingReadiness.passBlockers.length === 0 ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 size={12} /> All tested domains at &ge;70%
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-red-500 flex items-center gap-1">
                        <ShieldAlert size={12} /> {stats.rollingReadiness.passBlockers.length} Pass Blocker(s)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {stats.rollingReadiness.domainBreakdown.map((d) => (
                      <div
                        key={d.domainNum}
                        className={`p-2 rounded-xl border text-[10px] ${
                          d.status === 'blocker'
                            ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/50'
                            : d.status === 'strong'
                            ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-900/50'
                            : d.status === 'passing'
                            ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-900/50'
                            : 'bg-white/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span className="text-slate-700 dark:text-slate-200">D{d.domainNum} ({d.weightPct}%)</span>
                          <span
                            className={
                              d.status === 'blocker'
                                ? 'text-red-600 dark:text-red-400'
                                : d.status === 'strong'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : d.status === 'passing'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-400'
                            }
                          >
                            {d.accuracyPct !== null ? `${d.accuracyPct}%` : '—'}
                          </span>
                        </div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {d.shortTitle}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* One-Click Targeted Drills */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <Sparkles size={12} /> One-Click Targeted Drills
                  </span>
                  {!canDrill && (
                    <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400">
                      Load a database first to launch drills
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={!canDrill || stats.weakQuestionKeys.length === 0}
                    onClick={() => onStartDrill('weakest', stats.weakQuestionKeys, 'Weakest & Missed Drill')}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 hover:border-brand-500 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Target size={13} className="text-brand-500" /> Drill Weakest
                      </span>
                      <Play size={12} className="text-brand-500 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      {stats.weakQuestionKeys.length} missed / low-conf items
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!canDrill || stats.dangerQuestionKeys.length === 0}
                    onClick={() => onStartDrill('danger', stats.dangerQuestionKeys, 'Danger Zone Drill')}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 hover:border-red-500 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                        <ShieldAlert size={13} className="text-red-500" /> Danger Zone
                      </span>
                      <Play size={12} className="text-red-500 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      {stats.dangerQuestionKeys.length} overconfident misses
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!canDrill || unseenCount === 0}
                    onClick={() => onStartDrill('unseen', Array.from(stats.seenQuestionKeys), 'Unseen Questions Drill')}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-900/50 hover:border-cyan-500 text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-black uppercase text-slate-800 dark:text-white flex items-center gap-1.5">
                        <BookOpen size={13} className="text-cyan-500" /> Drill Unseen
                      </span>
                      <Play size={12} className="text-cyan-500 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      Up to 50 of {unseenCount} unseen
                    </p>
                  </button>
                </div>
              </div>

              {/* Trend Chart */}
              {stats.trendPoints.length >= 2 && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-300">
                      Accuracy &amp; True Mastery Trend (Last {stats.trendPoints.length} Sessions)
                    </span>
                    <div className="flex items-center gap-3 text-[9px] font-black uppercase">
                      <span className="flex items-center gap-1 text-brand-500">
                        <span className="w-2.5 h-0.5 bg-brand-500 inline-block" /> Accuracy
                      </span>
                      <span className="flex items-center gap-1 text-emerald-500">
                        <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" /> Mastery
                      </span>
                    </div>
                  </div>
                  <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-32 overflow-visible">
                    {/* 70% passing guide line */}
                    <line
                      x1={padX}
                      x2={chartWidth - padX}
                      y1={y70}
                      y2={y70}
                      stroke="currentColor"
                      className="text-amber-500/40"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text x={chartWidth - padX + 4} y={y70 + 3} className="fill-amber-500 text-[8px] font-bold">
                      70%
                    </text>

                    <polyline
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={accPoints}
                    />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="3 2"
                      points={masteryPoints}
                    />
                    {stats.trendPoints.map((pt, i) => {
                      const x =
                        stats.trendPoints.length === 1
                          ? chartWidth / 2
                          : padX + (i / (stats.trendPoints.length - 1)) * (chartWidth - padX * 2);
                      const y = padY + ((100 - pt.accuracyPct) / 100) * (chartHeight - padY * 2);
                      return (
                        <g key={pt.id}>
                          <circle cx={x} cy={y} r="3.5" fill="#0284c7">
                            <title>{`${pt.dateLabel}: ${pt.accuracyPct}% Acc / ${pt.masteryPct}% Mastery (${pt.totalQuestions} Qs)`}</title>
                          </circle>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              {/* Persistent Weakest Headings */}
              {stats.weakestHeadings.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300 px-1">
                    Persistent Weakest Headings (Across All Sessions)
                  </h3>
                  <div className="space-y-1.5">
                    {stats.weakestHeadings.map((h) => (
                      <div
                        key={h.key}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            <span className="text-cyan-600 dark:text-cyan-400 font-black">{h.chapter}</span> &rarr; {h.heading}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Missed {h.misses} of {h.attempts} ({h.missRatePct}%)
                            {h.dangerCount > 0 && (
                              <span className="ml-2 text-red-500 font-black">&bull; {h.dangerCount} Danger Zone</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canDrill}
                          onClick={() => onStartDrill('heading', h.questionKeys, `${h.chapter}: ${h.heading}`)}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-[9px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1 transition-colors"
                        >
                          <Play size={10} fill="currentColor" /> Drill
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Sessions Log */}
              <div className="space-y-2">
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300 px-1">
                  Recent Sessions
                </h3>
                <div className="space-y-1.5">
                  {history.slice(0, 15).map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {s.label}
                        </div>
                        <div className="text-[10px] text-slate-400 font-semibold flex flex-wrap items-center gap-2">
                          <span>{new Date(s.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          <span>&bull; {s.correctCount}/{s.totalQuestions} ({s.accuracyPct}%)</span>
                          {s.confidenceEnabled && <span>&bull; Mastery {s.masteryPct}%</span>}
                          {s.avgTimeSeconds !== null && (
                            <span className="inline-flex items-center gap-0.5">
                              &bull; <Clock size={9} /> {s.avgTimeSeconds}s/Q
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        title="Delete session from history"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
