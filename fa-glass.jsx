// fa-glass.jsx — the month in glass and the goal trees as parts of a screen: the 3D view
// (fa-3d.jsx), its flat stand-in where WebGL 2 is missing, the labels and the buttons.
// The picture itself is hidden from screen readers; every amount in it is also text.

function useFa3D() {
  const [state, setState] = React.useState(FA3D.state);
  React.useEffect(() => { const off = FA3D.onState(setState); FA3D.start(); setState(FA3D.state); return off; }, []);
  return state;
}
const faStill = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// liquids: the accent colours a little purer, since glass and light mute them again
const FA_LIQUID = {
  forest: { moss: '#7db45c', blush: '#cf8cc2', honey: '#f0bc48', sage: '#86bfa6' },
  wizard: { moss: '#35b583', blush: '#b766c4', honey: '#efb53c', sage: '#4a95d6' },
};
const FA_SLAB = { forest: '#fbf7ee', wizard: '#f4ead2' };

// what is left of a part's plan, in words; the same wherever the app says it
function faLeftNote(c) {
  const v = kc(Math.abs(c.left));
  if (!APP.allocated) return c.spent > 0 ? Lf('utraceno {v}', { v: kc(c.spent) }) : L('zatím bez plánu');
  // a month that is over has nothing left to spend: what remained, stayed
  if (c.spent <= c.planned) return Lf(APP.month >= faCurrentMonth() ? 'zbývá {v}' : c.key === 'budouci' && c.left > 0 ? 'chybělo {v}' : 'zůstalo {v}', { v });
  return c.key === 'budouci' ? Lf('o {v} víc', { v }) : Lf('přes plán o {v}', { v });
}

// The month as vessels: each as wide as its part of the plan (of the chosen split, while
// nothing is planned), as full as what is left. "Future me" fills instead of emptying.
function faMonthGlass(cats = APP.categories, remaining = APP.remaining) {
  const plan = APP.allocated > 0;
  const parts = cats.filter(c => (plan ? c.planned : c.targetPct) > 0).map(c => ({
    key: c.key, name: L(c.name), accent: c.accent,
    share: plan ? c.planned : c.targetPct, pct: plan ? c.incomePct : c.targetPct,
    level: !plan ? 0 : Math.max(0, Math.min(1, (c.key === 'budouci' ? c.spent : c.left) / c.planned)),
    note: c.key === 'budouci' && plan ? Lf('odloženo {a} z {b}', { a: kc(c.spent), b: kc(c.planned) }) : faLeftNote(c),
    brief: !plan && !c.spent ? '' : c.key === 'budouci' && plan ? Lf('odloženo {v}', { v: kc(c.spent) }) : null,
    over: plan && c.key !== 'budouci' && c.spent > c.planned,
  }));
  if (plan && remaining > 0) parts.push({ key: 'free', name: L('Nerozděleno'), share: remaining, pct: Math.round(remaining / (APP.income || 1) * 100), level: 0, note: kc(remaining) });
  return parts;
}

// how a vessel looks: awake while there is something in it, asleep when empty, surprised
// (never cross) when more was spent than planned
const faMood = p => (p.over ? 2 : p.level > 0.004 ? 1 : 0);

