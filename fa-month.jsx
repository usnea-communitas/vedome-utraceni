// fa-month.jsx — the turn of the month: what its numbers say, closing it in the
// Reflection, a line kept for the next month, and the year as rings of a tree.
// Closing locks nothing: it is a day written into the month's reflection
// ({ answers, note, closed } in fa.reflexe), and a closed month becomes a ring.

const { useState: useMo } = React;

// the month's name inside a sentence: lower-case, except in English
function faMonthWord(key) {
  const s = faMonthName(faMonthParts(key).m);
  return getFaLang() === 'en' ? s : s.toLocaleLowerCase(getFaLocale());
}
const faLastDay = month => { const p = faMonthParts(month); return month + '-' + faPad2(new Date(p.y, p.m, 0).getDate()); };

// The month that waits to be closed on a given day: the current one in its last three
// days, the previous one in the first ten days of the next. Only a month with
// something written into it, and only while it is open; else null.
function faClosable(today, reflexe, expenses, deposits) {
  const current = today.slice(0, 7), day = +today.slice(8, 10);
  const open = m => !(reflexe[m] && reflexe[m].closed)
    && (faList(expenses).some(e => faExpenseMonth(e) === m) || faList(deposits).some(d => d && String(d.day).slice(0, 7) === m));
  if (day <= 10 && open(faAddMonths(current, -1))) return faAddMonths(current, -1);
  return day >= +faLastDay(current).slice(8) - 2 && open(current) ? current : null;
}
const faClosableNow = expenses => (FA_IN_WORKSHOP ? null : faClosable(faTodayIso(), loadFaReflexe(), expenses, loadFaDeposits()));
// a month can be closed once it is over, or in its last three days
function faCanClose(month, today) { return month < today.slice(0, 7) || (month === today.slice(0, 7) && today >= faAddDays(faLastDay(month), -2)); }
function faAddDays(iso, n) {
  const p = iso.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + n);
  return faMonthKey(d) + '-' + faPad2(d.getDate());
}

function faNoteMonth(month, patch) {
  const all = loadFaReflexe();
  all[month] = { answers: {}, ...all[month], ...patch };
  Object.keys(patch).forEach(k => { if (patch[k] == null || patch[k] === '') delete all[month][k]; });
  saveFaReflexe(all);
}

