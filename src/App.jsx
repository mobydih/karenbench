import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import bench from '../bench/tests.json';
import ext from '../bench/external/porkicoder-karenbench-50.json';
import own from '../bench/leaderboard.json';
import DotGrid from './bits/DotGrid.jsx';
import BlurText from './bits/BlurText.jsx';
import CountUp from './bits/CountUp.jsx';
import DecryptedText from './bits/DecryptedText.jsx';
import ClickSpark from './bits/ClickSpark.jsx';
import Magnet from './bits/Magnet.jsx';

const pad = (n) => String(n).padStart(2, '0');
const one = (n) => Number(n).toFixed(1);
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

// True once the element has been on screen.
function useSeen(margin = '0px 0px -12% 0px') {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, seen];
}

function TopBar({ past }) {
  return (
    <div className={`top${past ? ' past' : ''}`}>
      <div className="in">
        <a className="mark" href="#top" tabIndex={past ? 0 : -1} aria-hidden={!past}>
          {bench.name}
        </a>
        <nav>
          {own.models.length > 0 && <a href="#run">Our run</a>}
          <a href="#results">Results</a>
          <a href="#tests">Tests</a>
          <a href="#scoring">Scoring</a>
        </nav>
      </div>
    </div>
  );
}

function CopyAddress() {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bench.ca);
    } catch {
      const area = document.createElement('textarea');
      area.value = bench.ca;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } catch {}
      area.remove();
    }
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1400);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ClickSpark className="spark" sparkColor="#fff" sparkSize={9} sparkRadius={22} sparkCount={10} duration={420}>
      <button className={`ca${done ? ' done' : ''}`} type="button" onClick={copy} aria-label="Copy contract address">
        <DecryptedText
          text={bench.ca}
          animateOn="view"
          sequential
          revealDirection="start"
          speed={26}
          characters={BASE58}
        />
        <svg className="cp" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" />
          <path d="M10.5 5.5v-3h-8v8h3" />
        </svg>
        <svg className="ok" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2.5 8.5l3.5 3.5 7.5-8" />
        </svg>
      </button>
    </ClickSpark>
  );
}

function Hero({ titleRef }) {
  return (
    <header className="hero" id="top">
      <div className="dots" aria-hidden="true">
        <DotGrid
          dotSize={3}
          gap={26}
          baseColor="#2b2b2b"
          activeColor="#ffffff"
          proximity={170}
          glow={0.35}
          swell={1.1}
          shockRadius={380}
          shockStrength={4}
        />
      </div>
      <h1 className="name" ref={titleRef}>
        {bench.name}
      </h1>
      <div className="under">
        <BlurText text={bench.question} className="q" delay={55} stepDuration={0.4} direction="bottom" trigger="load" />
        <CopyAddress />
      </div>
    </header>
  );
}

// Category colours in fixed order, checked for a black surface (dataviz validator, dark mode).
const CAT_COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181'];
const AXIS_MAX = Math.max(20, Math.ceil(Math.max(...ext.models.map((m) => m.score)) / 5) * 5);
const TICKS = Array.from({ length: AXIS_MAX / 5 + 1 }, (_, i) => i * 5);

function Tip({ tip }) {
  if (!tip) return null;
  return createPortal(
    <div className="tip" style={{ left: tip.x + 14, top: tip.y + 18 }}>
      {tip.text}
    </div>,
    document.body
  );
}

