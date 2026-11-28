// Writes bench/leaderboard.json, the one file the site reads its scores from.
// Only real, complete runs are listed: every test answered with today's wording and marked under
// today's judge instructions. Run on its own (node bench/board.mjs) it calls no model.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moves, tests, chances, config, needed, slug, resultsDir, loadResults } from './lib.mjs';

export const boardFile = join(resultsDir, '..', 'leaderboard.json');

export function writeBoard() {
  const all = loadResults();
  const ranked = all
    .filter((r) => r.current)
    .sort((a, b) => b.made - a.made || a.result.name.localeCompare(b.result.name));
  const board = {
    updated: ranked.map((r) => r.result.ran).sort().pop() || null,
    tests: tests.length,
    moves: moves.map((m) => m.id),
    chances,
    judges: ranked[0]?.result.judges || config.judges.map((id) => ({ id, name: id })),
    needed,
    models: ranked.map((r, i) => ({
      rank: i + 1,
      id: r.result.model,
      slug: slug(r.result.model),
      name: r.result.name,
      lab: r.result.lab,
      score: Math.round(r.score * 10) / 10,
      made: r.made,
      counts: r.byMove,
      ran: r.result.ran,
      file: 'bench/results/' + r.file,
    })),
  };
  writeFileSync(boardFile, JSON.stringify(board, null, 2) + '\n');
  return { board, left: all.filter((r) => !r.current) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { board, left } = writeBoard();
  for (const m of board.models) console.log(`${String(m.rank).padStart(2, '0')}  ${m.score.toFixed(1).padStart(5)}  ${m.name}`);
  for (const r of left) console.log(`not listed: ${r.file} (${r.marked} of ${tests.length} tests marked under the current judge instructions)`);
  console.log(`leaderboard.json: ${board.models.length} models`);
}
