import React from 'react';
import { BookOpen, Compass, ChevronRight } from 'lucide-react';
import { Question } from '../types';
import { parseChapterHeadingPairs, parseDomainPaths } from '../utils/studyLocator';

interface StudyContextCardProps {
  question: Question;
  compact?: boolean;
}

export const StudyContextCard: React.FC<StudyContextCardProps> = ({ question, compact = false }) => {
  const chapterPairs = parseChapterHeadingPairs(question);
  const domainPaths = parseDomainPaths(question);

  if (chapterPairs.length === 0 && domainPaths.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-cyan-100 dark:border-cyan-900/40 bg-cyan-50/60 dark:bg-cyan-950/20 ${
        compact ? 'p-2.5 mb-2' : 'p-4'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Book / Chapter / Heading Location */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-cyan-700 dark:text-cyan-400">
            <BookOpen size={compact ? 10 : 12} /> Where to Read (Book Location)
          </div>
          {chapterPairs.length > 0 ? (
            <div className="space-y-1">
              {chapterPairs.map((pair, idx) => (
                <div
                  key={idx}
                  className={`flex flex-wrap items-center gap-1 ${
                    compact ? 'text-[10px]' : 'text-xs'
                  } text-slate-700 dark:text-slate-200`}
                >
                  <span className="font-black text-cyan-800 dark:text-cyan-300">{pair.chapter}</span>
                  <ChevronRight size={11} className="text-slate-400 shrink-0" />
                  <span className="font-semibold">{pair.heading}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className={`${compact ? 'text-[10px]' : 'text-xs'} text-slate-400 italic`}>
              No chapter/heading mapped for this question.
            </p>
          )}
        </div>

        {/* Exam Blueprint (Domain -> Sub-Domain -> Topic) */}
        <div className="space-y-1.5 md:border-l md:border-cyan-200/70 md:dark:border-cyan-900/40 md:pl-3">
          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-400">
            <Compass size={compact ? 10 : 12} /> Exam Blueprint
          </div>
          {domainPaths.length > 0 ? (
            <div className="space-y-1">
              {domainPaths.map((dp, idx) => (
                <div
                  key={idx}
                  className={`flex flex-wrap items-center gap-1 ${
                    compact ? 'text-[10px]' : 'text-xs'
                  } text-slate-700 dark:text-slate-200`}
                >
                  {dp.domain && (
                    <span className="font-black text-indigo-700 dark:text-indigo-300">{dp.domain}</span>
                  )}
                  {dp.subDomain && (
                    <>
                      <ChevronRight size={11} className="text-slate-400 shrink-0" />
                      <span className="font-semibold">{dp.subDomain}</span>
                    </>
                  )}
                  {dp.topic && (
                    <>
                      <ChevronRight size={11} className="text-slate-400 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-300">{dp.topic}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className={`${compact ? 'text-[10px]' : 'text-xs'} text-slate-400 italic`}>
              No domain metadata mapped.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