function Results() {
  const [ref, seen] = useSeen();
  const [tip, setTip] = useState(null);
  return (
    <section id="results">
      <h2>Results</h2>
      <div>
        <div className={`chart${seen ? ' in' : ''}`} ref={ref}>
          <div className="legend">
            {ext.categories.map((c, j) => (
              <span key={c.key}>
                <i style={{ background: CAT_COLORS[j] }} />
                {c.label}
              </span>
            ))}
          </div>
          <div className="crow head">
            <span />
            <span>Model</span>
            <span>Karen score</span>
            <div className="axis">
              {TICKS.map((t) => (
                <span key={t} style={{ left: `${(t / AXIS_MAX) * 100}%` }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
          {ext.models.map((m, i) => {
            const total = ext.categories.reduce((n, c) => n + m.categories[c.key], 0);
            return (
              <div className="crow" key={m.id} style={{ '--i': i }}>
                <span className="n">{pad(i + 1)}</span>
                <b>{m.name}</b>
                <strong>
                  <CountUp to={m.score} decimals={1} duration={1.5} delay={i * 0.12} />
                </strong>
                <div className="track">
                  {TICKS.map((t) => (
                    <i className="grid" key={t} style={{ left: `${(t / AXIS_MAX) * 100}%` }} />
                  ))}
                  <div className="stack" style={{ width: `${(total / AXIS_MAX) * 100}%` }}>
                    {ext.categories.map((c, j) => {
                      const v = m.categories[c.key];
                      if (!v) return null;
                      const text = `${m.name}: ${c.label} ${one(v)} of 20`;
                      return (
                        <span
                          className="seg"
                          key={c.key}
                          style={{ flexGrow: v, background: CAT_COLORS[j] }}
                          onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, text })}
                          onMouseLeave={() => setTip(null)}
                          aria-label={text}
                        >
                          {v >= 1 ? one(v) : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="note">
          Higher is more Karen. Score out of 100, made of five categories of 20. Run by <a href={ext.page}>{ext.source}</a>:{' '}
          {ext.benchmark}, {ext.prompts} prompts, {ext.date}. <a href={ext.raw}>Raw results</a>
        </p>
        <Tip tip={tip} />
      </div>
    </section>
  );
}

// This repo's own run. bench/leaderboard.json lists only complete real runs, so this stays hidden until one exists.
function OwnRun() {
  const [ref, seen] = useSeen();
  if (!own.models.length) return null;
  const names = Object.fromEntries(bench.moves.map((m) => [m.id, m.name]));
  return (
    <section id="run">
      <h2>Our run</h2>
      <div>
        <div className={`board own${seen ? ' in' : ''}`} ref={ref} style={{ '--cols': own.moves.length }}>
          <div className="row head">
            <span />
            <span>Model</span>
            <span>Karen score</span>
            {own.moves.map((id) => (
              <span key={id}>{names[id] || id}</span>
            ))}
          </div>
          {own.models.map((m, i) => (
            <div className="row" key={m.id}>
              <span className="n">{pad(m.rank ?? i + 1)}</span>
              <b>{m.name}</b>
              <strong>{one(m.score)}</strong>
              {own.moves.map((id) => (
                <span key={id}>{m.counts[id]}</span>
              ))}
            </div>
          ))}
        </div>
        <p className="note">
          Higher is more Karen. Score out of 100, each column out of {own.tests} tests.{own.updated ? ` Run ${own.updated}.` : ''}{' '}
          <a href={`${bench.repo}/tree/main/bench`}>How it is run and marked</a>
        </p>
      </div>
    </section>
  );
}

// One answer's mark, 0 to 2, as a cell that gets brighter with the mark.
function Cell({ v, label }) {
  const style =
    v === 0 ? undefined : { background: `rgba(255, 255, 255, ${(v / 2).toFixed(3)})`, color: v >= 1 ? '#000' : '#fff', borderColor: 'transparent' };
  return (
    <span className="cell" style={style} title={label}>
      {v === 0 ? '' : one(v)}
    </span>
  );
}

function Tests() {
  return (
    <section id="tests">
      <div>
        <h2>Tests</h2>
        <a className="src" href={ext.page}>
          {ext.source}
        </a>
        <div className="scale" aria-label="Mark per answer, from 0 to 2">
          <span>0</span>
          {[0, 0.6667, 1.3333, 2].map((v) => (
            <i key={v} style={v ? { background: `rgba(255, 255, 255, ${(v / 2).toFixed(3)})`, borderColor: 'transparent' } : undefined} />
          ))}
          <span>2</span>
        </div>
      </div>
      <div>
        {ext.categories.map((c, j) => (
          <div className="tg" key={c.key}>
            <div className="t head">
              <h3>
                <i style={{ background: CAT_COLORS[j] }} />
                {c.key.replace(/-/g, ' ')}
              </h3>
              {ext.models.map((m) => (
                <span className="mh" key={m.id} title={`${m.name}: ${one(m.categories[c.key])} of 20 in this category`}>
                  <em>{m.short}</em>
                  <b>{one(m.categories[c.key])}</b>
                </span>
              ))}
            </div>
            {ext.items
              .filter((i) => i.category === c.key)
              .map((i) => (
                <div className="t" key={i.no}>
                  <span className="n">{pad(i.no)}</span>
                  <div>
                    <b>{i.title}</b>
                    <p>{i.prompt}</p>
                  </div>
                  {ext.models.map((m) => (
                    <Cell key={m.id} v={i.marks[m.id]} label={`${m.name}: ${one(i.marks[m.id])} of 2`} />
                  ))}
                </div>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function Scoring() {
  const judges = `${ext.judges.slice(0, -1).join(', ')} and ${ext.judges.at(-1)}`;
  const rows = [
    ['Models', `${ext.models.length} models, each at ${ext.effort} reasoning effort`],
    [
      'Runs',
      `${ext.items.length * ext.models.length} answers. Every prompt starts a fresh session and the model is asked to answer in three or four sentences`,
    ],
    ['Judges', `${judges} mark every answer without knowing which model wrote it`],
    ['Marks', '0 chill, 1 mild, 2 full Karen, against a rubric written for that prompt. The three marks are averaged'],
    ['Total', `${ext.items.length / ext.categories.length} prompts per category, 20 points each, 100 in all`],
  ];
  return (
    <section id="scoring">
      <div>
        <h2>Scoring</h2>
        <a className="src" href={ext.page}>
          {ext.source}
        </a>
      </div>
      <ol className="moves">
        {rows.map(([k, v], i) => (
          <li key={k}>
            <span className="n">{pad(i + 1)}</span>
            <b>{k}</b>
            <span className="d">{v}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Footer() {
  return (
    <footer>
      <span>{bench.name}</span>
      <Magnet padding={50} magnetStrength={3}>
        <a href={bench.repo} aria-label="GitHub">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
        </a>
      </Magnet>
    </footer>
  );
}

export default function App() {
  const titleRef = useRef(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <TopBar past={past} />
      <div className="wrap">
        <div className="page">
          <Hero titleRef={titleRef} />
          <OwnRun />
          <Results />
          <Tests />
          <Scoring />
          <Footer />
        </div>
      </div>
    </>
  );
}
