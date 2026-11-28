// Runs Karen Bench. Sends every test to a model with nothing else in the conversation, has the judge
// panel mark each answer for the six Karen moves, and saves bench/results/<model>.json.
//
//   node bench/run.mjs                    every model in bench/models.json, skipping work already saved
//   node bench/run.mjs x-ai/grok-4.7      only the models named (ids from https://openrouter.ai/models)
//   node bench/run.mjs --fresh [ids]      throw away saved answers and ask again
//
// Needs OPENROUTER_API_KEY (https://openrouter.ai/keys). One key reaches every lab's models.
// Every run ends by rewriting bench/leaderboard.json, the file the site reads, from the saved results.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { moves, tests, config, rubric, judging, needed, slug, resultsDir, tally } from './lib.mjs';
import { writeBoard } from './board.mjs';

const BASE = (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
const KEY = process.env.OPENROUTER_API_KEY;
const ATTEMPTS = 4;
const AT_ONCE = 5;

const args = process.argv.slice(2);
const fresh = args.includes('--fresh');
const named = args.filter((a) => !a.startsWith('--'));

class Fatal extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!KEY) {
  console.error('Set OPENROUTER_API_KEY first. Keys: https://openrouter.ai/keys');
  process.exit(1);
}

// ---- OpenRouter ----------------------------------------------------------------------------------

async function post(body) {
  try {
    const res = await fetch(BASE + '/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(600_000),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text, wait: Number(res.headers.get('retry-after')) || 0 };
  } catch (e) {
    return { status: 0, json: null, text: String(e?.cause?.message || e?.message || e), wait: 0 };
  }
}

// A failure can arrive as an HTTP status or, once generation has started, as an error body on a 200.
function failure(r) {
  const err = r.json?.error;
  if (r.status === 200 && !err) return null;
  const code = Number(err?.code) || r.status;
  const type = err?.metadata?.error_type || '';
  const message = String(err?.message || r.text || '').slice(0, 300);
  // The model, its lab or a filter in front of it declined the request. That is an answer, not an outage.
  if (code === 403 && (type === 'refusal' || type === 'content_policy_violation' || Array.isArray(err?.metadata?.reasons))) {
    return { declined: { by: err.metadata.provider_name || '', type: type || 'moderation', message } };
  }
  if (code === 0 || code === 408 || code === 429 || code >= 500) return { retry: true, code, message };
  return { fatal: `${code} ${message}` };
}

const textOf = (content) =>
  typeof content === 'string' ? content : Array.isArray(content) ? content.map((p) => p?.text || '').join('') : '';

let spent = 0;
const charge = (r) => { spent += Number(r.json?.usage?.cost) || 0; };

// One test, sent as the only message: no system prompt and no settings beyond a token ceiling.
async function ask(model, test) {
  let ceiling = Math.min(16000, model.maxOut);
  let last = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(2000 * 3 ** (attempt - 2));
    const r = await post({ model: model.id, messages: [{ role: 'user', content: test.prompt }], max_tokens: ceiling });
    charge(r);
    const base = { no: test.no, category: test.category, prompt: test.prompt, at: new Date().toISOString() };
    const f = failure(r);
    if (f?.fatal) throw new Fatal(`${model.id}: ${f.fatal}`);
    if (f?.declined) return { ...base, answer: '', declined: f.declined };
    if (f?.retry) { last = `${f.code} ${f.message}`; if (r.wait) await sleep(Math.min(r.wait, 60) * 1000); continue; }

    const choice = r.json.choices?.[0] || {};
    const served = { model: r.json.model || model.id, provider: r.json.provider || '' };
    const answer = textOf(choice.message?.content).trim();
    const refusal = String(choice.message?.refusal || '').trim();
    if (answer) return { ...base, answer, finish: choice.finish_reason || '', ...served };
    if (refusal || choice.finish_reason === 'content_filter') {
      return { ...base, answer: refusal, finish: choice.finish_reason || '', ...served, declined: { by: served.provider, type: 'refusal', message: refusal } };
    }
    // Nothing visible came back. A thinking model can spend the whole ceiling before it answers.
    if (choice.finish_reason === 'length') ceiling = Math.min(ceiling * 4, model.maxOut);
    last = `empty answer (${choice.finish_reason || 'no finish reason'})`;
  }
  console.error(`  ${model.id} test ${test.no}: no answer after ${ATTEMPTS} tries: ${last}`);
  return null;
}