// ── what the numbers say ────────────────────────────────────────────────
// Facts first, then one suggestion that follows from them. Nothing here grades the
// person. months: [{ income, planned, spent (by part), list (the month's expenses) }],
// the month itself and the one before it (null when it has nothing in it).
function faMonthFacts(now, before) {
  const facts = [], joy = {};
  now.list.forEach(e => { if (e.cat !== 'radost') return; const k = faDataLabel(e.name); joy[k] = joy[k] || { name: k, sum: 0, n: 0 }; joy[k].sum += +e.amount || 0; joy[k].n += 1; });
  const top = Object.values(joy).sort((a, b) => b.sum - a.sum)[0];
  const often = Object.values(joy).filter(x => x.n >= 4).sort((a, b) => b.n - a.n)[0];
  if (now.spent.budouci > 0 && now.income > 0) facts.push(Lf('Budoucí já dostalo {v}, tedy {p} % příjmu.', { v: kc(now.spent.budouci), p: Math.round(now.spent.budouci / now.income * 100) }));
  if (top) facts.push(top.n > 1 ? Lf('Z Radosti šlo nejvíc sem: {n}, {k}× a dohromady {v}.', { n: top.name, k: top.n, v: kc(top.sum) }) : Lf('Z Radosti šlo nejvíc sem: {n}, {v}.', { n: top.name, v: kc(top.sum) }));
  if (before) {
    const d = now.spent.nutne + now.spent.radost - before.spent.nutne - before.spent.radost;
    facts.push(Math.abs(d) < 100 ? L('Utratilo se skoro přesně tolik co měsíc předtím.') : d > 0 ? Lf('Utratilo se o {v} víc než měsíc předtím.', { v: kc(d) }) : Lf('Utratilo se o {v} míň než měsíc předtím.', { v: kc(-d) }));
  }
  const over = (m, k) => (m && m.planned[k] > 0 ? m.spent[k] - m.planned[k] : 0);
  const name = k => L(APP.categories.find(c => c.key === k).name);
  const twice = ['nutne', 'radost'].find(k => over(now, k) > 0 && over(before, k) > 0);
  const once = ['nutne', 'radost'].find(k => over(now, k) > 0);
  const missing = now.planned.budouci - now.spent.budouci;
  let tip;
  if (twice) tip = Lf('{n}: podruhé za sebou přes plán. Možná je ta nádoba jen moc malá. Zkus jí v Plánu přidat {v} a ubrat jinde.', { n: name(twice), v: kc(Math.min(over(now, twice), over(before, twice))) });
  else if (!now.spent.budouci && now.income > 0) tip = Lf('Zkus jedinou změnu: hned po výplatě odlož {v}. Je to desetina příjmu a zbytek se jí přizpůsobí.', { v: kc(Math.round(now.income / 1000) * 100) });
  else if (once) tip = Lf('{n}: přes plán o {v}. Jednou se to stane. Příště můžeš během měsíce přelít z jiné nádoby.', { n: name(once), v: kc(over(now, once)) });
  else if (missing > 0) tip = Lf('Budoucímu já chybělo do plánu {v}. Když je pošleš první den po výplatě, nebudou mít kam utéct.', { v: kc(missing) });
  else if (often) tip = Lf('{n} se opakuje: {k}× za {v}. Pokud to stojí za to, dej tomu v plánu vlastní řádek.', { n: often.name, k: often.n, v: kc(often.sum) });
  else tip = L('Měsíc se vešel do plánu. Nech ho tak, jak je, a dopřej si jednu radost, na kterou se těšíš.');
  return { facts, tip };
}
// the same shape for any month, from the stores
function faMonthNumbers(month, expenses) {
  const list = faList(expenses).filter(e => faExpenseMonth(e) === month), moved = faDepositsIn(month), plan = faPlanFor(month);
  if (!list.length && !moved.length) return null;
  const sum = (l, k) => l.reduce((s, x) => s + (k && x.cat !== k ? 0 : +x.amount || 0), 0);
  const by = f => ({ nutne: f('nutne'), radost: f('radost'), budouci: f('budouci') });
  const spent = by(k => sum(list, k));
  spent.budouci = Math.max(0, spent.budouci + sum(moved));
  return { month, list, income: faPlanIncome(plan), planned: by(k => sum(plan.items[k])), spent };
}

// ── the Overview's invitation, and the line from the month before ───────
function MonthTurn({ expenses, go }) {
  const [, redraw] = useMo(0);
  const today = faTodayIso(), wait = faClosableNow(expenses);
  const reflexe = loadFaReflexe(), prev = faAddMonths(today.slice(0, 7), -1), last = reflexe[prev];
  if (wait) return (
    <Card pad={16} className="fa-turn">
      <RingMark />
      <div>
        <h2 className="fa-cardtitle">{wait < today.slice(0, 7) ? Lf('{m} je za tebou.', { m: faMonthName(faMonthParts(wait).m) }) : Lf('{m} se chýlí ke konci.', { m: faMonthName(faMonthParts(wait).m) })}</h2>
        <p>{L('Ohlédni se za ním, napiš si vzkaz na příště a přibude ti letokruh.')}</p>
        <button type="button" className="fa-cta fa-cta-solid" onClick={() => go('reflexe', wait)}>{Lf('Zavřít {m}', { m: faMonthWord(wait) })}</button>
      </div>
    </Card>
  );
  if (!last || !last.note || last.read) return null;
  return <MonthLetter month={prev} note={last.note} onClose={() => { faNoteMonth(prev, { read: true }); redraw(n => n + 1); }} />;
}

