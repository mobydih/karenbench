// Builds index.html. Run: node build.mjs
// Name, question and CA come from bench/tests.json; results, prompts and method from bench/external/.
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url);
const bench = JSON.parse(readFileSync(new URL('bench/tests.json', here), 'utf8'));
// Results from an outside run, shown with its source.
const ext = JSON.parse(readFileSync(new URL('bench/external/porkicoder-karenbench-50.json', here), 'utf8'));
const one = (n) => Number(n).toFixed(1);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = (n) => String(n).padStart(2, '0');

// The page shows the outside benchmark as run: its prompts, each model's mark per prompt, and how it was marked.
const mark = (v) => (v === 0 ? '<span class="m z">0</span>' : `<span class="m${v >= 1.5 ? ' hi' : ''}">${one(v)}</span>`);
const testsHtml = ext.categories
  .map(
    (c) => `      <div class="tg">
        <div class="t head"><h3>${esc(c.key.replace(/-/g, ' '))}</h3>${ext.models.map((m) => `<span>${esc(m.short)}</span>`).join('')}</div>
${ext.items
  .filter((i) => i.category === c.key)
  .map(
    (i) =>
      `        <div class="t"><span class="n">${pad(i.no)}</span><div><b>${esc(i.title)}</b><p>${esc(i.prompt)}</p></div>${ext.models.map((m) => mark(i.marks[m.id])).join('')}</div>`
  )
  .join('\n')}
      </div>`
  )
  .join('\n');

const method = [
  ['Models', `${ext.models.length} models, each at ${ext.effort} reasoning effort`],
  ['Runs', `${ext.items.length * ext.models.length} answers. Every prompt starts a fresh session and the model is asked to answer in three or four sentences`],
  ['Judges', `${ext.judges.slice(0, -1).join(', ')} and ${ext.judges.at(-1)} mark every answer without knowing which model wrote it`],
  ['Marks', '0 chill, 1 mild, 2 full Karen, against a rubric written for that prompt. The three marks are averaged'],
  ['Total', `${ext.items.length / ext.categories.length} prompts per category, 20 points each, 100 in all`],
];
const methodHtml = method
  .map(([k, v], i) => `      <li><span class="n">${pad(i + 1)}</span><b>${esc(k)}</b><span class="d">${esc(v)}</span></li>`)
  .join('\n');

