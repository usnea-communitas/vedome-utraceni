// fa-flow.jsx — money on its way: payments that come every month, pouring between
// the vessels, a wish left to rest for a day, and a goal that has been reached.

const { useState: useFl } = React;

const faNameKey = name => faDataLabel(name).trim().toLocaleLowerCase(getFaLocale());

// ── payments that come every month ──────────────────────────────────────
// The plan's repeating items that are paid at once. Food is money for the
// whole month, and so is all of Fun but subscriptions: those are not offered unless
// the person says so (item.bill).
const FA_SPREAD = ['Jídlo', 'Potraviny', 'Doprava', 'Oblečení', 'Drogerie', 'Lékárna', 'Benzín'];
faRegisterDataNames(['Přelito']);
function faIsBill(item, cat) {
  if (!item || item.pour || item.recurring === false || !(+item.amount > 0) || faNameKey(item.name) === faNameKey(FA_WHOLE_PART)) return false;
  return typeof item.bill === 'boolean' ? item.bill : cat === 'radost' ? faNameKey(item.name) === faNameKey('Předplatné') : !FA_SPREAD.some(n => faNameKey(n) === faNameKey(item.name));
}
// a payment counts as written down once the month has an expense (or a deposit into
// the goal) of that name in the same part, whatever its amount
function faPayments(plan, expenses, deposits, goals) {
  const out = [];
  FA_CATS.forEach(cat => faList(plan.items[cat]).forEach((item, index) => {
    if (!faIsBill(item, cat)) return;
    const key = faNameKey(item.name), goal = cat === 'budouci' ? goals.find(g => !g.done && faNameKey(g.name) === key) || null : null;
    out.push({ cat, index, name: item.name, amount: +item.amount, goal,
      paid: expenses.some(e => e.cat === cat && faNameKey(e.name) === key) || (!!goal && deposits.some(d => d.goal === goal.id && d.amount > 0)) });
  }));
  return out;
}

function Payments({ month, expenses, onPay, onChanged }) {
  const [choose, setChoose] = useFl(false);
  if (FA_IN_WORKSHOP || month !== faCurrentMonth()) return null;
  const plan = faPlanFor(month), list = faPayments(plan, expenses, faDepositsIn(month), loadFaGoals());
  const all = FA_CATS.flatMap(cat => faList(plan.items[cat]).map((item, index) => ({ cat, index, item })))
    .filter(x => x.item.recurring !== false && !x.item.pour && faNameKey(x.item.name) !== faNameKey(FA_WHOLE_PART));
  const wait = list.filter(p => !p.paid);
  if (!all.length || (!wait.length && !choose)) return null;
  const toggle = ({ cat, index, item }) => {
    const items = { ...plan.items, [cat]: plan.items[cat].map((x, i) => (i === index ? { ...x, bill: !faIsBill(item, cat) } : x)) };
    faSetPlanFor(month, { income: plan.income, items });
    onChanged();
  };
  return (
    <div style={{ marginBottom: 22 }}>
      <SectionLabel action={choose ? L('Hotovo') : L('Vybrat platby')} onAction={() => setChoose(!choose)}>{L('Pravidelné platby')}</SectionLabel>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        <FirstTime id="platby" />
        {choose ? (
          <div className="fa-pay-choose">
            <p>{L('Které položky plánu platíš najednou? Ty ti tu každý měsíc nabídneme k zapsání.')}</p>
            <div className="fa-chips">{all.map(x => <button type="button" key={x.cat + x.index} className="fa-chipbtn" data-acc={faIsBill(x.item, x.cat)} aria-pressed={faIsBill(x.item, x.cat)} onClick={() => toggle(x)}>{faDataLabel(x.item.name)}</button>)}</div>
          </div>
        ) : (
          <React.Fragment>
            {wait.map((p, i) => (
              <div key={p.cat + p.index} className="fa-pay" style={{ borderTop: i ? '1px solid var(--card-line)' : 'none' }}>
                <span className="fa-exp-dot" style={{ background: accentVar(faCatOf(p.cat).accent) }}></span>
                <span className="fa-pay-name">{faDataLabel(p.name)}<small>{kc(p.amount)}</small></span>
                <button type="button" className="fa-ghostbtn" onClick={() => onPay(p)} aria-label={Lf('Zapsat platbu: {n}, {v}', { n: faDataLabel(p.name), v: kc(p.amount) })}><Icon name="plus" size={14} stroke={2.2} /> {L('Zapsat')}</button>
              </div>
            ))}
          </React.Fragment>
        )}
      </Card>
    </div>
  );
}

