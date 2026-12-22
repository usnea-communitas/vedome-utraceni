// fa-add.jsx — one-off expense capture: floating + button, bottom sheet
// with curated + repeated suggestions, localStorage persistence, and
// recomputation of category actuals/derived stats.

const { useState: useX, useEffect: useXE, useRef: useXR } = React;

// ── persistence ─────────────────────────────────────────────────────────
function loadFaExpenses() {
  try { return JSON.parse(faStorage.get('fa.expenses')) || []; } catch (e) { return []; }
}
function saveFaExpenses(list) {
  try { faStorage.set('fa.expenses', JSON.stringify(list)); } catch (e) {}
}

// ── curated common one-off expenses (Czech keys → i18n via L()) ────────
const FA_SUGGESTED = [
  { name: 'Nákup potravin', cat: 'nutne',   icon: 'fir' },
  { name: 'Benzín',         cat: 'nutne',   icon: 'leaf' },
  { name: 'Lékárna',        cat: 'nutne',   icon: 'shield' },
  { name: 'Káva',           cat: 'radost',  icon: 'blossom' },
  { name: 'Restaurace',     cat: 'radost',  icon: 'sun' },
  { name: 'Dárek',          cat: 'radost',  icon: 'blossom' },
  { name: 'Investice',      cat: 'budouci', icon: 'sprout' },
  { name: 'Spoření',        cat: 'budouci', icon: 'shield' },
];

// picked suggestions are stored in the language of the moment (see faDataLabel)
faRegisterDataNames(FA_SUGGESTED.map(s => s.name));

// ── apply the month's expenses and goal deposits onto the APP model (after faHydrate) ──
// The plan decides each category's share of the income (c.planned, also c.actual,
// compared with the 50/30/20 target). Expenses never raise it: they are what was
// used of it (c.spent), and goal deposits count towards "Future me".
function applyFaExpenses(expenses, deposits = []) {
  if (!APP._baseActuals) APP._baseActuals = APP.categories.map(c => c.actual);
  APP.plannedTotal = APP._baseActuals.reduce((s, v) => s + (+v || 0), 0);
  APP.depositTotal = deposits.reduce((s, d) => s + (+d.amount || 0), 0);
  APP.categories.forEach((c, i) => {
    c.planned = +APP._baseActuals[i] || 0;
    c.actual = c.planned;
    c.spent = expenses.reduce((s, e) => s + (e.cat === c.key ? +e.amount || 0 : 0), 0) + (c.key === 'budouci' ? APP.depositTotal : 0);
    if (c.spent < 0) c.spent = 0; // more taken out of the goals this month than put in
    c.left = c.planned - c.spent;
    c.incomePct = APP.income > 0 ? Math.round(c.planned / APP.income * 100) : 0;
    c.ofTarget = c.target ? Math.round(c.planned / c.target * 100) : 0;
    const diff = c.planned - c.target;
    if (diff > 0) { c.tone = 'over'; c.status = 'Řešit'; }
    else if (c.key === 'budouci' && diff < 0) { c.tone = 'under'; c.status = 'Řešit'; }
    else { c.tone = 'ok'; c.status = 'OK'; }
  });
  APP.spentTotal = APP.categories.reduce((s, c) => s + c.spent, 0);
}

// localized note derived from live numbers (replaces static c.note)
function faCatNote(c) {
  const diff = c.actual - c.target;
  if (diff > 0) return Lf('Překročeno o {v}.', { v: kc(diff) });
  if (c.key === 'budouci' && diff < 0) return Lf('Pod cílem o {v}.', { v: kc(-diff) });
  return L('V rámci cíle.');
}

// the days offered beside the date: today and yesterday, and the first day of another
// month being looked at. A new expense is dated today whatever month is on the screen,
// so that nothing lands in an old month unseen.
function faQuickDays(month) {
  const today = faTodayIso(), out = [[today, L('Dnes')], [faAddDays(today, -1), L('Včera')]];
  if (month && month !== today.slice(0, 7)) out.push([month + '-01', faDayLabel(month + '-01')]);
  return out;
}

