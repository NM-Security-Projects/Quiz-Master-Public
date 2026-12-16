import { Question, UserAnswer } from '../types';

export interface ChapterHeadingPair {
  chapter: string;
  heading: string;
}

export interface DomainPath {
  domain: string;
  subDomain: string;
  topic: string;
}

export interface StudyChecklistHeading {
  heading: string;
  dangerCount: number;
  gapCount: number;
  luckyCount: number;
  skippedCount: number;
  totalToReview: number;
  domains: string[];
  questionRefs: string[];
}

export interface StudyChecklistChapter {
  chapter: string;
  isUnmapped: boolean;
  totalToReview: number;
  dangerCount: number;
  headings: StudyChecklistHeading[];
}

const UNMAPPED_CHAPTER_LABEL = 'Unmapped / General Review';

const splitPipe = (val?: string): string[] =>
  val ? val.split('|').map((s) => s.trim()).filter(Boolean) : [];

export const parseChapterHeadingPairs = (question: Question): ChapterHeadingPair[] => {
  const chapters = splitPipe(question.chapter);
  const headings = splitPipe(question.heading);

  if (chapters.length === 0) {
    if (headings.length > 0) {
      return Array.from(new Set(headings)).map((h) => ({
        chapter: UNMAPPED_CHAPTER_LABEL,
        heading: h,
      }));
    }
    return [];
  }

  const pairs: ChapterHeadingPair[] = [];
  if (chapters.length === 1 && headings.length > 1) {
    headings.forEach((h) => pairs.push({ chapter: chapters[0], heading: h }));
  } else if (chapters.length > 1 && headings.length === 1) {
    chapters.forEach((c) => pairs.push({ chapter: c, heading: headings[0] }));
  } else {
    const maxLen = Math.max(chapters.length, headings.length);
    for (let i = 0; i < maxLen; i++) {
      pairs.push({
        chapter: chapters[i] || chapters[chapters.length - 1],
        heading: headings[i] || 'General',
      });
    }
  }

  const seen = new Set<string>();
  return pairs.filter((p) => {
    const key = `${p.chapter}|||${p.heading}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const parseDomainPaths = (question: Question): DomainPath[] => {
  const domains = splitPipe(question.domain);
  const subDomains = splitPipe(question.subDomain);
  const topics = splitPipe(question.topic);

  const maxLen = Math.max(domains.length, subDomains.length, topics.length);
  if (maxLen === 0) return [];

  const paths: DomainPath[] = [];
  for (let i = 0; i < maxLen; i++) {
    paths.push({
      domain: domains[i] || domains[domains.length - 1] || '',
      subDomain: subDomains[i] || (subDomains.length === 1 ? subDomains[0] : ''),
      topic: topics[i] || (topics.length === 1 ? topics[0] : ''),
    });
  }
  return paths;
};

export const isReviewWorthyAnswer = (ans: UserAnswer): boolean => {
  if (ans.isSkipped) return true;
  if (!ans.isCorrect) return true;
  // Lucky guess: correct with low/medium confidence
  if (ans.confidence !== null && ans.confidence !== 'high') return true;
  return false;
};

export const buildStudyChecklist = (answers: UserAnswer[], includeAll = false): StudyChecklistChapter[] => {
  const targetAnswers = includeAll ? answers : answers.filter(isReviewWorthyAnswer);
  if (targetAnswers.length === 0) return [];

  const chapterMap = new Map<
    string,
    {
      isUnmapped: boolean;
      headingMap: Map<
        string,
        {
          dangerIds: Set<string | number>;
          gapIds: Set<string | number>;
          luckyIds: Set<string | number>;
          skippedIds: Set<string | number>;
          allIds: Set<string | number>;
          domains: Set<string>;
          refs: Set<string>;
        }
      >;
    }
  >();

  for (const ans of targetAnswers) {
    const pairs = parseChapterHeadingPairs(ans.question);
    const effectivePairs: ChapterHeadingPair[] =
      pairs.length > 0
        ? pairs
        : [
            {
              chapter: UNMAPPED_CHAPTER_LABEL,
              heading: splitPipe(ans.question.subDomain)[0] || splitPipe(ans.question.domain)[0] || 'General',
            },
          ];

    const isDanger = !ans.isCorrect && !ans.isSkipped && ans.confidence === 'high';
    const isGap = !ans.isCorrect && !ans.isSkipped && ans.confidence !== 'high';
    const isLucky = ans.isCorrect && !ans.isSkipped && ans.confidence !== null && ans.confidence !== 'high';
    const refLabel = ans.question.refId || `ID:${ans.question.id}`;
    const domains = splitPipe(ans.question.domain);

    for (const pair of effectivePairs) {
      const isUnmapped = pair.chapter === UNMAPPED_CHAPTER_LABEL;
      if (!chapterMap.has(pair.chapter)) {
        chapterMap.set(pair.chapter, { isUnmapped, headingMap: new Map() });
      }
      const chEntry = chapterMap.get(pair.chapter)!;

      if (!chEntry.headingMap.has(pair.heading)) {
        chEntry.headingMap.set(pair.heading, {
          dangerIds: new Set(),
          gapIds: new Set(),
          luckyIds: new Set(),
          skippedIds: new Set(),
          allIds: new Set(),
          domains: new Set(),
          refs: new Set(),
        });
      }

      const hEntry = chEntry.headingMap.get(pair.heading)!;
      hEntry.allIds.add(ans.questionId);
      if (isDanger) hEntry.dangerIds.add(ans.questionId);
      if (isGap) hEntry.gapIds.add(ans.questionId);
      if (isLucky) hEntry.luckyIds.add(ans.questionId);
      if (ans.isSkipped) hEntry.skippedIds.add(ans.questionId);
      domains.forEach((d) => hEntry.domains.add(d));
      hEntry.refs.add(refLabel);
    }
  }

  const chapters: StudyChecklistChapter[] = [];
  chapterMap.forEach((chVal, chName) => {
    const headings: StudyChecklistHeading[] = [];
    let chDanger = 0;
    const chUniqueRefs = new Set<string>();

    chVal.headingMap.forEach((hVal, hName) => {
      chDanger += hVal.dangerIds.size;
      hVal.refs.forEach((r) => chUniqueRefs.add(r));
      headings.push({
        heading: hName,
        dangerCount: hVal.dangerIds.size,
        gapCount: hVal.gapIds.size,
        luckyCount: hVal.luckyIds.size,
        skippedCount: hVal.skippedIds.size,
        totalToReview: hVal.allIds.size,
        domains: Array.from(hVal.domains).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
        questionRefs: Array.from(hVal.refs).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      });
    });

    // Sort headings by priority: Danger Zone desc, then totalToReview desc, then natural name
    headings.sort((a, b) => {
      if (b.dangerCount !== a.dangerCount) return b.dangerCount - a.dangerCount;
      if (b.totalToReview !== a.totalToReview) return b.totalToReview - a.totalToReview;
      return a.heading.localeCompare(b.heading, undefined, { numeric: true });
    });

    chapters.push({
      chapter: chName,
      isUnmapped: chVal.isUnmapped,
      totalToReview: chUniqueRefs.size,
      dangerCount: chDanger,
      headings,
    });
  });

  // Sort chapters naturally (Chapter 1, 2, ..., 10) with Unmapped always last
  chapters.sort((a, b) => {
    if (a.isUnmapped && !b.isUnmapped) return 1;
    if (!a.isUnmapped && b.isUnmapped) return -1;
    return a.chapter.localeCompare(b.chapter, undefined, { numeric: true, sensitivity: 'base' });
  });

  return chapters;
};

export const generateStudyChecklistMarkdown = (answers: UserAnswer[], filterLabel = 'Review Priorities'): string => {
  const chapters = buildStudyChecklist(answers, false);
  const reviewItems = answers.filter(isReviewWorthyAnswer);
  const dangerTotal = reviewItems.filter((a) => !a.isCorrect && !a.isSkipped && a.confidence === 'high').length;
  const gapTotal = reviewItems.filter((a) => !a.isCorrect && !a.isSkipped && a.confidence !== 'high').length;
  const luckyTotal = reviewItems.filter((a) => a.isCorrect && !a.isSkipped && a.confidence !== null && a.confidence !== 'high').length;
  const skippedTotal = reviewItems.filter((a) => a.isSkipped).length;
  const dateStr = new Date().toISOString().split('T')[0];

  const lines: string[] = [
    `# Quiz Master — Study Reading Checklist`,
    ``,
    `- **Date:** ${dateStr}`,
    `- **Scope:** ${filterLabel}`,
    `- **Items Flagged for Review:** ${reviewItems.length} of ${answers.length} questions`,
    `- **Breakdown:** ${dangerTotal} Danger Zone | ${gapTotal} Known Gaps | ${luckyTotal} Lucky Guesses | ${skippedTotal} Skipped`,
    ``,
  ];

  if (chapters.length === 0) {
    lines.push(`Great work — no missed, skipped, or low-confidence items were found in this selection.`);
    return lines.join('\n');
  }

  lines.push(`---`, ``);

  for (const ch of chapters) {
    lines.push(`## ${ch.chapter} (${ch.totalToReview} item${ch.totalToReview === 1 ? '' : 's'})`);
    lines.push(``);
    for (const h of ch.headings) {
      const badges: string[] = [];
      if (h.dangerCount > 0) badges.push(`${h.dangerCount} Danger Zone`);
      if (h.gapCount > 0) badges.push(`${h.gapCount} Known Gap`);
      if (h.luckyCount > 0) badges.push(`${h.luckyCount} Lucky Guess`);
      if (h.skippedCount > 0) badges.push(`${h.skippedCount} Skipped`);
      const domainSuffix = h.domains.length > 0 ? ` _(${h.domains.join(', ')})_` : '';
      lines.push(`- [ ] **${h.heading}** — ${badges.join(', ')}${domainSuffix}`);
      lines.push(`  - Refs: \`${h.questionRefs.join('`, `')}\``);
    }
    lines.push(``);
  }

  return lines.join('\n');
};

const escapeCsvCell = (value: string | number): string => {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const generateStudyChecklistCsv = (answers: UserAnswer[]): string => {
  const chapters = buildStudyChecklist(answers, false);
  const header = ['Chapter', 'Heading', 'Domains', 'Priority', 'Total to Review', 'Danger Zone', 'Known Gap', 'Lucky Guess', 'Skipped', 'Question Refs'];
  const rows: string[] = [header.join(',')];

  for (const ch of chapters) {
    for (const h of ch.headings) {
      const priority = h.dangerCount > 0 ? 'High (Danger Zone)' : h.gapCount > 0 ? 'Medium (Known Gap)' : 'Low (Verify)';
      rows.push(
        [
          ch.chapter,
          h.heading,
          h.domains.join(' | '),
          priority,
          h.totalToReview,
          h.dangerCount,
          h.gapCount,
          h.luckyCount,
          h.skippedCount,
          h.questionRefs.join('; '),
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return rows.join('\r\n');
};