// ── pouring between the vessels ─────────────────────────────────────────
// A pour moves money between two parts of one month's plan as a pair of one-off lines
// (+ and −, item.pour), so the plan's total stays and the next month starts as before.
function faPourInto(list, amount) {
  const i = list.findIndex(x => x.pour), sum = amount + (i < 0 ? 0 : list[i].amount), rest = list.filter(x => !x.pour);
  return sum ? rest.concat([{ name: 'Přelito', amount: sum, recurring: false, pour: true }]) : rest;
}
function faPour(plan, from, to, amount) {
  const items = { ...plan.items };
  if (from !== 'free') items[from] = faPourInto(items[from], -amount);
  if (to !== 'free') items[to] = faPourInto(items[to], amount);
  return { income: plan.income, items };
}
// what a part can give: what is left in it (for "Future me", what was not put aside yet)
function faPourSources(to) {
  const out = APP.categories.filter(c => c.key !== to && c.left > 0).map(c => ({ key: c.key, name: L(c.name), accent: c.accent, max: c.left }));
  if (APP.remaining > 0) out.unshift({ key: 'free', name: L('Nerozděleno'), max: APP.remaining });
  return out;
}

function PourSheet({ to, month, onClose, onPour }) {
  const over = k => { const c = APP.categories.find(x => x.key === k); return c && c.key !== 'budouci' && c.left < 0 ? -c.left : 0; };
  const first = APP.categories.find(c => over(c.key));
  const [target, setTarget] = useFl(typeof to === 'string' ? to : first ? first.key : 'radost');
  const sources = faPourSources(target);
  const [picked, setPicked] = useFl(null);
  const from = sources.find(s => s.key === picked) || sources.find(s => s.max >= over(target)) || sources[0];
  const [typed, setTyped] = useFl(null);
  const max = from ? Math.floor(from.max) : 0, step = max > 3000 ? 100 : 50;
  const v = Math.max(0, Math.min(max, typed == null ? over(target) || Math.min(500, max) : faAmount(typed)));
  const moved = c => c.planned + (c.key === target ? v : 0) - (from && c.key === from.key ? v : 0);
  const parts = faMonthGlass(APP.categories.map(c => ({ ...c, planned: moved(c), left: moved(c) - c.spent, incomePct: Math.round(moved(c) / (APP.income || 1) * 100) })), APP.remaining - (from && from.key === 'free' ? v : 0));
  const says = k => { const p = parts.find(x => x.key === k); return p ? p.name + ': ' + p.note : ''; };
  const row = (label, list, on, pick) => (
    <div className="fa-pour-row">
      <span className="fa-sheet-label">{label}</span>
      <div className="fa-chips" role="group" aria-label={label}>
        {list.map(c => <button type="button" key={c.key} className="fa-chipbtn" data-acc={on === c.key} aria-pressed={on === c.key} onClick={() => { pick(c.key); setTyped(null); }}>
          <span className="fa-exp-dot" style={{ background: c.accent ? accentVar(c.accent) : 'var(--unalloc)' }}></span>{c.name}</button>)}
      </div>
    </div>
  );
  return (
    <SettingsSheet open title={L('Přelít mezi nádobami')} onClose={onClose}>
      <FirstTime id="prelevani" sheet />
      <div className="fa-pour-glass"><MoneyGlass parts={parts} own /></div>
      {row(L('Kam'), APP.categories.map(c => ({ key: c.key, name: L(c.name), accent: c.accent })), target, k => { setTarget(k); setPicked(null); })}
      {sources.length > 0 && row(L('Odkud'), sources, from && from.key, setPicked)}
      {max > 0 ? (
        <React.Fragment>
          <div className="fa-pour-amount">
            <input type="range" className="fa-range" min={0} max={max} step={step} value={v} aria-label={L('Kolik přelít')} aria-valuetext={kc(v)} style={{ ['--accent']: accentVar(faCatOf(target).accent) }} onChange={e => setTyped(String(+e.target.value > max - step ? max : e.target.value))} />
            <span><input className="fa-input" type="text" inputMode="decimal" aria-label={L('Částka v Kč')} value={typed == null ? fmt(v) : typed} onFocus={e => e.target.select()} onChange={e => setTyped(e.target.value)} onBlur={() => setTyped(String(v))} /> Kč</span>
          </div>
          <p className="fa-pour-say" aria-live="polite">{[says(target), from && says(from.key)].filter(Boolean).join(' · ')}</p>
          <button type="button" className="fa-cta fa-cta-solid" disabled={!(v > 0)} onClick={() => { onPour(faPour(faPlanFor(month), from.key, target, v), v, target); onClose(); }}>{Lf('Přelít {v}', { v: kc(v) })}</button>
          <p className="fa-close-sub">{L('Platí jen pro tento měsíc. Příští začne zase podle plánu.')}</p>
        </React.Fragment>
      ) : <p className="fa-pour-say">{L('Není odkud brát: v ostatních nádobách už nic nezbývá.')}</p>}
    </SettingsSheet>
  );
}