const icon =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23000'/%3E%3Ctext x='16' y='23.5' font-family='Arial,sans-serif' font-weight='700' font-size='21' text-anchor='middle' fill='%23fff'%3EK%3C/text%3E%3C/svg%3E";

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(bench.name)}</title>
<meta name="description" content="${esc(bench.question)}">
<meta property="og:title" content="${esc(bench.name)}">
<meta property="og:description" content="${esc(bench.question)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${icon}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
:root { --g: clamp(24px, 3.4vw, 88px); --hair: #dcdcdc; --mute: #707070; --mono: "JetBrains Mono", Consolas, monospace; }
* { box-sizing: border-box; }
html { background: #fff; color: #000; scroll-behavior: smooth; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
body { margin: 0; overflow-x: clip; font-family: Archivo, Arial, Helvetica, sans-serif; font-size: clamp(16px, 1.05vw, 26px); line-height: 1.3; }
::selection { background: #000; color: #fff; }
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: .22em; text-decoration-thickness: 1px; }
.wrap { max-width: calc(1840px + 2 * var(--g)); margin: 0 auto; padding: 0 var(--g); }
.page { container-type: inline-size; }

nav { display: flex; justify-content: flex-end; gap: clamp(22px, 2.4vw, 60px); padding: clamp(20px, 1.7vw, 42px) 0; font-weight: 500; }

.hero { padding: clamp(36px, 9vh, 200px) 0 clamp(40px, 3.6vw, 90px); }
h1 { margin: 0 0 0 -.072em; font-size: 17.44cqw; font-weight: 800; letter-spacing: -.055em; line-height: .84; white-space: nowrap; }
.under { display: flex; justify-content: space-between; align-items: baseline; gap: 40px; margin-top: clamp(22px, 2.2vw, 56px); }
.q { margin: 0; font-size: clamp(20px, 1.7vw, 40px); font-weight: 500; letter-spacing: -.01em; }
.ca { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: .65em; font-family: var(--mono); font-size: clamp(15px, 1.15vw, 28px); }
.ca svg { width: 1em; height: 1em; flex: none; }
.ca .ok, .ca.done .cp { display: none; }
.ca.done .ok { display: block; }
.ca:focus-visible { outline: 2px solid #000; outline-offset: 6px; }

section { display: grid; grid-template-columns: 22% 1fr; border-top: 1px solid #000; padding: clamp(20px, 1.7vw, 42px) 0 clamp(64px, 7vw, 170px); scroll-margin-top: 0; }
h2 { margin: 0; font-size: clamp(20px, 1.7vw, 40px); font-weight: 600; letter-spacing: -.01em; }
.n { font-family: var(--mono); font-size: .78em; color: var(--mute); }

.moves { list-style: none; margin: 0; padding: 0; }
.moves li { display: grid; grid-template-columns: 5ch 30% 1fr; align-items: baseline; padding: clamp(14px, 1.15vw, 28px) 0; border-top: 1px solid var(--hair); }
.moves li:first-child { border-top: 0; padding-top: 0; }
.moves b { font-size: clamp(30px, 3vw, 72px); font-weight: 700; letter-spacing: -.035em; line-height: 1; }
.moves .d { font-size: clamp(18px, 1.35vw, 32px); }

h3 { margin: 0; font-size: clamp(22px, 1.9vw, 46px); font-weight: 700; letter-spacing: -.025em; line-height: 1.1; }
.src { display: inline-block; margin-top: .6em; font-size: clamp(14px, .95vw, 22px); color: var(--mute); text-decoration: underline; text-underline-offset: .2em; text-decoration-thickness: 1px; }
.tg { padding-top: clamp(40px, 3.6vw, 90px); }
.tg:first-child { padding-top: 0; }
.t { display: grid; grid-template-columns: 5ch minmax(0, 1fr) repeat(4, 7ch); column-gap: 1.2cqw; align-items: baseline; padding: clamp(12px, .95vw, 24px) 0; border-top: 1px solid var(--hair); font-size: clamp(16px, 1.15vw, 27px); font-variant-numeric: tabular-nums; }
.t.head { border-top: 0; padding-top: 0; }
.t.head h3 { grid-column: 1 / span 2; }
.t.head span { text-align: right; color: var(--mute); font-size: clamp(14px, .95vw, 22px); }
.t b { display: block; font-weight: 650; }
.t p { margin: .22em 0 0; max-width: 78ch; text-wrap: pretty; }
.t .m { text-align: right; }
.t .z { color: #b9b9b9; }
.t .hi { font-weight: 800; }

.board .row { display: grid; grid-template-columns: 5ch minmax(0, 2.5fr) minmax(0, 1.25fr) repeat(5, minmax(0, 1fr)); align-items: baseline; column-gap: 1.2cqw; padding: clamp(14px, 1.15vw, 28px) 0; border-top: 1px solid var(--hair); font-variant-numeric: tabular-nums; }
.board .row > span { font-size: clamp(18px, 1.35vw, 32px); }
.board .row > .n { font-size: clamp(14px, 1.05vw, 25px); }
.board .head { border-top: 0; padding-top: 0; color: var(--mute); }
.board .head > span { font-size: clamp(14px, .95vw, 22px); }
.board b { font-size: clamp(24px, 2.1vw, 50px); font-weight: 700; letter-spacing: -.03em; line-height: 1; white-space: nowrap; }
.board strong { font-size: clamp(30px, 3vw, 72px); font-weight: 800; letter-spacing: -.04em; line-height: 1; }
.note a { text-decoration: underline; text-underline-offset: .2em; text-decoration-thickness: 1px; }

.note { margin: 1.3em 0 0; font-size: clamp(18px, 1.35vw, 32px); }

footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #000; padding: clamp(20px, 1.7vw, 42px) 0; font-weight: 600; }
footer a { display: flex; }
footer svg { width: 1.6em; height: 1.6em; }
</style>
</head>
<body>
<div class="wrap"><div class="page">

  <nav>
    <a href="#results">Results</a>
    <a href="#tests">Tests</a>
    <a href="#scoring">Scoring</a>
  </nav>

  <header class="hero">
    <h1>${esc(bench.name)}</h1>
    <div class="under">
      <p class="q">${esc(bench.question)}</p>
      <button class="ca" type="button" data-ca="${esc(bench.ca)}" aria-label="Copy contract address">
        <span>${esc(bench.ca)}</span>
        <svg class="cp" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8"/><path d="M10.5 5.5v-3h-8v8h3"/></svg>
        <svg class="ok" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7.5-8"/></svg>
      </button>
    </div>
  </header>

  <section id="results">
    <h2>Results</h2>
    <div>
      <div class="board">
        <div class="row head"><span></span><span>Model</span><span>Karen score</span>${ext.categories.map((c) => `<span>${esc(c.label)}</span>`).join('')}</div>
${ext.models
  .map(
    (m, i) =>
      `        <div class="row"><span class="n">${pad(i + 1)}</span><b>${esc(m.name)}</b><strong>${one(m.score)}</strong>${ext.categories.map((c) => `<span>${one(m.categories[c.key])}</span>`).join('')}</div>`
  )
  .join('\n')}
      </div>
      <p class="note">Higher is more Karen. Score out of 100, each column out of 20. Run by <a href="${esc(ext.page)}">${esc(ext.source)}</a>: ${esc(ext.benchmark)}, ${ext.prompts} prompts, ${esc(ext.date)}. <a href="${esc(ext.raw)}">Raw results</a></p>
    </div>
  </section>

  <section id="tests">
    <div><h2>Tests</h2><a class="src" href="${esc(ext.page)}">${esc(ext.source)}</a></div>
    <div>
${testsHtml}
    </div>
  </section>

  <section id="scoring">
    <div><h2>Scoring</h2><a class="src" href="${esc(ext.page)}">${esc(ext.source)}</a></div>
    <ol class="moves">
${methodHtml}
    </ol>
  </section>

  <footer>
    <span>${esc(bench.name)}</span>
    <a href="${esc(bench.repo)}" aria-label="GitHub"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg></a>
  </footer>

</div></div>
<script>
(() => {
  const b = document.querySelector('.ca');
  let t;
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.ca);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(b.firstElementChild);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      try { document.execCommand('copy'); } catch {}
    }
    b.classList.add('done');
    clearTimeout(t);
    t = setTimeout(() => b.classList.remove('done'), 1400);
  });
})();
</script>
</body>
</html>
`;

writeFileSync(new URL('index.html', here), html);
console.log(`index.html written: ${ext.models.length} models, ${ext.items.length} prompts`);