// ── floating + button ───────────────────────────────────────────────────
// It steps aside while the page moves down, so that it never covers what is being read,
// and comes back with the first move up, at both ends and for the keyboard.
function AddFab({ onClick, scroller }) {
  const [away, setAway] = useX(false);
  React.useEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    let last = el.scrollTop;
    const see = () => {
      const y = el.scrollTop, d = y - last;
      if (y < 40 || y + el.clientHeight > el.scrollHeight - 40) { setAway(false); last = y; } else if (Math.abs(d) > 12) { setAway(d > 0); last = y; }
    };
    el.addEventListener('scroll', see, { passive: true });
    return () => el.removeEventListener('scroll', see);
  }, []);
  return (
    <button className="fa-fab" data-away={away} onClick={onClick} aria-label={L('Přidat výdaj')}>
      <Icon name="plus" size={26} stroke={2.1} />
    </button>
  );
}

// ── bottom sheet ────────────────────────────────────────────────────────
// preset: an expense to offer filled in ({ name, amount, cat }), e.g. a workshop task
// edit: a recorded expense to change; saving keeps its place (ts)
// onGoal(id, amount, day): "Future me" money sent straight into a goal
// onWish(wish): something that shall wait a day before it is bought
function AddSheet({ open, onClose, onSave, onGoal, onWish, expenses, month, preset, edit }) {
  const [amount, setAmount] = useX('');
  const [day, setDay] = useX('');
  const [name, setName] = useX('');
  const [cat, setCat] = useX('radost');
  const [goal, setGoal] = useX(null);    // the goal a "Future me" amount goes into, else null
  const [chosen, setChosen] = useX(false); // the part was picked by hand, so a known name leaves it alone
  const [shown, setShown] = useX(false);
  const amountRef = useXR(null);
  const savedRef = useXR(false);
  const box = useXR(null);

  // slide-in: resting closed; .is-open added a tick after mount
  useXE(() => {
    if (open) {
      const from = edit || preset;
      setAmount(from ? String(from.amount) : ''); setName(from ? faDataLabel(from.name) : '');
      setCat(from ? from.cat : 'radost'); setDay(edit ? faExpenseDay(edit) : faTodayIso()); savedRef.current = false;
      setGoal(null); setChosen(!!from);
      const id = setTimeout(() => setShown(true), 20);
      return () => clearTimeout(id);
    }
    setShown(false);
  }, [open]);

  // Esc closes the sheet; the keyboard focus moves into it and Tab stays inside.
  // The sheet itself takes the focus, not the amount field: on iOS that would
  // summon the keyboard while the sheet is still sliding in.
  useXE(() => {
    if (!open) return;
    const t = setTimeout(() => { const el = box.current; if (el && !el.contains(document.activeElement)) el.focus(); }, 30);
    const onKey = (e) => { if (e.key === 'Escape') onClose(); else faTrapTab(e, box.current); };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  if (!open) return null;

  // repeated = names used ≥2× in history (most recent first), with last amount
  const counts = {}, nameless = APP.categories.map(c => c.name);
  expenses.forEach(e => { if (nameless.includes(e.name)) return; counts[e.name] = (counts[e.name] || 0) + 1; });
  const seen = new Set();
  const repeated = [...expenses].reverse().filter(e => {
    if (!(counts[e.name] >= 2) || seen.has(e.name)) return false;
    seen.add(e.name); return true;
  }).slice(0, 4);
  const curated = FA_SUGGESTED.filter(s => !seen.has(s.name)).slice(0, 8 - repeated.length);

  const amt = faAmount(amount);
  const goals = edit || FA_IN_WORKSHOP ? [] : loadFaGoals().filter(g => !g.done && !(+g.saved >= +g.target));
  const into = cat === 'budouci' ? goals.find(g => g.id === goal) : null;
  // the amount is enough: an expense without a name is called after its part
  const valid = amt > 0;
  const bump = (v) => setAmount(prev => String(faAmount(prev) + v));

  const pick = (n, c2, last) => {
    // A suggestion chooses the label and the part, and never focuses the amount: on
    // iOS that could summon the numeric keyboard while the sheet is still moving.
    // A repeated expense says its last amount on the chip, so a tap fills that in
    // too, unless one is typed already; touching the amount selects it whole.
    setName(n); setCat(c2); setChosen(true);
    if (last && !amt) setAmount(String(last));
  };
  // a name used before brings its part along
  const typeName = (v) => {
    setName(v);
    if (chosen || edit) return;
    const key = v.trim().toLocaleLowerCase();
    const known = key && ([...expenses].reverse().find(e => faDataLabel(e.name).toLocaleLowerCase() === key) || FA_SUGGESTED.find(s => L(s.name).toLocaleLowerCase() === key));
    if (known) setCat(known.cat);
  };
  const label = name.trim() || (APP.categories.find(c => c.key === cat) || {}).name;
  const save = () => {
    if (!valid || savedRef.current) return;
    savedRef.current = true;
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
    if (edit) {
      // a name left as it was keeps its stored key, so it still follows the language
      const kept = name.trim() === faDataLabel(edit.name) ? edit.name : name.trim();
      onSave({ ...edit, name: name.trim() ? kept : label, amount: amt, cat, day: day || faExpenseDay(edit) });
    } else if (into) onGoal(into.id, amt, day || faTodayIso());
    else onSave({ name: label, amount: amt, cat, ts: Date.now(), day: day || faTodayIso() }, preset);
    onClose();
  };

  const title = edit ? L('Upravit výdaj') : L('Nový výdaj');
  // what is left of the plan in each part (of the split, while nothing is planned
  // yet); for the chosen part of a new expense, what would be left after it
  const leftOf = (c) => {
    const left = (APP.allocated ? c.planned : c.target) - c.spent;
    const after = !edit && amt > 0 && cat === c.key && (day || '').slice(0, 7) === month;
    const v = after ? left - amt : left;
    if (v < 0) return { neg: c.key !== 'budouci', level: c.key === 'budouci' ? 1 : 0, text: c.key === 'budouci' ? Lf('o {v} víc', { v: kc(-v) }) : Lf('přes o {v}', { v: kc(-v) }) };
    const plan = APP.allocated ? c.planned : c.target;
    return { neg: false, level: plan > 0 ? Math.max(0, Math.min(1, c.key === 'budouci' ? 1 - v / plan : v / plan)) : 0, text: after ? Lf('zbude {v}', { v: kc(v) }) : Lf('zbývá {v}', { v: kc(v) }) };
  };

  return (
    <div className={'fa-sheet-wrap' + (shown ? ' is-open' : '')}>
      <div className="fa-sheet-backdrop" onClick={onClose}></div>
      <div className="fa-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="fa-sheet-grip"></div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 className="fa-cardtitle" style={{ fontSize: 21 }}>{title}</h2>
          <button className="fa-sheet-x" onClick={onClose} aria-label={L('Zrušit')}>✕</button>
        </div>

        {/* amount */}
        <div className="fa-amount-row">
          <input ref={amountRef} className="fa-amount" type="text" inputMode="decimal"
            placeholder="0" aria-label={L('Částka v Kč')} value={amount}
            onFocus={e => e.target.select()}
            onChange={e => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))}
            onKeyDown={e => { if (e.key === 'Enter') save(); }} />
          <span className="fa-amount-unit">Kč</span>
        </div>

        {/* quick amounts */}
        <div className="fa-chips" style={{ marginBottom: 12 }}>
          {[50, 100, 200, 500].map(v => (
            <button key={v} className="fa-chipbtn" onClick={() => bump(v)}>+{v}</button>
          ))}
        </div>

        {/* name; a goal needs none */}
        {!into && <input className="fa-field" type="text" placeholder={L('Za co to bylo? (nemusíš psát)')} aria-label={L('Za co to bylo?')}
          value={name} onChange={e => typeName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') save(); }} />}

        {/* date — lets you log an expense into another day or month */}
        <div className="fa-date-row">
          {!edit && faQuickDays(month).map(([d, text]) => (
            <button type="button" key={d} className="fa-chipbtn" data-acc={day === d} aria-pressed={day === d} onClick={() => setDay(d)}>{text}</button>
          ))}
          {edit && <span aria-hidden="true">{L('Datum')}</span>}
          <input className="fa-field fa-date" type="date" aria-label={L('Datum')} value={day} onChange={e => setDay(e.target.value)} />
        </div>

        {/* category picker */}
        <div className="fa-catpick" role="group" aria-label={L('Kategorie')}>
          {APP.categories.map(c => {
            const left = leftOf(c);
            return (
              <button key={c.key} data-on={cat === c.key} aria-pressed={cat === c.key} onClick={() => { setCat(c.key); setChosen(true); }}
                style={{ ['--cp']: accentVar(c.accent), ['--cp-soft']: accentSoft(c.accent), ['--lv']: left.level }}>
                <Icon name={c.icon} size={17} stroke={1.8} />
                <span>{L(c.name)}</span>
                <em className="fa-cat-left" data-neg={left.neg}>{left.text}</em>
              </button>
            );
          })}
        </div>

        {/* straight into a goal: the tree grows, and the same money is not written twice */}
        {cat === 'budouci' && goals.length > 0 && (
          <div className="fa-into">
            <div className="fa-sheet-label" id="fa-into">{L('Do kterého cíle?')}</div>
            <div className="fa-chips" role="group" aria-labelledby="fa-into">
              {goals.map(g => <button key={g.id} type="button" className="fa-chipbtn" data-acc={goal === g.id} aria-pressed={goal === g.id} onClick={() => setGoal(goal === g.id ? null : g.id)}>
                <Icon name={g.icon} size={14} stroke={1.8} /> {faDataLabel(g.name)}</button>)}
            </div>
          </div>
        )}

        {/* suggestions */}
        {!edit && !into && (repeated.length > 0 || curated.length > 0) && (
          <div style={{ marginTop: 14 }}>
            {repeated.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div className="fa-sheet-label">{L('Opakované')}</div>
                <div className="fa-chips">
                  {repeated.map(e => (
                    <button key={e.name} className="fa-chipbtn" data-acc="true" onClick={() => pick(faDataLabel(e.name), e.cat, e.amount)}>
                      {faDataLabel(e.name)} · {kc(e.amount)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="fa-sheet-label">{L('Návrhy')}</div>
            <div className="fa-chips">
              {curated.map(s => (
                <button key={s.name} className="fa-chipbtn" onClick={() => pick(L(s.name), s.cat)}>
                  <Icon name={s.icon} size={14} stroke={1.8} /> {L(s.name)}
                </button>
              ))}
            </div>
          </div>
        )}

        <button className="fa-cta fa-cta-solid" style={{ marginTop: 16 }} disabled={!valid} onClick={save}>
          {edit ? L('Uložit změny') : into ? L('Vložit do cíle') : L('Přidat výdaj')}{valid ? ' · ' + kc(amt) : ''}
        </button>
        {!edit && !(preset && preset.wish) && !FA_IN_WORKSHOP && valid && cat !== 'budouci' && (
          <button type="button" className="fa-textbtn fa-wait" onClick={() => { onWish({ id: Date.now(), name: label, amount: amt, cat, day: faTodayIso() }); onClose(); }}>{L('Ještě to nemám, rozmyslím si to')}</button>
        )}
        {!edit && !into && !preset && <FirstTime id="zapis" sheet />}
      </div>
    </div>
  );
}

// ── recent expenses card (Přehled) ──────────────────────────────────────
const faNewestFirst = list => [...list].sort((x, y) => faExpenseDay(y).localeCompare(faExpenseDay(x)) || (y.ts - x.ts));
const faCatOf = k => APP.categories.find(c => c.key === k) || APP.categories.find(c => c.key === 'radost') || APP.categories[0];

// one expense: tapping it opens it for a change, the cross deletes it
function ExpenseRow({ e, first, showDay, onEdit, onDelete }) {
  const c = faCatOf(e.cat);
  const name = faDataLabel(e.name);
  return (
    <div className="fa-exp-row" style={{ borderTop: first ? 'none' : '1px solid var(--card-line)' }}>
      <button type="button" className="fa-exp-edit" data-edit={e.ts} onClick={() => onEdit(e)}>
        <span className="fa-sr">{L('Upravit výdaj')}: </span>
        <span className="fa-exp-dot" style={{ background: accentVar(c.accent) }}></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="fa-exp-name">{name}</span>
          <span className="fa-exp-sub">{L(c.name)}{showDay ? ' · ' + faDayLabel(faExpenseDay(e)) : ''}</span>
        </span>
        <span style={{ fontFamily: 'var(--serif)', fontSize: 16, color: 'var(--ink)', whiteSpace: 'nowrap' }}>−{kc(e.amount)}</span>
      </button>
      <button className="fa-exp-del" data-ts={e.ts} onClick={ev => onDelete(e.ts, ev.detail === 0)} aria-label={Lf('Smazat – {n}', { n: name })}>✕</button>
    </div>
  );
}

const FA_RECENT = 4;
// all: how many expenses there are in every month together
function RecentExpenses({ expenses, all, onDelete, onEdit, onAll, month }) {
  if (!expenses.length) return null;
  const recent = faNewestFirst(expenses).slice(0, FA_RECENT);
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  return (
    <div style={{ marginBottom: 22 }}>
      <SectionLabel>{L('Poslední výdaje')}</SectionLabel>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        {recent.map((e, i) => <ExpenseRow key={e.ts} e={e} first={!i} showDay onEdit={onEdit} onDelete={onDelete} />)}
        <div className="fa-exp-foot">
          <span>{month && month !== faCurrentMonth()
            ? Lf('Celkem za {m}: {v}', { m: getFaLang() === 'en' ? faMonthLabel(month) : faMonthLabel(month).toLocaleLowerCase(), v: kc(total) })
            : Lf('Celkem tento měsíc {v}', { v: kc(total) })}</span>
          {expenses.length > FA_RECENT ? <button type="button" className="fa-textbtn fa-exp-all" onClick={() => onAll()}>{Lf('Všechny výdaje ({n})', { n: expenses.length })}</button>
            : all > expenses.length && <button type="button" className="fa-textbtn fa-exp-all" onClick={() => onAll()}>{L('Hledat')}</button>}
        </div>
      </Card>
    </div>
  );
}

// letters without accents or case, so that "kava" finds "Káva"
const faPlainText = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function faFindExpenses(list, words) {
  const all = faPlainText(words).split(/\s+/).filter(Boolean);
  return all.length ? list.filter(e => { const t = faPlainText(faDataLabel(e.name)); return all.every(w => t.includes(w)); }) : [];
}

// ── every expense of the month, by day, with a filter by part ───────────
// Writing into the search looks through every month (all).
// open: true, or the key of the part to show first
function MonthExpensesSheet({ open, onClose, expenses, all, month, onEdit, onDelete }) {
  const [cat, setCat] = useX('all');
  const [words, setWords] = useX('');
  // coming back from a change keeps the search
  useXE(() => { if (open && open !== 'back') { setCat(open === true ? 'all' : open); setWords(''); } }, [open]);
  if (!open) return null;
  const search = words.trim().length > 1;
  const list = faNewestFirst(search ? faFindExpenses(all, words) : expenses).filter(e => cat === 'all' || faCatOf(e.cat).key === cat);
  const days = [];
  list.forEach(e => {
    const day = faExpenseDay(e);
    if (!days.length || days[days.length - 1].day !== day) days.push({ day, items: [] });
    days[days.length - 1].items.push(e);
  });
  const total = list.reduce((s, e) => s + (+e.amount || 0), 0);
  return (
    <SettingsSheet open={!!open} title={search ? L('Výdaje: všechny měsíce') : Lf('Výdaje: {m}', { m: faMonthInText(month) })} onClose={onClose}>
      <input className="fa-field fa-find" type="search" value={words} onChange={e => setWords(e.target.value)} placeholder={L('Hledat ve všech měsících')} aria-label={L('Hledat ve všech měsících')} />
      <div className="fa-chips" role="group" aria-label={L('Kategorie')}>
        <button type="button" className="fa-chipbtn" data-acc={cat === 'all'} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>{L('Vše')}</button>
        {APP.categories.map(c => (
          <button type="button" key={c.key} className="fa-chipbtn" data-acc={cat === c.key} aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
            <span className="fa-exp-dot" style={{ background: accentVar(c.accent) }}></span>{L(c.name)}
          </button>
        ))}
      </div>
      <p className="fa-exp-total" aria-live="polite">{search ? Lf('Nalezeno {n}×, dohromady', { n: list.length }) : L('Celkem')} <strong>{kc(total)}</strong></p>
      {days.map(d => (
        <section key={d.day} className="fa-exp-day">
          <h3 className="fa-sheet-label"><span>{search ? faFullDate(d.day) : faDayLabel(d.day)}</span>{d.items.length > 1 && <span>{kc(d.items.reduce((s, e) => s + (+e.amount || 0), 0))}</span>}</h3>
          {d.items.map((e, i) => <ExpenseRow key={e.ts} e={e} first={!i} onEdit={onEdit} onDelete={onDelete} />)}
        </section>
      ))}
      {!list.length && <p className="fa-exp-none">{L('Tady zatím žádný výdaj není.')}</p>}
    </SettingsSheet>
  );
}

// deleting an expense keeps what Undo needs to put it back unchanged, in its place
function faRemoveExpense(list, ts) {
  const index = list.findIndex(e => e.ts === ts);
  if (index < 0) return { list, undo: null };
  return { list: list.filter((_, i) => i !== index), undo: { kind: 'deleted', expense: list[index], index } };
}
// Undo on the toast: an added expense goes away again; a deleted one comes back
// exactly as it was, where it was, and never twice
function faUndoExpense(list, t) {
  if (t.kind === 'edited') return list.map(e => (e.ts === t.expense.ts ? t.before : e));
  if (t.kind === 'added') return list.filter(e => e.ts !== t.expense.ts);
  if (list.some(e => e.ts === t.expense.ts)) return list;
  const i = Math.min(t.index, list.length);
  return [...list.slice(0, i), t.expense, ...list.slice(i)];
}

// ── toast with undo, after adding or deleting an expense or writing the plan in one tap ──
// A polite live region announces it. It stays 6 s, and as long as it is pointed
// at or focused. A delete made from the keyboard moves focus to Undo (the row is
// gone), and Undo from the keyboard brings focus back to the restored row.
function FaToast({ toast, onUndo, onHide }) {
  const [hold, setHold] = useX(false);
  const undoRef = useXR(null);
  useXE(() => {
    setHold(false);
    if (toast && toast.focus && undoRef.current) undoRef.current.focus();
  }, [toast]);
  useXE(() => {
    if (!toast || hold) return;
    const id = setTimeout(onHide, 6000);
    return () => clearTimeout(id);
  }, [toast, hold]);
  const undo = (ev) => {
    const fromKeyboard = ev.detail === 0;
    onUndo(toast); onHide();
    if (fromKeyboard && toast.kind === 'deleted') requestAnimationFrame(() => {
      const row = document.querySelector('.fa-exp-del[data-ts="' + toast.expense.ts + '"]');
      if (row) row.focus();
    });
    // undoing the plan in one tap brings its offer back
    if (fromKeyboard && toast.kind === 'plan') requestAnimationFrame(() => {
      const offer = document.querySelector('.fa-plan-offer-btn');
      if (offer) offer.focus();
    });
  };
  const e = toast && toast.expense;
  // an expense that went into another month than this one says so
  const away = e && faExpenseMonth(e) !== faCurrentMonth() ? ' · ' + faMonthWord(faExpenseMonth(e)) : '';
  const what = e && faDataLabel(e.name) + ' · −' + kc(e.amount) + away;
  const text = !toast ? ''
    : toast.kind === 'plan' ? Lf('V plánu: {r}', { r: faRatioText(toast.ratios) })
    : toast.kind === 'pour' ? Lf('Přelito: {n}', { n: L(faCatOf(toast.to).name) + ' +' + kc(toast.amount) })
    : toast.kind === 'wish' ? Lf('Na poličce: {n}', { n: faDataLabel(toast.wish.name) })
    : toast.kind === 'goal' ? Lf(toast.entry.amount > 0 ? 'Vloženo: {n}' : 'Vybráno: {n}', { n: faDataLabel(toast.name) + ' · ' + kc(Math.abs(toast.entry.amount)) })
    : toast.kind === 'edited' ? Lf('Upraveno: {n}', { n: what })
    : toast.kind === 'deleted' ? Lf('Smazáno: {n}', { n: what }) : what;
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {toast && (
        <div className="fa-toast" key={toast.kind + (e ? e.ts : toast.at)}
          onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
          onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
          <Icon name={toast.kind === 'deleted' ? 'trash' : 'check'} size={15} stroke={2.2} />
          <span className="fa-toast-text">{text}</span>
          <button ref={undoRef} onClick={undo}>{L('Vrátit zpět')}</button>
        </div>
      )}
    </div>
  );
}

Object.assign(window, { loadFaExpenses, saveFaExpenses, applyFaExpenses, faFindExpenses, faRemoveExpense, faUndoExpense, AddFab, AddSheet, RecentExpenses, ExpenseRow, MonthExpensesSheet, FaToast, FA_SUGGESTED });