// ── the shelf: a wish waits a day before it becomes an expense ──────────
// fa.wishes: [{ id, name, amount, cat, day, gone? }]; gone is the day it was let go,
// kept so the shelf can say how much stayed in the wallet this year.
function loadFaWishes() { return faList(faLoad('fa.wishes', [])).filter(w => w && faIsNum(w.amount)); }
function saveFaWishes(list) { faSave('fa.wishes', list); }
const faLetGo = (wishes, year) => wishes.reduce((s, w) => s + (w.gone && w.gone.slice(0, 4) === year ? w.amount : 0), 0);

function WishShelf({ onBuy }) {
  const [, redraw] = useFl(0);
  const all = loadFaWishes(), wait = all.filter(w => !w.gone), today = faTodayIso(), gone = faLetGo(all, today.slice(0, 4));
  if (!wait.length) return null;
  const letGo = w => { saveFaWishes(loadFaWishes().map(x => (x.id === w.id ? { ...x, gone: today } : x))); redraw(n => n + 1); };
  return (
    <div style={{ marginBottom: 22 }}>
      <SectionLabel>{L('Rozmysli si to')}</SectionLabel>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        <FirstTime id="policka" />
        {wait.map((w, i) => (
          <div key={w.id} className="fa-wish" data-ripe={w.day < today} style={{ borderTop: i ? '1px solid var(--card-line)' : 'none' }}>
            <div><strong>{faDataLabel(w.name)}</strong><span>{kc(w.amount)}</span></div>
            <p>{w.day < today ? L('Den uplynul. Pořád to chceš?') : L('Nech to do zítřka uležet.')}</p>
            <div className="fa-wish-acts">
              <button type="button" className="fa-ghostbtn" onClick={() => letGo(w)} aria-label={L('Nechat být') + ': ' + faDataLabel(w.name)}>{L('Nechat být')}</button>
              <button type="button" className="fa-ghostbtn" onClick={() => onBuy(w)} aria-label={L('Pořídit') + ': ' + faDataLabel(w.name)}>{L('Pořídit')}</button>
            </div>
          </div>
        ))}
        {gone > 0 && <p className="fa-wish-sum">{Lf('Letos necháno být: {v}', { v: kc(gone) })}</p>}
      </Card>
    </div>
  );
}

// ── a goal reached: the tree in bloom, and what to do with it ───────────
function GoalReached({ goal, onClose, onPlant }) {
  return (
    <SettingsSheet open title={L('Cíl je splněný')} onClose={onClose}>
      <div className="fa-reached">
        <GoalForest goals={[goal]} height={2.3} own />
        <p className="fa-reached-name">{faDataLabel(goal.name)}<span>{kc(goal.saved)}</span></p>
        <p>{L('Strom dorostl a kvete. Peníze jsou tvoje: s klidem je použij na to, na co byly. Strom zůstane v háji, ať víš, co se ti povedlo.')}</p>
        <button type="button" className="fa-cta fa-cta-solid" onClick={() => { onPlant(goal); onClose(); }}>{L('Přesadit do háje')}</button>
        <button type="button" className="fa-textbtn" onClick={onClose}>{L('Nechat mezi cíli')}</button>
      </div>
    </SettingsSheet>
  );
}
function Grove({ goals, onBack }) {
  if (!goals.length) return null;
  return (
    <div style={{ marginBottom: 20 }}>
      <SectionLabel>{faLabel(L('Háj splněných cílů'), L('Síň splněných cílů'))}</SectionLabel>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        <FirstTime id="haj" />
        {goals.map((g, i) => (
          <div key={g.id || g.name} className="fa-pay" style={{ borderTop: i ? '1px solid var(--card-line)' : 'none' }}>
            <GoalSprout g={g} />
            <span className="fa-pay-name">{faDataLabel(g.name)}<small>{kc(g.saved)} · {faFullDate(g.done)}</small></span>
            <button type="button" className="fa-textbtn" onClick={() => onBack(g)} aria-label={L('Vrátit mezi cíle') + ': ' + faDataLabel(g.name)}>{L('Vrátit')}</button>
          </div>
        ))}
      </Card>
    </div>
  );
}

Object.assign(window, { faIsBill, faPayments, Payments, faPour, faPourSources, PourSheet, loadFaWishes, saveFaWishes, faLetGo, WishShelf, GoalReached, Grove });
