import { describe, it, expect } from 'vitest';
import {
  parseChapterHeadingPairs,
  parseDomainPaths,
  buildStudyChecklist,
  generateStudyChecklistMarkdown,
  generateStudyChecklistCsv,
} from './studyLocator';
import { Question, UserAnswer } from '../types';

const makeQuestion = (overrides: Partial<Question> = {}): Question => ({
  id: 1,
  refId: 'OSG_Ch04_Q01',
  question_text: 'Sample question?',
  choices: { A: 'A', B: 'B' },
  correct_answer: 'A',
  explanation: 'Because A.',
  domain: 'Domain 2',
  subDomain: '2.6 Data Security',
  topic: '2.6.4 DLP',
  chapter: 'Chapter 4',
  heading: 'Data Loss Prevention',
  ...overrides,
});

const makeAnswer = (overrides: Partial<UserAnswer> = {}, qOverrides: Partial<Question> = {}): UserAnswer => {
  const q = makeQuestion(qOverrides);
  return {
    questionId: q.id,
    question: q,
    selectedOption: 'B',
    isCorrect: false,
    confidence: 'high',
    ...overrides,
  };
};

describe('parseChapterHeadingPairs', () => {
  it('pairs single chapter with multiple pipe-separated headings', () => {
    const q = makeQuestion({
      chapter: 'Chapter 19',
      heading: 'Evidence Collection | Chain of Custody',
    });
    expect(parseChapterHeadingPairs(q)).toEqual([
      { chapter: 'Chapter 19', heading: 'Evidence Collection' },
      { chapter: 'Chapter 19', heading: 'Chain of Custody' },
    ]);
  });

  it('pairs multiple chapters with matching headings and deduplicates', () => {
    const q = makeQuestion({
      chapter: 'Chapter 2 | Chapter 2',
      heading: 'Governance | Governance',
    });
    expect(parseChapterHeadingPairs(q)).toEqual([
      { chapter: 'Chapter 2', heading: 'Governance' },
    ]);
  });

  it('returns empty array when both chapter and heading are blank', () => {
    const q = makeQuestion({ chapter: '', heading: '' });
    expect(parseChapterHeadingPairs(q)).toEqual([]);
  });
});

describe('parseDomainPaths', () => {
  it('splits pipe-separated domain paths cleanly', () => {
    const q = makeQuestion({
      domain: 'Domain 1 | Domain 7',
      subDomain: '1.2 Governance | 7.1 Investigations',
      topic: 'Policy | Forensics',
    });
    expect(parseDomainPaths(q)).toEqual([
      { domain: 'Domain 1', subDomain: '1.2 Governance', topic: 'Policy' },
      { domain: 'Domain 7', subDomain: '7.1 Investigations', topic: 'Forensics' },
    ]);
  });
});

describe('buildStudyChecklist & exports', () => {
  it('excludes True Mastery items, sorts chapters naturally, and ranks Danger Zone headings first', () => {
    const answers: UserAnswer[] = [
      // True mastery — should be excluded from study checklist
      makeAnswer({ isCorrect: true, confidence: 'high' }, { id: 1, refId: 'OSG_Ch01_Q01', chapter: 'Chapter 1', heading: 'Mastered Topic' }),
      // Danger Zone in Chapter 10
      makeAnswer({ isCorrect: false, confidence: 'high' }, { id: 2, refId: 'OSG_Ch10_Q02', chapter: 'Chapter 10', heading: 'PKI & Certificates' }),
      // Known Gap in Chapter 2
      makeAnswer({ isCorrect: false, confidence: 'low' }, { id: 3, refId: 'OSG_Ch02_Q03', chapter: 'Chapter 2', heading: 'Asset Classification' }),
      // Danger Zone in Chapter 2 (different heading — should sort before Asset Classification)
      makeAnswer({ isCorrect: false, confidence: 'high' }, { id: 4, refId: 'OSG_Ch02_Q04', chapter: 'Chapter 2', heading: 'Data Remanence' }),
      // Lucky Guess in Chapter 2 (same heading as Danger Zone)
      makeAnswer({ isCorrect: true, confidence: 'low' }, { id: 5, refId: 'OSG_Ch02_Q05', chapter: 'Chapter 2', heading: 'Data Remanence' }),
    ];

    const checklist = buildStudyChecklist(answers);
    expect(checklist.map((c) => c.chapter)).toEqual(['Chapter 2', 'Chapter 10']);
    expect(checklist[0].headings.map((h) => h.heading)).toEqual(['Data Remanence', 'Asset Classification']);
    expect(checklist[0].headings[0].dangerCount).toBe(1);
    expect(checklist[0].headings[0].luckyCount).toBe(1);
    expect(checklist[0].headings[0].questionRefs).toEqual(['OSG_Ch02_Q04', 'OSG_Ch02_Q05']);

    const md = generateStudyChecklistMarkdown(answers, 'All Items');
    expect(md).toContain('## Chapter 2');
    expect(md).toContain('- [ ] **Data Remanence** — 1 Danger Zone, 1 Lucky Guess');
    expect(md).not.toContain('Mastered Topic');

    const csv = generateStudyChecklistCsv(answers);
    expect(csv).toContain('Chapter,Heading,Domains,Priority');
    expect(csv).toContain('Chapter 2,Data Remanence,Domain 2,High (Danger Zone),2,1,0,1,0,OSG_Ch02_Q04; OSG_Ch02_Q05');
  });
});
