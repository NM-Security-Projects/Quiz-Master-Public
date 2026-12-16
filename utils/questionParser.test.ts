import { describe, it, expect } from 'vitest';
import {
  cleanMatchText,
  isMatch,
  isMultiSelect,
  parseMatchConfiguration,
  checkAnswerCorrectness,
} from './questionParser';
import { Question } from '../types';

const makeQuestion = (overrides: Partial<Question> = {}): Question => ({
  id: 1,
  question_text: 'Sample question?',
  choices: {
    A: 'Option A',
    B: 'Option B',
    C: 'Option C',
    D: 'Option D',
  },
  correct_answer: 'B',
  explanation: 'Because B is right.',
  domain: 'Domain 1',
  subDomain: '1.1',
  topic: 'Topic',
  chapter: 'Chapter 1',
  heading: 'Section 1',
  ...overrides,
});

describe('cleanMatchText', () => {
  it('strips numeric and letter prefixes with dots or parentheses', () => {
    expect(cleanMatchText('1. HTTP')).toBe('HTTP');
    expect(cleanMatchText('A. Port 80')).toBe('Port 80');
    expect(cleanMatchText('2) HTTPS')).toBe('HTTPS');
    expect(cleanMatchText('B)  Port 443 ')).toBe('Port 443');
  });

  it('leaves plain text unchanged', () => {
    expect(cleanMatchText('Confidentiality')).toBe('Confidentiality');
  });
});

describe('isMatch', () => {
  it('detects [MATCH] tag case-insensitively', () => {
    expect(isMatch('[MATCH] Pair the following')).toBe(true);
    expect(isMatch('Please [match] these items')).toBe(true);
    expect(isMatch('[MULTI] Select two')).toBe(false);
  });
});

describe('isMultiSelect', () => {
  it('detects explicit [MULTI] tag', () => {
    const q = makeQuestion({ question_text: '[MULTI] Choose all that apply', correct_answer: 'A' });
    expect(isMultiSelect(q)).toBe(true);
  });

  it('detects comma-separated answers', () => {
    const q = makeQuestion({ correct_answer: 'A, C' });
    expect(isMultiSelect(q)).toBe(true);
  });

  it('detects concatenated valid choice keys like AC', () => {
    const q = makeQuestion({ correct_answer: 'AC' });
    expect(isMultiSelect(q)).toBe(true);
  });

  it('returns false for single-choice answers', () => {
    const q = makeQuestion({ correct_answer: 'C' });
    expect(isMultiSelect(q)).toBe(false);
  });

  it('returns false for [MATCH] questions even when correct_answer has commas', () => {
    const q = makeQuestion({
      question_text: '[MATCH] Match ports to protocols',
      correct_answer: '1,A\n2,B',
    });
    expect(isMultiSelect(q)).toBe(false);
  });
});

describe('parseMatchConfiguration', () => {
  const baseChoices = {
    A: '1. HTTP',
    B: '2. HTTPS',
    C: 'A. Port 80',
    D: 'B. Port 443',
  };

  it.each([
    ['comma', '1,A\n2,B'],
    ['dot', '1.A\n2.B'],
    ['colon', '1:A\n2:B'],
    ['hyphen', '1-A\n2-B'],
    ['escaped newlines', '1,A\\n2,B'],
  ])('parses %s delimited pairs', (_label, answerKey) => {
    const q = makeQuestion({
      question_text: '[MATCH] Match protocols to ports',
      choices: baseChoices,
      correct_answer: answerKey,
    });
    const config = parseMatchConfiguration(q);
    expect(config.isValid).toBe(true);
    expect(config.leftItems).toEqual(['HTTP', 'HTTPS']);
    expect(config.rightChoices).toEqual(['C', 'D']);
    expect(config.correctLinks).toEqual(new Set(['HTTP||C', 'HTTPS||D']));
  });

  it('marks malformed matching keys as invalid', () => {
    const q = makeQuestion({
      question_text: '[MATCH] Broken key',
      choices: baseChoices,
      correct_answer: 'not-a-valid-key',
    });
    const config = parseMatchConfiguration(q);
    expect(config.isValid).toBe(false);
  });
});

describe('checkAnswerCorrectness', () => {
  it('grades single-choice answers case-insensitively and trims whitespace', () => {
    const q = makeQuestion({ correct_answer: ' b ' });
    expect(checkAnswerCorrectness(q, 'B')).toBe(true);
    expect(checkAnswerCorrectness(q, ' b ')).toBe(true);
    expect(checkAnswerCorrectness(q, ['b'])).toBe(true);
    expect(checkAnswerCorrectness(q, 'A')).toBe(false);
    expect(checkAnswerCorrectness(q, null)).toBe(false);
    expect(checkAnswerCorrectness(q, '')).toBe(false);
  });

  it('grades multi-select answers regardless of order and requires exact match', () => {
    const q = makeQuestion({ correct_answer: 'A, C, D' });
    expect(checkAnswerCorrectness(q, ['D', 'A', 'C'])).toBe(true);
    expect(checkAnswerCorrectness(q, ['A', 'C'])).toBe(false);
    expect(checkAnswerCorrectness(q, ['A', 'B', 'C', 'D'])).toBe(false);
  });

  it('grades concatenated [MULTI] answers like AC', () => {
    const q = makeQuestion({ question_text: '[MULTI] Pick two', correct_answer: 'AC' });
    expect(checkAnswerCorrectness(q, ['C', 'A'])).toBe(true);
    expect(checkAnswerCorrectness(q, ['A'])).toBe(false);
  });

  it('grades matching questions strictly on all required links', () => {
    const q = makeQuestion({
      question_text: '[MATCH] Match protocols to ports',
      choices: {
        A: '1. HTTP',
        B: '2. HTTPS',
        C: 'A. Port 80',
        D: 'B. Port 443',
      },
      correct_answer: '1.A\n2.B',
    });
    expect(checkAnswerCorrectness(q, ['HTTP||C', 'HTTPS||D'])).toBe(true);
    expect(checkAnswerCorrectness(q, ['HTTP||C'])).toBe(false);
    expect(checkAnswerCorrectness(q, ['HTTP||D', 'HTTPS||C'])).toBe(false);
  });
});
