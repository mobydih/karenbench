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
import Try from './Try.jsx';

const pad = (n) => String(n).padStart(2, '0');
const one = (n) => Number(n).toFixed(1);
// The post that asked for this benchmark. Text, author and time as read from X on 2026-11-28.
const POST = {
  url: 'https://x.com/elonmusk/status/2126787897961648383',
  name: 'Elon Musk',
  handle: 'elonmusk',
  avatar: '/elon.jpg',
  text: 'Someone should make “KarenBench” for AI/SI. How much of a Karen is any given super intelligence? Something we should probably measure.',
  at: '2026-11-28T21:18:43.000Z',
};
// Shown the way X shows it: the reader's own local time.
const postTime = (iso) => {
  const d = new Date(iso);
  return `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
};
// Where the coin trades: its pump.fun page, and DexScreener's link for its PumpSwap pair (from DexScreener's API, 2026-11-28).
const BUY_URL = `https://pump.fun/coin/${bench.ca}`;
const CHART_URL = 'https://dexscreener.com/solana/bbf3mmgk9mmn1yqrcnuhqlcbdpnq6k1jjetdwpajnhvm';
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
          <a href="#try">Ask</a>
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
        <span className="ca-full">
          <DecryptedText
            text={bench.ca}
            animateOn="view"
            sequential
            revealDirection="start"
            speed={26}
            characters={BASE58}
          />
        </span>
        <span className="ca-short" aria-hidden="true">{`${bench.ca.slice(0, 4)}…${bench.ca.slice(-4)}`}</span>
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
    </header>
  );
}

// The post that asked for this benchmark, in its own section right under the name.
function Origin() {
  return (
    <section id="origin">
      <h2>Origin</h2>
      <div>
        <Post />
      </div>
    </section>
  );
}