// the line written at the last closing, as a slip of paper
function MonthLetter({ month, note, onClose }) {
  return (
    <figure className="fa-letter">
      <figcaption>{Lf('Vzkaz od tebe: {m}', { m: faMonthWord(month) })}</figcaption>
      <blockquote>{note}</blockquote>
      {APP.user && <span className="fa-letter-sign">{APP.user}</span>}
      {onClose && <button type="button" className="fa-letter-x" onClick={onClose} aria-label={L('Schovat vzkaz')}><Icon name="close" size={16} stroke={2} /></button>}
    </figure>
  );
}

// ── closing the month, at the end of the Reflection ─────────────────────
function MonthClose({ month, expenses, done, band, onChange, onGoal }) {
  const saved = loadFaReflexe()[month] || {};
  const [note, setNote] = useMo(saved.note || '');
  const [left, setLeft] = useMo(null); // the amount being put aside, as typed
  const [goal, setGoal] = useMo(null);
  const today = faTodayIso(), can = !FA_IN_WORKSHOP && faCanClose(month, today);
  const now = faMonthNumbers(month, expenses);
  const goals = FA_IN_WORKSHOP ? [] : loadFaGoals().filter(g => !g.done && +g.target > (+g.saved || 0));
  // by what was written down: the income minus everything spent and put aside
  const rest = now ? now.income - now.spent.nutne - now.spent.radost - now.spent.budouci : 0;
  const amount = Math.min(faAmount(left == null ? String(Math.max(rest, 0)) : left), Math.max(rest, 0));
  const keep = () => { if ((saved.note || '') !== note.trim()) { faNoteMonth(month, { note: note.trim(), read: null }); onChange(); } };
  const close = () => { faNoteMonth(month, { note: note.trim(), closed: today }); onChange(true); };
  const send = () => { if (goal == null || !(amount > 0)) return; onGoal(goal, amount, today < faLastDay(month) ? today : faLastDay(month)); setGoal(null); setLeft(null); };
  return (
    <Card className="fa-close" style={{ marginBottom: 22 }}>
      <label className="fa-close-h" htmlFor="fa-close-note">{L('Co si chceš pamatovat na příště?')}</label>
      <textarea id="fa-close-note" className="fa-input" rows={2} maxLength={180} value={note} placeholder={L('třeba: kolo má přednost před rozvozem')}
        onChange={e => setNote(e.target.value)} onBlur={keep} />
      <p className="fa-close-sub">{L('Další měsíc ti vzkaz přistane na Přehledu.')}</p>
      {can && rest >= 100 && goals.length > 0 && (
        <div className="fa-close-rest">
          <h3 className="fa-close-h">{Lf('Podle zápisů zůstalo {v}. Pošleš něco do cíle?', { v: kc(rest) })}</h3>
          <div className="fa-chips" role="group" aria-label={L('Cíle')}>
            {goals.map(g => <button type="button" key={g.id} className="fa-chipbtn" data-acc={goal === g.id} aria-pressed={goal === g.id} onClick={() => setGoal(goal === g.id ? null : g.id)}>{faDataLabel(g.name)}</button>)}
          </div>
          {goal != null && (
            <div className="fa-close-send">
              <input className="fa-input" type="text" inputMode="decimal" aria-label={L('Částka v Kč')} value={left == null ? fmt(rest) : left} onFocus={e => e.target.select()} onChange={e => setLeft(e.target.value)} />
              <button type="button" className="fa-ghostbtn" disabled={!(amount > 0)} onClick={send}>{Lf('Vložit {v}', { v: kc(amount) })}</button>
            </div>
          )}
        </div>
      )}
      {saved.closed ? (
        <div className="fa-close-done">
          <p role="status"><Icon name="check" size={16} stroke={2.2} /> {Lf('Zavřeno {d}.', { d: faFullDate(saved.closed) })}{done ? ' ' + L('Tento měsíc:') + ' ' + L(band.label) + '.' : ''}</p>
          <button type="button" className="fa-textbtn" onClick={() => { faNoteMonth(month, { closed: null }); onChange(); }}>{L('Otevřít znovu')}</button>
        </div>
      ) : can && now ? (
        <React.Fragment>
          <button type="button" className="fa-cta fa-cta-solid" onClick={close}>{Lf('Zavřít {m}', { m: faMonthWord(month) })}</button>
          <p className="fa-close-sub">{L('Nic se tím nezamkne, zápisy půjdou dál měnit.')}</p>
        </React.Fragment>
      ) : !FA_IN_WORKSHOP && now && <p className="fa-close-sub">{Lf('Zavřít půjde od {d}.', { d: faFullDate(faAddDays(faLastDay(month), -2)) })}</p>}
    </Card>
  );
}

