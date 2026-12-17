import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  SkipForward,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Sparkles,
  Globe,
  Info,
  RotateCcw,
  Copy,
  Check,
  Loader2,
  ExternalLink,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { UserAnswer } from '../types';
import { isMatch, parseMatchConfiguration, cleanMatchText } from '../utils/questionParser';
import { getAIExplanation } from '../services/aiService';
import { StudyContextCard } from './StudyContextCard';

interface InlineAnswerListProps {
  answers: UserAnswer[];
  indentClass?: string;
}

const getAnswerRank = (a: UserAnswer): number => {
  if (a.isSkipped) return 3;
  if (!a.isCorrect && a.confidence === 'high') return 0; // Danger Zone first
  if (!a.isCorrect) return 1; // Known Gap
  if (a.confidence !== null && a.confidence !== 'high') return 2; // Lucky Guess
  return 4; // True Mastery / Correct
};

const getStatusBadge = (a: UserAnswer) => {
  if (a.isSkipped) {
    return { label: 'Skipped', cls: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400' };
  }
  if (!a.isCorrect && a.confidence === 'high') {
    return { label: 'Danger', cls: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' };
  }
  if (!a.isCorrect) {
    return { label: a.confidence !== null ? 'Gap' : 'Wrong', cls: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300' };
  }
  if (a.confidence !== null && a.confidence !== 'high') {
    return { label: 'Lucky', cls: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' };
  }
  return { label: a.confidence === 'high' ? 'Mastery' : 'Correct', cls: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' };
};

export const InlineAnswerList: React.FC<InlineAnswerListProps> = ({ answers, indentClass = 'pl-14 pr-6' }) => {
  const [expandedQId, setExpandedQId] = useState<string | number | null>(null);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [loadingMap, setLoadingMap] = useState<Record<string | number, boolean>>({});
  const [copiedMap, setCopiedMap] = useState<Record<string | number, boolean>>({});
  const [, setRenderTick] = useState(0);

  const sortedAnswers = useMemo(() => {
    return [...answers].sort((a, b) => {
      const rankDiff = getAnswerRank(a) - getAnswerRank(b);
      if (rankDiff !== 0) return rankDiff;
      return String(a.question.refId || a.question.id).localeCompare(
        String(b.question.refId || b.question.id),
        undefined,
        { numeric: true }
      );
    });
  }, [answers]);

  const handleAskAi = async (ans: UserAnswer) => {
    setLoadingMap((prev) => ({ ...prev, [ans.question.id]: true }));
    try {
      const result = await getAIExplanation(ans.question, ans.selectedOption, useWebSearch);
      ans.aiExplanation = result.text;
      ans.aiGroundingLinks = result.links;
      setRenderTick((t) => t + 1);
    } finally {
      setLoadingMap((prev) => ({ ...prev, [ans.question.id]: false }));
    }
  };

  const handleCopyAi = (ans: UserAnswer) => {
    if (!ans.aiExplanation) return;
    navigator.clipboard.writeText(ans.aiExplanation);
    setCopiedMap((prev) => ({ ...prev, [ans.question.id]: true }));
    setTimeout(() => setCopiedMap((prev) => ({ ...prev, [ans.question.id]: false })), 2000);
  };

  const renderAnswerComparison = (ans: UserAnswer) => {
    if (ans.isSkipped) {
      return (
        <div className="p-2 rounded-xl border bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-900/40 text-yellow-800 dark:text-yellow-300 flex items-center gap-2 mb-2 text-[10px] font-black uppercase">
          <SkipForward size={12} /> Question Skipped
        </div>
      );
    }

    if (isMatch(ans.question.question_text)) {
      const config = parseMatchConfiguration(ans.question);
      const userConnections = (Array.isArray(ans.selectedOption) ? ans.selectedOption : []) as string[];
      const sortedConnections = [...userConnections].sort((a, b) => {
        const idxA = config.leftItems.indexOf(a.split('||')[0]);
        const idxB = config.leftItems.indexOf(b.split('||')[0]);
        return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
      });

      return (
        <div className="space-y-1.5 mb-2">
          {sortedConnections.map((link, idx) => {
            const [leftItem, rightKey] = link.split('||');
            const rightText = cleanMatchText(ans.question.choices[rightKey] || rightKey);
            const isLinkCorrect = config.correctLinks.has(link);
            return (
              <div
                key={idx}
                className={`p-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                  isLinkCorrect
                    ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-900/40 text-green-900 dark:text-green-200'
                    : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/40 text-red-900 dark:text-red-200'
                }`}
              >
                <span className="font-semibold">{leftItem}</span>
                <ArrowRight size={11} className="shrink-0 opacity-60" />
                <span className="font-semibold text-right">{rightText}</span>
              </div>
            );
          })}
          {!ans.isCorrect && (
            <div className="p-2 rounded-lg border bg-green-50/70 dark:bg-green-900/15 border-green-200 dark:border-green-900/40 text-[10px]">
              <span className="font-black uppercase tracking-wider text-green-700 dark:text-green-400 block mb-1">
                Correct Pairs
              </span>
              {Array.from(config.correctLinks).map((link, idx) => {
                const [leftItem, rightKey] = link.split('||');
                const rightText = cleanMatchText(ans.question.choices[rightKey] || rightKey);
                return (
                  <div key={idx} className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">{leftItem}</span> &rarr; {rightText}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    const userSel = Array.isArray(ans.selectedOption)
      ? ans.selectedOption
      : ans.selectedOption
      ? [ans.selectedOption]
      : [];

    const correctRaw = (ans.question.correct_answer || '').trim().toUpperCase();
    const correctKeys = correctRaw.includes(',')
      ? correctRaw.split(',').map((s) => s.trim())
      : correctRaw.length > 1 && correctRaw.split('').every((c) => Boolean(ans.question.choices[c]))
      ? correctRaw.split('')
      : [correctRaw];

    const formatKeys = (keys: string[]) =>
      keys.map((k) => {
        const text = ans.question.choices[k];
        return text ? `${k}. ${text}` : k;
      });

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2 text-[11px]">
        <div
          className={`p-2 rounded-xl border ${
            ans.isCorrect
              ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-900/40'
              : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/40'
          }`}
        >
          <span
            className={`text-[9px] font-black uppercase tracking-wider block mb-0.5 ${
              ans.isCorrect ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
            }`}
          >
            Your Answer
          </span>
          <div className="text-slate-700 dark:text-slate-200 font-medium space-y-0.5">
            {userSel.length > 0 ? formatKeys(userSel).map((t, i) => <div key={i}>{t}</div>) : <span className="italic opacity-60">None</span>}
          </div>
        </div>
        <div className="p-2 rounded-xl border bg-green-50/70 dark:bg-green-900/15 border-green-200 dark:border-green-900/40">
          <span className="text-[9px] font-black uppercase tracking-wider text-green-700 dark:text-green-400 block mb-0.5">
            Correct Answer
          </span>
          <div className="text-slate-700 dark:text-slate-200 font-medium space-y-0.5">
            {formatKeys(correctKeys).map((t, i) => (
              <div key={i}>{t}</div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <tr className="bg-slate-50/80 dark:bg-slate-950/60 border-b dark:border-slate-800">
      <td colSpan={4} className={`py-2.5 ${indentClass}`}>
        <div className="space-y-1.5 animate-in fade-in duration-200">
          {sortedAnswers.map((ans) => {
            const isOpen = expandedQId === ans.question.id;
            const badge = getStatusBadge(ans);
            const cleanQ = ans.question.question_text.replace(/\[MATCH\]|\[MULTI\]|\[EXP\]|\[PIC\]/gi, '').trim();

            return (
              <div
                key={ans.question.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedQId(isOpen ? null : ans.question.id);
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {ans.isSkipped ? (
                      <SkipForward size={14} className="text-amber-500 shrink-0" />
                    ) : ans.isCorrect ? (
                      <CheckCircle2 size={14} className="text-green-500 shrink-0" />
                    ) : (
                      <XCircle size={14} className="text-red-500 shrink-0" />
                    )}
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider shrink-0 ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {ans.question.refId && (
                      <span className="text-[9px] font-mono font-bold text-cyan-600 dark:text-cyan-400 shrink-0">
                        {ans.question.refId}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {cleanQ}
                    </span>
                  </div>
                  <div className="text-slate-400 shrink-0">
                    {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-2 animate-in fade-in duration-150">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                      {cleanQ}
                    </p>

                    {renderAnswerComparison(ans)}

                    <StudyContextCard question={ans.question} compact />

                    {ans.isErrorFlagged && (
                      <div className="p-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-[11px]">
                        <div className="flex items-center gap-1 font-black uppercase tracking-widest text-[9px] text-red-700 dark:text-red-400 mb-0.5">
                          <ShieldAlert size={10} /> Flagged Issue
                        </div>
                        <p className="italic text-red-700 dark:text-red-300">&ldquo;{ans.flagReason}&rdquo;</p>
                      </div>
                    )}

                    <div className="bg-blue-50 dark:bg-blue-900/20 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900/30 text-[11px]">
                      <div className="flex items-center gap-1.5 font-black uppercase tracking-widest text-[9px] mb-1 text-blue-800 dark:text-blue-400">
                        <AlertCircle size={10} /> Database Explanation
                      </div>
                      <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                        {ans.question.explanation || 'No explanation provided.'}
                      </p>
                    </div>

                    <div className="bg-brand-50 dark:bg-brand-900/10 p-2.5 rounded-xl border border-brand-100 dark:border-brand-900/30 text-[11px]">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5 font-black uppercase tracking-widest text-[9px] text-brand-700 dark:text-brand-300">
                          <Sparkles size={10} /> AI Deep Analysis
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="relative group flex items-center">
                            <label className="flex items-center gap-1 cursor-pointer text-[8px] font-black uppercase text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 select-none">
                              <input
                                type="checkbox"
                                checked={useWebSearch}
                                onChange={(e) => setUseWebSearch(e.target.checked)}
                                className="w-3 h-3 rounded text-brand-600 focus:ring-0 cursor-pointer"
                              />
                              <Globe size={9} /> Web Grounding <Info size={9} className="opacity-60" />
                            </label>
                            <div className="hidden group-hover:block absolute bottom-full right-0 mb-2 w-60 p-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 shadow-2xl z-50 pointer-events-none">
                              <div className="text-[9px] font-black uppercase tracking-wider text-cyan-400 mb-1 flex items-center gap-1">
                                <Globe size={9} /> Live Web Grounding (Gemini)
                              </div>
                              <p className="text-[10px] font-medium leading-relaxed text-slate-200">
                                Check this before clicking &ldquo;Ask AI Tutor&rdquo; (or &ldquo;Retry&rdquo;) to search the live web and attach source links.
                              </p>
                            </div>
                          </div>
                          {ans.aiExplanation && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAskAi(ans)}
                                disabled={loadingMap[ans.question.id]}
                                className="text-[8px] font-black uppercase text-brand-500 hover:text-brand-700 flex items-center gap-0.5 disabled:opacity-50"
                              >
                                {loadingMap[ans.question.id] ? <Loader2 className="animate-spin" size={8} /> : <RotateCcw size={8} />}
                                Retry
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyAi(ans)}
                                className="text-[8px] font-black uppercase text-brand-400 hover:text-brand-700 flex items-center gap-0.5"
                              >
                                {copiedMap[ans.question.id] ? <Check size={8} /> : <Copy size={8} />}
                                {copiedMap[ans.question.id] ? 'Copied' : 'Copy'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {!ans.aiExplanation ? (
                        <button
                          type="button"
                          onClick={() => handleAskAi(ans)}
                          disabled={loadingMap[ans.question.id]}
                          className="w-full py-2 border border-dashed border-brand-300 dark:border-brand-700 rounded-lg text-brand-600 dark:text-brand-400 font-black text-[9px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-brand-100/60 dark:hover:bg-brand-900/20 transition-colors"
                        >
                          {loadingMap[ans.question.id] ? <Loader2 className="animate-spin" size={10} /> : <Sparkles size={10} />}
                          {loadingMap[ans.question.id] ? 'Generating...' : 'Ask AI Tutor'}
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <p
                            className={`leading-relaxed whitespace-pre-wrap ${
                              ans.aiExplanation.startsWith('Error') || ans.aiExplanation.includes('No valid API Key')
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {ans.aiExplanation}
                          </p>
                          {ans.aiGroundingLinks && ans.aiGroundingLinks.length > 0 && (
                            <div className="pt-2 border-t border-brand-100 dark:border-brand-900/20">
                              <h5 className="text-[8px] font-black text-brand-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                                <Globe size={8} /> Verified Sources
                              </h5>
                              <div className="flex flex-wrap gap-1">
                                {ans.aiGroundingLinks.map((link, lidx) => (
                                  <a
                                    key={lidx}
                                    href={link.uri}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[9px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-brand-700 dark:text-brand-400 border border-brand-100 dark:border-brand-800 flex items-center gap-1 hover:bg-brand-50"
                                  >
                                    {link.title || 'Source'} <ExternalLink size={8} />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </td>
    </tr>
  );
};