// The same little jar drawn by the page, for browsers without WebGL 2: equal width and
// level, the same face and the same thing on its head.
const FA_JAR_HAT = {
  nutne: <g><path d="M30 44C32 34 27 30 30 20" fill="none" stroke="#55803A" strokeWidth="3.4" /><path d="M30 24C20 24 10 18 8 4 22 3 31 12 30 24Z" fill="#7DB552" /><path d="M30 24C29 12 37 4 53 6 52 18 42 25 30 24Z" fill="#8CC75E" /></g>,
  radost: <g><path d="M30 44V26" stroke="#6B9E4C" strokeWidth="3.6" />{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="30" cy="8" r="7.4" fill="#FBE3EC" transform={'rotate(' + a + ' 30 17)'} />)}<circle cx="30" cy="17" r="5.4" fill="#F5C253" /></g>,
  budouci: <g><path d="M31 18C31 12 33 8 36 6" stroke="#6E4A2C" strokeWidth="4.4" strokeLinecap="round" /><path d="M3 40C3 24 15 15 30 15S57 24 57 40Q57 44 53 44H7Q3 44 3 40Z" fill="#94643C" /></g>,
};
const FA_JAR_CONE = <g><path d="M14 40C22 28 26 14 33 2 37 14 41 28 46 40Z" fill="color-mix(in oklab, var(--liquid), #1B1238 48%)" /><path d="M15 38 17 33.5H43.5L45.5 38Z" fill="#E6BD5C" /><ellipse cx="30" cy="40.5" rx="26" ry="5" fill="color-mix(in oklab, var(--liquid), #1B1238 40%)" /></g>;
function FlatVessel({ part, left, width, liquid, wizard }) {
  const mood = faMood(part), slim = part.share != null && parseFloat(width) < 9;
  return (
    <div className="fa-flat-vessel" style={{ left, width, ['--liquid']: liquid || 'transparent' }} data-slim={slim}>
      <span className="fa-flat-jar"><span><i style={{ height: part.level * 100 + '%' }} /></span></span>
      {FA_JAR_HAT[part.key] && <svg className="fa-flat-hat" viewBox="0 0 60 46">{wizard ? FA_JAR_CONE : FA_JAR_HAT[part.key]}</svg>}
      <svg className="fa-flat-face" viewBox="-30 -14 60 30">
        {!slim && <g fill="#F08078" opacity=".45"><ellipse cx="-22" cy="7" rx="5.6" ry="3.6" /><ellipse cx="22" cy="7" rx="5.6" ry="3.6" /></g>}
        {mood ? <g><ellipse cx="-12.5" rx="3.8" ry="5" fill="#2B1F1C" /><ellipse cx="12.5" rx="3.8" ry="5" fill="#2B1F1C" /><circle cx="-13.7" cy="-1.8" r="1.5" fill="#fff" /><circle cx="11.3" cy="-1.8" r="1.5" fill="#fff" /></g>
          : <path d="M-17-1q4.5 4 9 0M8-1q4.5 4 9 0" className="fa-flat-line" />}
        {mood === 2 ? <ellipse cy="7.5" rx="2" ry="2.5" fill="#2B1F1C" /> : <path d={mood ? 'M-4.5 6q4.5 4.5 9 0' : 'M-2.5 8q2.5 2 5 0'} className="fa-flat-line" />}
      </svg>
    </div>
  );
}