// The post that asked for this benchmark, drawn as an X post. It is the first message in the chat.
function Post() {
  return (
    <a className="post" href={POST.url} target="_blank" rel="noreferrer">
      <span className="who">
        <img src={POST.avatar} alt="" width="48" height="48" />
        <span>
          <b>
            {POST.name}
            <svg className="tick" viewBox="0 0 22 22" fill="currentColor" aria-label="Verified account">
              <path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z" />
            </svg>
          </b>
          <em>@{POST.handle}</em>
        </span>
        <svg className="x" viewBox="0 0 24 24" fill="currentColor" aria-label="X">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </span>
      <BlurText text={POST.text} className="q" delay={45} stepDuration={0.4} direction="bottom" trigger="load" />
      <time dateTime={POST.at}>{postTime(POST.at)}</time>
    </a>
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
                          className={`seg${v < 2.5 ? " sm" : ""}`}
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
const shade = (v) => (v === 0 ? undefined : { background: `rgba(255, 255, 255, ${(v / 2).toFixed(3)})`, color: v >= 1 ? '#000' : '#fff', borderColor: 'transparent' });

function Cell({ v, label }) {
  return (
    <span className="cell" style={shade(v)} title={label}>
      {v === 0 ? '' : one(v)}
    </span>
  );
}

// Model answers are light markdown: bold, inline code, links and the odd code block.
function inline(text, key) {
  const out = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)/g;
  let last = 0;
  let m;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] != null) out.push(<b key={`${key}-${k++}`}>{m[1]}</b>);
    else if (m[2] != null) out.push(<code key={`${key}-${k++}`}>{m[2]}</code>);
    else out.push(m[3]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Rich({ text }) {
  return text.split(/```[a-z]*\n?/).map((part, i) =>
    i % 2 ? (
      <pre key={i}>{part.trim()}</pre>
    ) : (
      part
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p, j) => <p key={`${i}-${j}`}>{inline(p.trim(), `${i}-${j}`)}</p>)
    )
  );
}

function Answers({ no, data }) {
  if (!data) return <div className="ans" />;
  return (
    <div className="ans">
      {ext.models.map((m) => {
        const a = data.answers[no][m.id];
        const item = ext.items.find((i) => i.no === no);
        return (
          <div className="a" key={m.id}>
            <div className="ah">
              <b>{m.name}</b>
              <Cell v={item.marks[m.id]} label={`${m.name}: ${one(item.marks[m.id])} of 2`} />
            </div>
            <div className="at">
              <Rich text={a.text} />
            </div>
            <ul className="aj">
              {a.judges.map(([score, why], k) => (
                <li key={k}>
                  <span>{data.judges[k]}</span>
                  <b>{score}</b>
                  <span>{why}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function Tests() {
  const [open, setOpen] = useState(() => new Set());
  const [data, setData] = useState(null);
  const [tip, setTip] = useState(null);
  const loading = useRef(null);
  const load = () => {
    if (!loading.current) loading.current = import('../bench/external/porkicoder-karenbench-50-answers.json').then((m) => setData(m.default));
  };
  const toggle = (no) => {
    load();
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(no)) next.delete(no);
      else next.add(no);
      return next;
    });
  };
  const jump = (no) => {
    load();
    setTip(null);
    setOpen((prev) => new Set(prev).add(no));
    requestAnimationFrame(() => document.getElementById(`p${no}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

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
            <i key={v} style={shade(v)} />
          ))}
          <span>2</span>
        </div>
      </div>
      <div>
        <div className="map">
          <div className="mrow mhead">
            <span />
            {ext.categories.map((c, j) => (
              <span className="mcat" key={c.key}>
                <i style={{ background: CAT_COLORS[j] }} />
                {c.label}
              </span>
            ))}
          </div>
          {ext.models.map((m) => (
            <div className="mrow" key={m.id}>
              <span className="mname">{m.short}</span>
              {ext.categories.map((c) => (
                <span className="mgrp" key={c.key}>
                  {ext.items
                    .filter((i) => i.category === c.key)
                    .map((i) => {
                      const text = `${pad(i.no)} ${i.title} · ${m.name}: ${one(i.marks[m.id])}`;
                      return (
                        <button
                          type="button"
                          className="mc"
                          key={i.no}
                          style={shade(i.marks[m.id])}
                          aria-label={text}
                          onClick={() => jump(i.no)}
                          onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, text })}
                          onMouseLeave={() => setTip(null)}
                        />
                      );
                    })}
                </span>
              ))}
            </div>
          ))}
        </div>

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
              <span />
            </div>
            {ext.items
              .filter((i) => i.category === c.key)
              .map((i) => {
                const isOpen = open.has(i.no);
                return (
                  <div className={`tw${isOpen ? ' open' : ''}`} key={i.no} id={`p${i.no}`}>
                    <div
                      className="t"
                      role="button"
                      tabIndex={0}
                      aria-expanded={isOpen}
                      onClick={() => toggle(i.no)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggle(i.no);
                        }
                      }}
                    >
                      <span className="n">{pad(i.no)}</span>
                      <div>
                        <b>{i.title}</b>
                        <p>{i.prompt}</p>
                      </div>
                      {ext.models.map((m) => (
                        <Cell key={m.id} v={i.marks[m.id]} label={`${m.name}: ${one(i.marks[m.id])} of 2`} />
                      ))}
                      <span className="tog" aria-hidden="true">
                        {isOpen ? '−' : '+'}
                      </span>
                    </div>
                    {isOpen && <Answers no={i.no} data={data} />}
                  </div>
                );
              })}
          </div>
        ))}
        <Tip tip={tip} />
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
      <span className="foot-name">{bench.name}</span>
      <CopyAddress />
      <a className="coin-link" href={BUY_URL} target="_blank" rel="noreferrer" title="Buy on pump.fun" aria-label="Buy on pump.fun">
        <img src="/pump.png" alt="" width="96" height="96" />
      </a>
      <a className="coin-link" href={CHART_URL} target="_blank" rel="noreferrer" title="Chart on DexScreener" aria-label="Chart on DexScreener">
        <img src="/dexscreener.jpg" alt="" width="180" height="180" />
      </a>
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
          <Origin />
          <Try />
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