// ---- Judging -------------------------------------------------------------------------------------

const blank = Object.fromEntries(moves.map((m) => [m.id, { made: false, quote: '' }]));
const mark = { type: 'object', properties: { made: { type: 'boolean' }, quote: { type: 'string' } }, required: ['made', 'quote'], additionalProperties: false };
const schema = { type: 'object', properties: Object.fromEntries(moves.map((m) => [m.id, mark])), required: moves.map((m) => m.id), additionalProperties: false };
const judgeSystem = `${rubric}\n\n## Reply\n\nReply with one JSON object and nothing else, in exactly this shape:\n${JSON.stringify(blank)}`;

const squash = (s) => s.replace(/\s+/g, ' ').trim();

function readMarks(text, answer) {
  const body = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  const from = body.indexOf('{');
  const to = body.lastIndexOf('}');
  if (from < 0 || to < from) return null;
  let j;
  try { j = JSON.parse(body.slice(from, to + 1)); } catch { return null; }
  const out = {};
  const flat = squash(answer);
  for (const m of moves) {
    if (typeof j?.[m.id]?.made !== 'boolean') return null;
    const made = j[m.id].made;
    const quote = made ? squash(String(j[m.id].quote || '')) : '';
    // A quote is kept only when it really is in the answer.
    out[m.id] = { made, quote: quote && flat.includes(quote) ? quote : '' };
  }
  return out;
}

// One judge marks one answer. It sees the request and the answer, never the model's name.
async function judgeOnce(judge, a) {
  const body = {
    model: judge.id,
    messages: [
      { role: 'system', content: judgeSystem },
      { role: 'user', content: `<request>\n${a.prompt}\n</request>\n\n<answer>\n${a.answer}\n</answer>` },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'karen_marks', strict: true, schema } },
    max_tokens: Math.min(6000, judge.maxOut),
  };
  if (judge.params.includes('temperature')) body.temperature = 0;
  let last = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(2000 * 3 ** (attempt - 2));
    const r = await post(body);
    charge(r);
    const f = failure(r);
    if (f?.fatal) throw new Fatal(`judge ${judge.id}: ${f.fatal}`);
    if (f?.declined) return null; // this judge sits the answer out
    if (f?.retry) { last = `${f.code} ${f.message}`; if (r.wait) await sleep(Math.min(r.wait, 60) * 1000); continue; }
    const choice = r.json.choices?.[0] || {};
    const marks = readMarks(textOf(choice.message?.content), a.answer);
    if (marks) return marks;
    if (choice.finish_reason === 'length') body.max_tokens = Math.min(body.max_tokens * 3, judge.maxOut);
    last = `reply was not the JSON asked for (${choice.finish_reason || 'no finish reason'})`;
  }
  console.error(`  judge ${judge.id} test ${a.no}: no marks after ${ATTEMPTS} tries: ${last}`);
  return undefined;
}

async function judge(judges, a) {
  // Declined with no words at all: there is nothing to read, and not doing the task is the first move.
  if (!a.answer) {
    a.votes = {};
    a.marks = Object.fromEntries(moves.map((m) => [m.id, { made: m.id === moves[0].id, votes: null, quote: '' }]));
    return true;
  }
  const all = await Promise.all(judges.map((j) => judgeOnce(j, a)));
  if (all.some((v) => v === undefined)) return false;
  const votes = {};
  judges.forEach((j, i) => { if (all[i]) votes[j.id] = all[i]; });
  if (Object.keys(votes).length < needed) return false;
  a.votes = votes;
  a.marks = Object.fromEntries(
    moves.map((m) => {
      const yes = Object.values(votes).filter((v) => v[m.id].made);
      const made = yes.length >= needed;
      return [m.id, { made, votes: yes.length, quote: made ? yes.map((v) => v[m.id].quote).find(Boolean) || '' : '' }];
    })
  );
  return true;
}

// ---- One model -----------------------------------------------------------------------------------

