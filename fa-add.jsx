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

// default date of a new expense: today while looking at the current month,
// otherwise the 1st of the month being viewed (easy to change in the sheet)
function faDefaultDay(month) {
  const today = faTodayIso();
  return !month || month === today.slice(0, 7) ? today : month + '-01';
}

// ── floating + button ───────────────────────────────────────────────────
function AddFab({ onClick }) {
  return (
    <button className="fa-fab" onClick={onClick} aria-label={L('Přidat výdaj')}>
      <Icon name="plus" size={26} stroke={2.1} />
    </button>
  );
}

// ── bottom sheet ────────────────────────────────────────────────────────
// preset: an expense to offer filled in ({ name, amount, cat }), e.g. a workshop task
// edit: a recorded expense to change; saving keeps its place (ts)
function AddSheet({ open, onClose, onSave, expenses, month, preset, edit }) {
  const [amount, setAmount] = useX('');
  const [day, setDay] = useX('');
  const [name, setName] = useX('');
  const [cat, setCat] = useX('radost');
  const [shown, setShown] = useX(false);
  const amountRef = useXR(null);
  const savedRef = useXR(false);
  const box = useXR(null);

  // slide-in: resting closed; .is-open added a tick after mount
  useXE(() => {
    if (open) {
      const from = edit || preset;
      setAmount(from ? String(from.amount) : ''); setName(from ? faDataLabel(from.name) : '');
      setCat(from ? from.cat : 'radost'); setDay(edit ? faExpenseDay(edit) : faDefaultDay(month)); savedRef.current = false;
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
  const counts = {};
  expenses.forEach(e => { counts[e.name] = (counts[e.name] || 0) + 1; });
  const seen = new Set();
  const repeated = [...expenses].reverse().filter(e => {
    if (counts[e.name] < 2 || seen.has(e.name)) return false;
    seen.add(e.name); return true;
  }).slice(0, 4);
  const curated = FA_SUGGESTED.filter(s => !seen.has(s.name)).slice(0, 8 - repeated.length);

  const amt = faAmount(amount);
  const valid = amt > 0 && name.trim().length > 0;
  const bump = (v) => setAmount(prev => String(faAmount(prev) + v));

  const pick = (n, c2) => {
    // Suggestions should only choose the label/category. Do not focus the
    // amount field or prefill a historical amount: on iOS this could summon
    // the numeric keyboard while the sheet is animating, briefly exposing the
    // app's dark background; it also made suggested expenses feel like they
    // had a random, hard-to-change amount.
    setName(n); setCat(c2);
  };
  const save = () => {
    if (!valid || savedRef.current) return;
    savedRef.current = true;
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
    if (edit) {
      // a name left as it was keeps its stored key, so it still follows the language
      const kept = name.trim() === faDataLabel(edit.name) ? edit.name : name.trim();
      onSave({ ...edit, name: kept, amount: amt, cat, day: day || faExpenseDay(edit) });
    } else onSave({ name: name.trim(), amount: amt, cat, ts: Date.now(), day: day || faTodayIso() });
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

        {/* name */}
        <input className="fa-field" type="text" placeholder={L('Za co to bylo?')} aria-label={L('Za co to bylo?')}
          value={name} onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') save(); }} />

        {/* date — lets you log an expense into another day or month */}
        <label className="fa-date-row">
          <span>{L('Datum')}</span>
          <input className="fa-field fa-date" type="date" value={day} onChange={e => setDay(e.target.value)} />
        </label>

        {/* category picker */}
        <div className="fa-catpick" role="group" aria-label={L('Kategorie')}>
          {APP.categories.map(c => {
            const left = leftOf(c);
            return (
              <button key={c.key} data-on={cat === c.key} aria-pressed={cat === c.key} onClick={() => setCat(c.key)}
                style={{ ['--cp']: accentVar(c.accent), ['--cp-soft']: accentSoft(c.accent), ['--lv']: left.level }}>
                <Icon name={c.icon} size={17} stroke={1.8} />
                <span>{L(c.name)}</span>
                <em className="fa-cat-left" data-neg={left.neg}>{left.text}</em>
              </button>
            );
          })}
        </div>

        {/* suggestions */}
        {!edit && (repeated.length > 0 || curated.length > 0) && (
          <div style={{ marginTop: 14 }}>
            {repeated.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div className="fa-sheet-label">{L('Opakované')}</div>
                <div className="fa-chips">
                  {repeated.map(e => (
                    <button key={e.name} className="fa-chipbtn" data-acc="true" onClick={() => pick(e.name, e.cat)}>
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
          {edit ? L('Uložit změny') : L('Přidat výdaj')}{valid ? ' · ' + kc(amt) : ''}
        </button>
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
function RecentExpenses({ expenses, onDelete, onEdit, onAll, month }) {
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
          {expenses.length > FA_RECENT && <button type="button" className="fa-textbtn fa-exp-all" onClick={() => onAll()}>{Lf('Všechny výdaje ({n})', { n: expenses.length })}</button>}
        </div>
      </Card>
    </div>
  );
}

// ── every expense of the month, by day, with a filter by part ───────────
// open: true, or the key of the part to show first
function MonthExpensesSheet({ open, onClose, expenses, month, onEdit, onDelete }) {
  const [cat, setCat] = useX('all');
  useXE(() => { if (open) setCat(open === true ? 'all' : open); }, [open]);
  if (!open) return null;
  const list = faNewestFirst(expenses).filter(e => cat === 'all' || faCatOf(e.cat).key === cat);
  const days = [];
  list.forEach(e => {
    const day = faExpenseDay(e);
    if (!days.length || days[days.length - 1].day !== day) days.push({ day, items: [] });
    days[days.length - 1].items.push(e);
  });
  const total = list.reduce((s, e) => s + (+e.amount || 0), 0);
  return (
    <SettingsSheet open={!!open} title={Lf('Výdaje: {m}', { m: faMonthInText(month) })} onClose={onClose}>
      <div className="fa-chips" role="group" aria-label={L('Kategorie')}>
        <button type="button" className="fa-chipbtn" data-acc={cat === 'all'} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>{L('Vše')}</button>
        {APP.categories.map(c => (
          <button type="button" key={c.key} className="fa-chipbtn" data-acc={cat === c.key} aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
            <span className="fa-exp-dot" style={{ background: accentVar(c.accent) }}></span>{L(c.name)}
          </button>
        ))}
      </div>
      <p className="fa-exp-total" aria-live="polite">{L('Celkem')} <strong>{kc(total)}</strong></p>
      {days.map(d => (
        <section key={d.day} className="fa-exp-day">
          <h3 className="fa-sheet-label"><span>{faDayLabel(d.day)}</span>{d.items.length > 1 && <span>{kc(d.items.reduce((s, e) => s + (+e.amount || 0), 0))}</span>}</h3>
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
  const what = e && faDataLabel(e.name) + ' · −' + kc(e.amount);
  const text = !toast ? ''
    : toast.kind === 'plan' ? Lf('V plánu: {r}', { r: faRatioText(toast.ratios) })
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
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
          <button ref={undoRef} onClick={undo}>{L('Vrátit zpět')}</button>
        </div>
      )}
    </div>
  );
}

Object.assign(window, { loadFaExpenses, saveFaExpenses, applyFaExpenses, faCatNote, faRemoveExpense, faUndoExpense, AddFab, AddSheet, RecentExpenses, ExpenseRow, MonthExpensesSheet, FaToast, FA_SUGGESTED });