// ── the year in rings ───────────────────────────────────────────────────
// One ring per closed month, the oldest in the middle. A ring is as wide as the share
// of the income that went to "Future me", and takes the colour of how the month felt.
const FA_RINGS_SHOWN = 12;
function faRings(reflexe, expenses) {
  return Object.keys(reflexe).filter(m => /^\d{4}-\d{2}$/.test(m) && reflexe[m] && reflexe[m].closed).sort().slice(-FA_RINGS_SHOWN).map(m => {
    const n = faMonthNumbers(m, expenses), saved = n ? n.spent.budouci : 0, answers = Object.values(reflexe[m].answers || {});
    return { month: m, saved, share: n && n.income > 0 ? Math.min(1, saved / n.income) : 0, note: reflexe[m].note || '',
      band: answers.length === REFLEX_QUIZ.length ? reflexBand(answers.reduce((s, a) => s + (+a.s || 0), 0), REFLEX_QUIZ.length * 3) : null };
  });
}
// the rings' outer radii: a thin line even for nothing, then equal steps for equal shares
function faRingRadii(rings) { let r = 7; return rings.map(x => (r += 4 + Math.min(x.share, 0.5) * 24)); }
// a slightly uneven closed curve; every ring follows the same trunk, as in real wood
function faRingPath(r, k = 1) {
  const n = 40, pt = i => { const a = i / n * Math.PI * 2, w = 1 + k * (0.035 * Math.sin(a * 2 + 0.7) + 0.022 * Math.sin(a * 3 + 2.1) + 0.012 * Math.sin(a * 7 + r * 0.02)); return [r * w * Math.cos(a), r * w * Math.sin(a)]; };
  let d = '';
  for (let i = 0; i < n; i++) { const p = pt(i), q = pt(i + 1), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += i ? `Q${p.map(v => v.toFixed(2))} ${m.map(v => v.toFixed(2))}` : `M${m.map(v => v.toFixed(2))}`; }
  const p = pt(0), q = pt(1);
  return d + `Q${p.map(v => v.toFixed(2))} ${((p[0] + q[0]) / 2).toFixed(2)},${((p[1] + q[1]) / 2).toFixed(2)}Z`;
}
function RingMark() {
  return <svg className="fa-ringmark" viewBox="-30 -30 60 60" aria-hidden="true">{[27, 19, 11.5, 5].map((r, i) => <path key={r} d={faRingPath(r)} data-bark={!i} />)}</svg>;
}
// the cut trunk itself; box: half the side of the picture, at least
function RingsPicture({ rings, on, fresh, onPick, box: least, id = 'fa-wood' }) {
  const radii = faRingRadii(rings), edge = radii[radii.length - 1] + 5, box = Math.max(edge * 1.09, least);
  return (
    <svg className="fa-rings" viewBox={[-box, -box, box * 2, box * 2].join(' ')} aria-hidden="true">
      <defs><radialGradient id={id}><stop offset="0" stopColor="var(--wood-a)" /><stop offset="1" stopColor="var(--wood-b)" /></radialGradient></defs>
      <path d={faRingPath(edge)} className="fa-bark" />
      <path d={faRingPath(radii[radii.length - 1])} fill={'url(#' + id + ')'} />
      {rings.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => {
        const r0 = i ? radii[i - 1] : 0, r1 = radii[i];
        return (
          <g key={x.month} className="fa-ring" data-on={x.month === on} data-new={x.month === fresh} onClick={onPick && (() => onPick(x.month))}>
            <path d={faRingPath(r1)} style={{ fill: x.band ? accentVar(x.band.accent) : 'transparent', fillOpacity: 0.34 }} />
            <path d={faRingPath(r1)} className="fa-ring-late" />
            {[0.35, 0.62, 0.82].map(t => r1 - r0 > 6 && <path key={t} d={faRingPath(r0 + (r1 - r0) * t)} className="fa-ring-grain" />)}
          </g>
        );
      })}
      <path d={faRingPath(6)} fill={'url(#' + id + ')'} /><circle r="1.6" className="fa-pith" />
    </svg>
  );
}
function YearRings({ month, setMonth, expenses, fresh }) {
  const rings = faRings(loadFaReflexe(), expenses);
  if (!rings.length) return null;
  const at = rings.find(x => x.month === month) || rings[rings.length - 1];
  const say = x => [Lf('odloženo {v}', { v: kc(x.saved) }), x.band ? L(x.band.label).toLocaleLowerCase(getFaLocale()) : ''].filter(Boolean).join(', ');
  return (
    <Card style={{ marginBottom: 22 }}>
      <h2 className="fa-cardtitle" style={{ fontSize: 19 }}>{L('Rok v letokruzích')}</h2>
      <p className="fa-months-lead">{L('Každý zavřený měsíc je jeden kruh. Čím širší, tím víc dostalo Budoucí já.')}</p>
      <RingsPicture rings={rings} on={at.month} fresh={fresh} onPick={setMonth} box={62} />
      <div className="fa-chips fa-ring-months" role="group" aria-label={L('Rok v letokruzích')}>
        {rings.map(x => <button type="button" key={x.month} className="fa-chipbtn" data-acc={x.month === at.month} aria-pressed={x.month === month} aria-label={faMonthLabel(x.month) + ': ' + say(x)} onClick={() => setMonth(x.month)}>{faMonthName(faMonthParts(x.month).m)}</button>)}
      </div>
      <p className="fa-ring-say"><strong>{faMonthLabel(at.month)}</strong> {say(at)}{at.note && <em>{'„' + at.note + '“'}</em>}</p>
    </Card>
  );
}

// ── looking at another month than the current one ───────────────────────
function MonthAway({ month, setMonth }) {
  const now = faCurrentMonth();
  if (!setMonth || month === now) return null;
  return (
    <div className="fa-away">
      <span>{Lf('Díváš se na měsíc {m}.', { m: faMonthInText(month) })}</span>
      <button type="button" onClick={() => setMonth(now)}>{L('Zpět na dnešek')}</button>
    </div>
  );
}
// the first month with anything in it; months before it have nothing to show
function faFirstMonth() {
  const p = loadFaProfile();
  if (!p || p.demo) return null;
  const all = faPlanMonths(faLoadPlans()).concat(loadFaExpenses().map(faExpenseMonth), loadFaDeposits().map(d => String(d.day).slice(0, 7)));
  if (faIsNum(p.created)) all.push(faMonthKey(new Date(p.created)));
  return all.sort()[0] || null;
}

Object.assign(window, { faClosable, faClosableNow, faCanClose, faMonthFacts, faMonthNumbers, faRings, faRingRadii, faNoteMonth, faFirstMonth, faMonthWord, MonthTurn, MonthLetter, MonthClose, RingsPicture, YearRings, MonthAway });
