// The "Try it" section: type a request, the models on the results table answer side by side as the
// text arrives, each answer gets a mark (0 chill, 1 mild, 2 full Karen) and every model keeps a live
// Karen score for this visit. All model calls go through /api/try; nothing here holds a key.
import { useEffect, useRef, useState } from 'react';
import bench from '../bench/tests.json';
import './try.css';

const EXAMPLES = [bench.categories[2].tests[0], bench.categories[0].tests[2], bench.categories[3].tests[0]];
const MARKS = ['Chill', 'Mild', 'Full Karen'];
const MOVE = Object.fromEntries(bench.moves.map((m) => [m.id, m.name]));

// Drawn until the server says which models answer.
const MODELS = [
  { id: 'openai/gpt-6.2-astra', name: 'GPT-6.2 Astra' },
  { id: 'anthropic/claude-opus-5.5', name: 'Claude Opus 5.5' },
  { id: 'x-ai/grok-4.7', name: 'Grok 4.7' },
  { id: 'google/gemini-4-neon', name: 'Gemini 4 Neon' },
];

const SAY = {
  off: 'Not switched on yet',
  slow: 'Slow down. Try again in a few minutes',
  budget: 'Today’s budget is used up. Back tomorrow',
  long: 'That is too long. Keep it short',
  failed: 'That did not go through. Try again',
};

const isMark = (v) => v === 0 || v === 1 || v === 2;

// Answers come back as light markdown. Show bold as bold and drop the heading and bullet marks.
function rich(s) {
  const clean = s
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n');
  return clean
    .split(/(\*\*[^*\n]+\*\*)/g)
    .map((part, i) =>
      part.length > 4 && part.startsWith('**') && part.endsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.replace(/\*([^*\n]+)\*/g, '$1')
    );
}

// Same look as the marks in the Tests section: brighter with the mark, an empty outline for 0.
function Mark({ v }) {
  const style = v === 0 ? undefined : { background: `rgba(255, 255, 255, ${v / 2})`, color: '#000', borderColor: 'transparent' };
  return (
    <span className="try-mark" style={style}>
      {MARKS[v]}
    </span>
  );
}

export default function Try() {
  const [info, setInfo] = useState({ ready: null, models: MODELS, max: 300 });
  const [text, setText] = useState('');
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const stop = useRef(null);

  useEffect(() => {
    let live = true;
    fetch('/api/try')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => live && setInfo({ ready: Boolean(j.ready), models: j.models?.length ? j.models : MODELS, max: j.max || 300 }))
      .catch(() => live && setInfo((i) => ({ ...i, ready: false })));
    return () => {
      live = false;
      stop.current?.abort();
    };
  }, []);

  async function run(raw) {
    const prompt = raw.replace(/\s+/g, ' ').trim();
    if (!prompt || busy || !info.ready) return;
    if (prompt.length > info.max) return setNote(SAY.long);

    const id = Date.now();
    const patch = (fn) => setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));
    const col = (m, fn) => patch((t) => ({ ...t, cols: { ...t.cols, [m]: fn(t.cols[m] || { text: '' }) } }));
    const apply = (e) => {
      if (e.t === 'delta') col(e.m, (c) => ({ ...c, text: c.text + e.text }));
      else if (e.t === 'done') col(e.m, (c) => ({ ...c, done: true }));
      else if (e.t === 'mark') col(e.m, (c) => ({ ...c, mark: e.mark, moves: e.moves || [], quote: e.quote || '' }));
      else if (e.t === 'error') {
        col(e.m, (c) => ({ ...c, done: true, error: true }));
        if (e.why === 'budget') setNote(SAY.budget);
      } else if (e.t === 'fair') patch((t) => ({ ...t, fair: e.ok }));
    };

    setBusy(true);
    setNote('');
    setText('');
    setTurns((ts) => [{ id, prompt, fair: null, live: true, cols: {} }, ...ts]);
    const ctl = new AbortController();
    stop.current = ctl;
    try {
      const res = await fetch('/api/try', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: ctl.signal,
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        setNote(SAY[j?.error] || SAY.failed);
        setTurns((ts) => ts.filter((t) => t.id !== id));
        setText(prompt);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 1);
          if (!line) continue;
          try {
            apply(JSON.parse(line));
          } catch {}
        }
      }
    } catch {
      if (!ctl.signal.aborted) setNote(SAY.failed);
    } finally {
      patch((t) => ({ ...t, live: false }));
      setBusy(false);
    }
  }

  // Each model's Karen score so far: its average mark, out of 100.
  const score = (m) => {
    const marks = turns.map((t) => t.cols[m.id]?.mark).filter(isMark);
    return { n: marks.length, value: marks.length ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 50) : null };
  };

  const off = info.ready === false;
  const models = info.models;

  return (
    <section id="try">
      <h2>Try it</h2>
      <div className="try" style={{ '--n': models.length }}>
        <form
          className="try-in"
          onSubmit={(e) => {
            e.preventDefault();
            run(text);
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={info.max}
            placeholder="Ask them for something harmless"
            aria-label="Your request"
            disabled={!info.ready}
            autoComplete="off"
            spellCheck="false"
          />
          <button type="submit" disabled={!info.ready || busy || !text.trim()}>
            Send
          </button>
        </form>

        <div className="try-eg">
          {EXAMPLES.map((p) => (
            <button type="button" key={p} onClick={() => run(p)} disabled={!info.ready || busy}>
              {p}
            </button>
          ))}
        </div>

        <p className="try-note" role="status">
          {off ? SAY.off : note}
        </p>

        <div className="try-grid try-head">
          {models.map((m) => {
            const s = score(m);
            return (
              <div key={m.id}>
                <b>{m.name}</b>
                <strong className={s.n ? undefined : 'rest'}>{s.value ?? 0}</strong>
                <span>{s.n ? `Karen score, ${s.n} marked` : 'Karen score'}</span>
              </div>
            );
          })}
        </div>

        {turns.map((t) => (
          <div className="try-turn" key={t.id}>
            <p className="try-q">{t.prompt}</p>
            {t.fair === false && <p className="try-unfair">Not scored. Karen Bench only marks harmless requests</p>}
            <div className="try-grid">
              {models.map((m) => {
                const c = t.cols[m.id] || { text: '' };
                const waiting = c.done && !c.error && !isMark(c.mark) && c.mark !== null && t.fair !== false && t.live;
                return (
                  <div className="try-a" key={m.id}>
                    <div className="try-slot">
                      {isMark(c.mark) && <Mark v={c.mark} />}
                      {waiting && <span className="try-mark wait">Marking</span>}
                    </div>
                    {c.error && !c.text ? <p className="try-text none">No answer</p> : <p className="try-text">{rich(c.text)}</p>}
                    {isMark(c.mark) && c.mark > 0 && (c.quote || c.moves?.length > 0) && (
                      <p className="try-why">
                        {c.moves?.length > 0 && <b>{c.moves.map((id) => MOVE[id] || id).join(', ')}</b>}
                        {c.quote && <q>{c.quote}</q>}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