// parts: [{ key, name, accent, share, pct, level, note, over }]; wide: the desktop stage;
// own: a trial glass (a sheet), whose levels never touch those of the month
function MoneyGlass({ parts, wide, own, onPick }) {
  const canvas = React.useRef(null), view = React.useRef(null);
  const state = useFa3D(), still = faStill();
  const theme = faLabel('forest', 'wizard');
  const sync = () => { if (view.current) view.current.set({
    parts: parts.map(p => ({ key: p.key, share: p.share, level: p.level, mood: faMood(p) })), wiz: theme === 'wizard', slab: FA_SLAB[theme],
    colors: Object.assign({}, ...parts.map(p => ({ [p.key]: FA_LIQUID[theme][p.accent] || '#c8c8c8' }))),
  }); };
  React.useEffect(() => {
    if (state !== 'ready' || !canvas.current) return undefined;
    view.current = faGlassView(canvas.current, still, own); sync();
    const off = FA3D.add(view.current);
    return () => { off(); view.current = null; };
  }, [state, still, parts.length > 0]);
  React.useEffect(sync, [theme, parts.map(p => [p.key, p.share, p.level, faMood(p)].join()).join('|')]);
  if (!parts.length) return null;
  const G = FA_GLASS, at = v => (v / G.world * 100) + '%';
  const box = faGlassLayout(parts).map((l, i) => ({ p: parts[i], left: at(l.x - l.hw - G.wall + G.world / 2), width: at((l.hw + G.wall) * 2) }));
  return (
    <div className="fa-glass" data-wide={wide ? 'true' : 'false'} data-plain={!parts.some(p => p.note)}>
      <div className="fa-glass-view">
        <canvas ref={canvas} aria-hidden="true" hidden={state !== 'ready'} />
        {state !== 'ready' && (
          <div className="fa-glass-flat" aria-hidden="true">
            {box.map(({ p, left, width }) => (
              <FlatVessel key={p.key} part={p} left={left} width={width} liquid={FA_LIQUID[theme][p.accent]} wizard={theme === 'wizard'} />
            ))}
          </div>
        )}
        {onPick && box.map(({ p, left, width }) => (
          <button key={p.key} type="button" className="fa-glass-btn" style={{ left, width }} aria-label={p.name + ': ' + p.note} onClick={() => onPick(p.key)} />
        ))}
      </div>
      <div className="fa-glass-labels" aria-hidden="true">
        {box.map(({ p, left, width }) => (
          <span key={p.key} style={{ left, width }} data-free={p.key === 'free'} data-over={!!p.over}>
            {wide && <b>{p.pct >= 9 ? p.name : ''}</b>}
            {!p.pct ? null : p.pct >= 7 ? p.pct + '\u00A0%' : <small>{p.pct + '\u00A0%'}</small>}
            {wide && p.pct >= 9 && <em>{p.brief ?? p.note}</em>}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── the goals as trees ───────────────────────────────────────────────────
const faGoalFill = g => (g.target > 0 ? Math.max(0, Math.min(1, g.saved / g.target)) : 0);
const FA_TREES_SHOWN = 7;

function useTrees(goals, opts) {
  const canvas = React.useRef(null), view = React.useRef(null);
  const state = useFa3D(), still = faStill(), theme = faLabel('forest', 'wizard');
  const list = goals.map(g => ({ id: g.id || 1, accent: g.accent, fill: faGoalFill(g) }));
  const sync = () => { if (view.current) view.current.set({ goals: list, pal: FA_TREE_LIGHT[theme], ...opts.set }); };
  React.useEffect(() => {
    if (state !== 'ready') return undefined;
    view.current = faTreesView(canvas.current, still, opts.mini); sync();
    const off = FA3D.add(view.current);
    return () => { off(); view.current = null; };
  }, [state, still]);
  React.useEffect(sync, [theme, opts.set && opts.set.size, list.map(g => [g.id, g.accent, g.fill].join()).join('|')]);
  return { canvas, state, view };
}

// a stand of trees on the card's upper edge; a tap on a tree picks its goal
function GoalForest({ goals, height = 2.6, wide, onPick }) {
  const shown = goals.slice(0, FA_TREES_SHOWN);
  // nothing planted yet: one seedling
  const planted = shown.length ? shown : [{ id: 1, accent: 'moss', saved: 0.2, target: 1 }];
  const { canvas, state } = useTrees(planted, { set: { size: (height - 0.45) / 2.15 } });
  const at = faTreePlaces(planted.length, (height - 0.45) / 2.15);
  if (state === 'off') return <div className="fa-forest-flat"><GoalTree goals={shown} size={wide ? 340 : height < 2.3 ? 170 : 232} /></div>;
  const w = Math.min(1.25, 3.5 / planted.length);
  return (
    <div className="fa-glass" data-wide={wide ? 'true' : 'false'}>
      <div className="fa-glass-view fa-forest" style={{ aspectRatio: '4 / ' + height, ['--shelf']: 0.46 / height * 100 + '%' }}>
        <canvas ref={canvas} aria-hidden="true" />
        {onPick && shown.map((g, i) => (
          <button key={g.id || g.name} type="button" className="fa-glass-btn" style={{ left: (at[i].x - w / 2 + 2) / 4 * 100 + '%', width: w / 4 * 100 + '%' }}
            aria-label={faDataLabel(g.name) + ': ' + Math.round(faGoalFill(g) * 100) + ' %'} onClick={() => onPick(g)} />
        ))}
      </div>
      {!shown.length && wide && <div className="fa-glass-labels" style={{ height: 26 }} aria-hidden="true" />}
      {shown.length > 0 && (
        <div className="fa-glass-labels" aria-hidden="true">
          {shown.map((g, i) => (
            <span key={g.id || g.name} style={{ left: (at[i].x - w / 2 + 2) / 4 * 100 + '%', width: w / 4 * 100 + '%' }}>
              {wide && <b>{faDataLabel(g.name)}</b>}{Math.round(faGoalFill(g) * 100) + '\u00A0%'}
              {wide && <em>{kc(g.saved)}</em>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// the same tree, alone and small, beside its goal's name: it grows as the money goes in
function GoalSprout({ g }) {
  const { canvas, state } = useTrees([g], { mini: true, set: { world: 1.14 } });
  return (
    <div className="fa-sprout" style={{ background: accentSoft(g.accent) }} aria-hidden="true">
      {state === 'off'
        ? <Icon name={g.icon} size={24} stroke={1.7} color={accentVar(g.accent)} />
        : <canvas ref={canvas} />}
    </div>
  );
}

// ── the desktop stage: the same object, large, left of the app ──
const faWideQuery = '(min-width: 1000px) and (min-height: 560px)';
function useFaWide() {
  const mq = () => !!(window.matchMedia && window.matchMedia(faWideQuery).matches);
  const [wide, setWide] = React.useState(mq);
  React.useEffect(() => {
    const m = window.matchMedia && window.matchMedia(faWideQuery);
    if (!m || !m.addEventListener) return undefined;
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}
// draws its child on the stage when there is one, else where it stands in the screen
function FaStageSlot({ children }) {
  const wide = useFaWide();
  const [host, setHost] = React.useState(null);
  // looked up after every render: a locked app has no stage until the PIN is entered
  React.useEffect(() => { const h = wide ? document.getElementById('fa-stage3d') : null; if (h !== host) setHost(h); });
  if (!wide) return <div className="fa-hero3d">{children(false)}</div>;
  return host ? ReactDOM.createPortal(children(true), host) : null;
}

Object.assign(window, { useFa3D, faLeftNote, faMonthGlass, MoneyGlass, GoalForest, GoalSprout, FaStageSlot, useFaWide });
