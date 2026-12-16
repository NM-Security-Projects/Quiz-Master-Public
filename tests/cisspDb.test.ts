import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';
import { describe, it, expect } from 'vitest';
import { isMatch, parseMatchConfiguration } from '../utils/questionParser';
import { Question } from '../types';

const OBE_DIR = path.resolve(__dirname, '../public/OBE');
const MANIFEST_PATH = path.join(OBE_DIR, 'manifest.json');

describe('Book Companion Manifest & CISSP Database Integrity', () => {
  it('has a valid manifest.json whose referenced database files exist and are valid SQLite binaries', () => {
    expect(fs.existsSync(MANIFEST_PATH)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    expect(Array.isArray(manifest)).toBe(true);

    const activeSources = manifest.filter((s: any) => s && typeof s.id === 'string' && !s.id.startsWith('_'));
    expect(activeSources.length).toBeGreaterThan(0);

    for (const src of activeSources) {
      const dbPath = path.join(OBE_DIR, src.filename);
      expect(fs.existsSync(dbPath), `Missing database file: ${src.filename}`).toBe(true);
      const header = fs.readFileSync(dbPath).subarray(0, 16).toString('utf8');
      expect(header, `Corrupted SQLite header in ${src.filename}`).toBe('SQLite format 3\0');
    }
  });

  it('loads all CISSP questions cleanly and parses every [MATCH] question as valid', async () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const activeSources = manifest.filter((s: any) => s && typeof s.id === 'string' && !s.id.startsWith('_'));
    const SQL = await initSqlJs();

    for (const src of activeSources) {
      const dbBytes = fs.readFileSync(path.join(OBE_DIR, src.filename));
      const db = new SQL.Database(dbBytes);
      try {
        const res = db.exec('SELECT * FROM questions');
        expect(res.length).toBeGreaterThan(0);

        const cols = res[0].columns;
        const rows = res[0].values;
        expect(rows.length).toBeGreaterThan(1000);

        const idx = (name: string) => cols.indexOf(name);
        const choiceCols = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n'];

        let matchCount = 0;
        for (const row of rows) {
          const questionText = String(row[idx('question_text')] ?? '').trim();
          const correctAnswer = String(row[idx('correct_answer')] ?? '').trim();
          const id = row[idx('id')];

          expect(questionText.length, `Empty question_text on row ${id}`).toBeGreaterThan(0);
          expect(correctAnswer.length, `Empty correct_answer on row ${id}`).toBeGreaterThan(0);

          if (isMatch(questionText)) {
            matchCount += 1;
            const choices: Record<string, string> = {};
            choiceCols.forEach((letter) => {
              const colIdx = idx(`choice_${letter}`);
              if (colIdx !== -1 && row[colIdx] != null && String(row[colIdx]).trim() !== '') {
                choices[letter.toUpperCase()] = String(row[colIdx]).trim();
              }
            });

            const q: Question = {
              id: String(id),
              question_text: questionText,
              choices,
              correct_answer: correctAnswer,
              explanation: String(row[idx('explanation')] ?? ''),
              domain: String(row[idx('domain')] ?? ''),
              subDomain: String(row[idx('sub_domain')] ?? ''),
              topic: String(row[idx('topic')] ?? ''),
              chapter: String(row[idx('chapter')] ?? ''),
              heading: String(row[idx('heading')] ?? ''),
            };

            const parsed = parseMatchConfiguration(q);
            expect(parsed.isValid, `[MATCH] question ID ${id} failed to parse`).toBe(true);
            expect(parsed.leftItems.length).toBeGreaterThan(0);
            expect(parsed.rightChoices.length).toBeGreaterThan(0);
          }
        }

        expect(matchCount).toBeGreaterThan(0);
      } finally {
        db.close();
      }
    }
  });
});
