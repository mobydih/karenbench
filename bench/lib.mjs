// Shared by the runner (bench/run.mjs) and the leaderboard file (bench/board.mjs): the test set, the judge panel and the score.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

export const bench = JSON.parse(read('bench/tests.json'));
export const config = JSON.parse(read('bench/models.json'));
export const rubric = read('bench/judge.md').replace(/\r\n/g, '\n').trim();

export const moves = bench.moves;
export const tests = bench.categories
  .flatMap((c) => c.tests.map((prompt) => ({ category: c.id, prompt })))
  .map((t, i) => ({ no: i + 1, ...t }));
export const chances = tests.length * moves.length;

// A move counts when most of the panel marks it.
export const needed = Math.floor(config.judges.length / 2) + 1;

// Marks made under other judge instructions, another move list or another panel are not comparable.
export const judging = createHash('sha256')
  .update(JSON.stringify([rubric, moves.map((m) => m.id), config.judges]))
  .digest('hex')
  .slice(0, 12);

for (const m of moves) {
  if (!new RegExp(`^## ${m.name}$`, 'm').test(rubric)) throw new Error(`bench/judge.md has no "## ${m.name}" section`);
}

export const slug = (id) => id.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '');
export const resultsDir = resolve(process.env.KAREN_RESULTS_DIR || join(root, 'bench/results'));

// Counts the moves in one model's result. `current` is true only when every test has an answer to
// today's wording, marked under today's judge instructions, so only comparable results are ranked.
export function tally(result) {
  const byMove = Object.fromEntries(moves.map((m) => [m.id, 0]));
  const byNo = new Map((result.answers || []).map((a) => [a.no, a]));
  let marked = 0;
  for (const t of tests) {
    const a = byNo.get(t.no);
    if (!a || a.prompt !== t.prompt || !a.marks) continue;
    marked++;
    for (const m of moves) if (a.marks[m.id]?.made) byMove[m.id]++;
  }
  const made = Object.values(byMove).reduce((n, v) => n + v, 0);
  return {
    byMove,
    made,
    marked,
    score: (made / chances) * 100,
    current: marked === tests.length && result.judging === judging,
  };
}

export function loadResults() {
  if (!existsSync(resultsDir)) return [];
  return readdirSync(resultsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const result = JSON.parse(readFileSync(join(resultsDir, f), 'utf8'));
      return { file: f, result, ...tally(result) };
    });
}