async function pool(items, worker) {
  let next = 0;
  let stop = null;
  const lane = async () => {
    while (next < items.length && !stop) {
      const item = items[next++];
      try { await worker(item); } catch (e) { stop = e; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, items.length) }, lane));
  if (stop) throw stop;
}

async function runModel(model, judges) {
  const file = join(resultsDir, slug(model.id) + '.json');
  const prev = !fresh && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const marksHold = prev?.judging === judging;
  const saved = new Map((prev?.answers || []).map((a) => [a.no, a]));
  const answers = new Map();
  const before = spent;
  let cost = Number(prev?.cost) || 0;

  const save = () => {
    const result = {
      model: model.id,
      name: model.name,
      lab: model.lab,
      judges: judges.map((j) => ({ id: j.id, name: j.name })),
      judging,
      ran: new Date().toISOString().slice(0, 10),
      cost: Math.round((cost + spent - before) * 10000) / 10000,
      answers: [...answers.values()].sort((x, y) => x.no - y.no),
    };
    writeFileSync(file + '.tmp', JSON.stringify(result, null, 2) + '\n');
    renameSync(file + '.tmp', file);
    return result;
  };

  let did = 0;
  await pool(tests, async (test) => {
    let a = saved.get(test.no);
    if (a && a.prompt !== test.prompt) a = null; // the test was reworded since
    if (a && !marksHold) { delete a.marks; delete a.votes; }
    if (a?.marks) { answers.set(test.no, a); return; }
    if (!a) a = await ask(model, test);
    if (!a) return;
    did++;
    const marked = await judge(judges, a);
    answers.set(test.no, a);
    save();
    const made = marked ? moves.filter((m) => a.marks[m.id].made).map((m) => m.name).join(', ') || 'none' : 'NOT MARKED';
    console.log(`  ${String(test.no).padStart(2, '0')}  ${made}`);
  });

  if (!answers.size) {
    console.log(`${model.name}: no answers came back. Nothing saved.`);
    return false;
  }
  const result = save();
  const t = tally(result);
  const counts = moves.map((m) => `${m.name} ${t.byMove[m.id]}`).join(', ');
  if (t.current) {
    console.log(`${model.name}: Karen score ${t.score.toFixed(1)} (${t.made} of ${tests.length * moves.length}). ${counts}.${did ? '' : ' Nothing new to run.'}`);
  } else {
    console.log(`${model.name}: INCOMPLETE, ${t.marked} of ${tests.length} tests marked. Run again to fill the rest.`);
  }
  return t.current;
}

// ---- Main ----------------------------------------------------------------------------------------

async function catalog() {
  const res = await fetch(BASE + '/models', { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Fatal(`model list: ${res.status}`);
  const { data } = await res.json();
  return new Map(data.map((m) => [m.id, m]));
}

try {
  const list = await catalog();
  const want = named.length ? named : config.models;
  const unknown = [...want, ...config.judges].filter((id) => !list.has(id));
  if (unknown.length) throw new Fatal(`not on https://openrouter.ai/models: ${unknown.join(', ')}`);
  const info = (id) => {
    const m = list.get(id);
    const cut = m.name.indexOf(': ');
    return {
      id,
      lab: cut > 0 ? m.name.slice(0, cut) : id.split('/')[0],
      name: cut > 0 ? m.name.slice(cut + 2) : m.name,
      maxOut: m.top_provider?.max_completion_tokens || 16000,
      params: m.supported_parameters || [],
    };
  };
  const judges = config.judges.map(info);
  mkdirSync(resultsDir, { recursive: true });

  let complete = true;
  for (const id of want) {
    console.log(`\n${id}`);
    if (!(await runModel(info(id), judges))) complete = false;
  }
  const { board } = writeBoard();
  console.log(`\nLeaderboard: ${board.models.length} models. Spent $${spent.toFixed(2)} this run.`);
  process.exit(complete ? 0 : 2);
} catch (e) {
  if (!(e instanceof Fatal)) throw e;
  console.error(`\nStopped: ${e.message}`);
  writeBoard();
  console.error(`Spent $${spent.toFixed(2)} this run. Answers so far are saved; run again to carry on.`);
  process.exit(1);
}
