// fa-plan.jsx — interactive monthly plan.
// Emphasis on the split graph (not the income number). Total income is a
// collapsible row you expand to add individual incomes. Each of the 3 categories
// (Potřebné / Budoucí já / Radost) carries a short description, a structure
// graphic, and expands to manage individual items: add (incl. auto-suggested),
// delete, and a recurring-monthly toggle. The plan belongs to the month shown
// (faPlanFor / faSetPlanFor in fa-store.jsx); a recurring item carries over to
// the next months, a one-off item counts only in its month.

const { useState: usePl } = React;

// ── sample plan of the demo profile (mirrors the demo APP totals) ──
const PLAN_INCOME0 = [
  { name: 'Hlavní práce', amount: 33000, recurring: true },
  { name: 'Coaching', amount: 5500, recurring: true },
  { name: 'Podpora', amount: 2000, recurring: true },
  { name: 'Drobné brigády', amount: 1500, recurring: false },
];
const PLAN_ITEMS0 = {
  nutne:   [ { name: 'Nájem', amount: 13500, recurring: true }, { name: 'Energie', amount: 3800, recurring: true }, { name: 'Jídlo', amount: 5500, recurring: true }, { name: 'Doprava', amount: 1600, recurring: true } ],
  budouci: [ { name: 'Spoření', amount: 3500, recurring: true }, { name: 'Investice', amount: 2500, recurring: true } ],
  radost:  [ { name: 'Kavárna', amount: 2800, recurring: true }, { name: 'Výlety', amount: 4500, recurring: false }, { name: 'Předplatné', amount: 1300, recurring: true } ],
};
const PLAN_SUGGEST = {
  nutne:   ['Telefon a internet', 'Doprava', 'Jídlo', 'Energie'],
  budouci: ['Rezerva', 'Investice', 'Spoření'],
  radost:  ['Dárky', 'Výlety', 'Předplatné', 'Kavárna'],
};
// suggestion names end up in the plan, possibly in another language (see faDataLabel)
faRegisterDataNames([].concat(...Object.values(PLAN_SUGGEST)));

const PLAN_DESC = {
  nutne: 'Nájem, energie a jídlo — základ, bez kterého se neobejdeš.',
  budouci: 'Spoření a investice, které pěstuješ pro sebe.',
  radost: 'Kavárny, výlety a drobnosti, co tě těší.',
};

function Plan({ go, month, setMonth, ratios, profile, onDefaultPlan }) {
  const cats = APP.categories; // {key,name,icon,accent,targetPct}
  const shown = month || APP.month;
  // the plan of the month shown; the demo profile starts from the sample plan
  const [plan, setPlan] = usePl(() => {
    const p = faPlanFor(shown);
    if (!p.from && profile && profile.demo) return { income: PLAN_INCOME0.map(x => ({ ...x })), items: { nutne: PLAN_ITEMS0.nutne.map(x => ({ ...x })), budouci: PLAN_ITEMS0.budouci.map(x => ({ ...x })), radost: PLAN_ITEMS0.radost.map(x => ({ ...x })) }, from: null, own: false };
    return p;
  });
  const [open, setOpen] = usePl(null); // 'income' | cat.key | null
  // looking stores nothing; the first change gives the month its own plan,
  // which then carries over to the months after it
  const change = (patch) => setPlan(p => { const next = { ...p, ...patch(p), from: shown, own: true }; faSetPlanFor(shown, next); return next; });
  const income = plan.income;
  const items = plan.items;
  const setIncome = (list) => change(() => ({ income: list }));

  const incomeTotal = income.reduce((s, x) => s + (+x.amount || 0), 0);
  const catTotal = (k) => (items[k] || []).reduce((s, x) => s + (+x.amount || 0), 0);
  const allocated = cats.reduce((s, c) => s + catTotal(c.key), 0);
  const remaining = incomeTotal - allocated;
  // nothing planned yet: the split chosen in onboarding goes in with one tap
  const offer = !!onDefaultPlan && allocated === 0 && incomeTotal > 0 && !(profile && profile.demo);

  // dark labels on the light segments (honey, unallocated), white on the dark ones
  const segs = cats.map(c => ({ value: catTotal(c.key), color: accentVar(c.accent), ink: c.accent === 'honey' }));
  if (remaining > 0) segs.push({ value: remaining, color: 'var(--unalloc)', ink: true });

  const setCatItems = (k, next) => change(p => ({ items: { ...p.items, [k]: next } }));

  return (
    <div className="fa-screen">
      <ScreenHeader eyebrow={L('Měsíční plán')} title={L('Plán')} right={<MonthPill month={APP.month} setMonth={setMonth} ratios={ratios} go={go} />} />
      <p className="fa-plan-note">
        {plan.from && !plan.own
          ? Lf('Plán převzatý z měsíce {m}. Když ho upravíš, změna platí od tohoto měsíce dál.', { m: faMonthInText(plan.from) })
          : L('Plán se přenáší do dalších měsíců, dokud ho nezměníš. Položka bez opakování platí jen v tomto měsíci.')}
      </p>

      {/* ── Hero: the split graph is the priority ── */}
      <Card pad={0} style={{ overflow: 'hidden', marginBottom: 18 }}>
        <div style={{ position: 'relative', padding: '18px 18px 14px' }}>
          <div className="fa-hero-glow" />
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 }}>
              <h2 className="fa-cardtitle" style={{ fontSize: 18, whiteSpace: 'nowrap' }}>{L('Co rozdělit')}</h2>
              <span style={{ fontFamily: 'var(--title)', fontSize: 22, fontWeight: 600, color: 'var(--ink)' }}>{Math.round(allocated / (incomeTotal || 1) * 100)}&nbsp;%</span>
            </div>
            <PlanRibbon segments={segs} h={18} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', marginTop: 12 }}>
              {cats.map(c => (
                <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2.5, background: accentVar(c.accent) }} />
                  <span style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{L(c.name)} {Math.round(catTotal(c.key) / (incomeTotal || 1) * 100)} %</span>
                </div>
              ))}
              {remaining > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2.5, background: 'var(--unalloc)' }} />
                  <span style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{L('Volné')} {Math.round(remaining / (incomeTotal || 1) * 100)} %</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* status banner */}
        <div style={{ padding: '11px 16px', background: remaining < 0 ? 'var(--clay-soft)' : remaining === 0 ? 'var(--moss-soft)' : 'var(--honey-soft)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '9px 12px', borderTop: '1px solid var(--card-line)' }}>
          <span style={{ flex: '1 1 170px', display: 'flex', alignItems: 'center', gap: 9 }}>
            <Icon name={remaining < 0 ? 'alert' : remaining === 0 ? 'check' : 'leaf'} size={16} stroke={1.8} color={remaining < 0 ? 'var(--clay)' : remaining === 0 ? 'var(--moss-deep)' : 'var(--honey-deep)'} />
            <span style={{ fontFamily: 'var(--sans)', fontSize: 12.5, fontWeight: 500, color: remaining < 0 ? 'var(--clay)' : remaining === 0 ? 'var(--moss-deep)' : 'var(--honey-deep)' }}>
              {remaining < 0 ? Lf('Překročeno o {v}', { v: kc(-remaining) }) : remaining === 0 ? L('Vše rozděleno — krásně vyvážené.') : Lf('Ještě zbývá rozdělit {v}.', { v: kc(remaining) })}
            </span>
          </span>
          {offer && (
            <button className="fa-cta fa-cta-solid fa-plan-offer-btn fa-plan-offer-inline" onClick={ev => onDefaultPlan(ev.detail === 0)}>
              {Lf('Zapsat {r} do plánu', { r: faRatioText(ratios || { nutne: 50, budouci: 20, radost: 30 }) })}
            </button>
          )}
        </div>

        {/* total income — collapsible (smaller, secondary) */}
        <button className="fa-planrow" aria-expanded={open === 'income'} onClick={() => setOpen(open === 'income' ? null : 'income')}>
          <div style={{ flex: 1, textAlign: 'left' }}>
            <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)' }}>{L('Celkový příjem')}</div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 19, color: 'var(--ink)', fontWeight: 600 }}>{kc(incomeTotal)}</div>
          </div>
          <Icon name="chevron" size={17} stroke={1.9} color="var(--ink-faint)" style={{ transform: open === 'income' ? 'rotate(90deg)' : 'none', transition: 'transform .25s' }} />
        </button>
        {open === 'income' && (
          <div style={{ borderTop: '1px solid var(--card-line)', background: 'color-mix(in oklab, var(--cream), transparent 35%)' }}>
            <ItemEditor list={income} setList={setIncome} accent="moss" suggest={[]} addLabel={L('Přidat příjem')} />
          </div>
        )}
      </Card>

      {/* ── Categories ── */}
      <SectionLabel>{L('Rozděl podle 50 / 30 / 20')}</SectionLabel>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {cats.map(c => {
          const total = catTotal(c.key);
          const pctIncome = Math.round(total / (incomeTotal || 1) * 100);
          const over = pctIncome > c.targetPct;
          const isOpen = open === c.key;
          return (
            <Card key={c.key} pad={0} style={{ overflow: 'hidden' }}>
              <button className="fa-cat-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.key)}>
                <Medallion icon={c.icon} accent={c.accent} size={40} />
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <h3 style={{ fontFamily: 'var(--serif)', fontSize: 17, color: 'var(--ink)', fontWeight: 500, margin: 0, whiteSpace: 'nowrap' }}>{L(c.name)}</h3>
                    <span style={{ fontFamily: 'var(--sans)', fontSize: 11, color: 'var(--ink-faint)', whiteSpace: 'nowrap' }}>{L('cíl')} {c.targetPct} %</span>
                  </div>
                  <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, lineHeight: 1.35, color: 'var(--ink-soft)', marginTop: 3 }}>{L(PLAN_DESC[c.key])}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 18, color: 'var(--ink)' }}>{kc(total)}</div>
                  <div style={{ fontFamily: 'var(--sans)', fontSize: 11, fontWeight: 600, color: over ? 'var(--clay)' : 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{pctIncome} %</div>
                </div>
                <Icon name="chevron" size={17} stroke={1.9} color="var(--ink-faint)" style={{ flexShrink: 0, transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform .25s' }} />
              </button>
              {/* structure graphic */}
              <div style={{ padding: '0 16px 14px' }}>
                <StructureBar items={items[c.key] || []} accent={c.accent} />
              </div>
              {isOpen && (
                <div style={{ borderTop: '1px solid var(--card-line)', background: 'color-mix(in oklab, var(--cream), transparent 35%)' }}>
                  <ItemEditor list={items[c.key] || []} setList={(n) => setCatItems(c.key, n)} accent={c.accent}
                    suggest={PLAN_SUGGEST[c.key]} addLabel={L('Přidat položku')} />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* ── Měsíční rozhodnutí — jednoduchá grafická rekapitulace (bez klikání) ── */}
      <div style={{ marginTop: 22 }}>
        <SectionLabel>{L('Měsíční rozhodnutí')}</SectionLabel>
        <Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {cats.map(c => {
              const total = catTotal(c.key);
              const pctIncome = Math.round(total / (incomeTotal || 1) * 100);
              return (
                <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Medallion icon={c.icon} accent={c.accent} size={30} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontFamily: 'var(--sans)', fontSize: 12.5, color: 'var(--ink)', fontWeight: 600, whiteSpace: 'nowrap' }}>{L(c.name)}</span>
                      <span style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: pctIncome > c.targetPct ? 'var(--clay)' : 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{pctIncome} % / {L('cíl')} {c.targetPct} %</span>
                    </div>
                    <Bar pct={Math.min(pctIncome / c.targetPct * 100, 100)} color={accentVar(c.accent)} h={8} delay={120} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <button className="fa-cta fa-cta-solid" style={{ marginTop: 18 }} onClick={() => go('prehled')}>{L('Uložit plán')}</button>
    </div>
  );
}

// ── stacked allocation ribbon — shows % inside segments wide enough ──
function PlanRibbon({ segments, h = 16 }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  return (
    <div style={{ display: 'flex', gap: 3, height: h, borderRadius: 999, overflow: 'hidden', background: 'var(--bar-track)' }}>
      {segments.map((s, i) => {
        const pct = Math.round(s.value / total * 100);
        return (
          <div key={i} style={{
            flex: Math.max(s.value, 0.0001), background: s.color, borderRadius: 999,
            transition: 'flex .6s cubic-bezier(.2,.8,.2,1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 0, overflow: 'hidden',
          }}>
            {pct >= 14 && (
              <span style={{ fontFamily: 'var(--sans)', fontSize: 9.5, fontWeight: 700, color: s.ink ? 'var(--ink)' : '#fff', whiteSpace: 'nowrap' }}>{pct} %</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── mini structure bar: proportion of each item within a category.
// Tap a segment to see its name · amount · share; tap again to hide.
function StructureBar({ items, accent }) {
  const [sel, setSel] = usePl(null);
  const total = items.reduce((s, x) => s + (+x.amount || 0), 0) || 1;
  const base = accentVar(accent);
  if (!items.length) return <div style={{ height: 9, borderRadius: 999, background: 'var(--bar-track)' }} />;
  const active = sel != null ? items[sel] : null;
  return (
    <div>
      <div style={{ display: 'flex', gap: 2, height: 11, borderRadius: 999, overflow: 'hidden' }}>
        {items.map((it, i) => (
          <div key={i} onClick={(e) => { e.stopPropagation(); setSel(sel === i ? null : i); }} style={{
            flex: Math.max(+it.amount || 0, 0.0001),
            background: `color-mix(in oklab, ${base}, #fff ${(i % 4) * 13}%)`,
            borderRadius: 999, cursor: 'pointer',
            opacity: sel != null && sel !== i ? 0.38 : 1,
            transition: 'opacity .22s ease, flex .5s cubic-bezier(.2,.8,.2,1)',
          }} />
        ))}
      </div>
      {active && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 7, fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)' }}>
          <span style={{ width: 8, height: 8, borderRadius: 3, background: `color-mix(in oklab, ${base}, #fff ${(sel % 4) * 13}%)`, flexShrink: 0 }}></span>
          <span style={{ fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{faDataLabel(active.name)}</span>
          <span style={{ whiteSpace: 'nowrap' }}>· {kc(active.amount)} · {Math.round((+active.amount || 0) / total * 100)} %</span>
        </div>
      )}
    </div>
  );
}

// ── item editor: rows (name, amount, recurring toggle, delete) + add + suggest ──
function ItemEditor({ list, setList, accent, suggest, addLabel }) {
  const [name, setName] = usePl('');
  const [amount, setAmount] = usePl('');
  // the suggestion picked from the chips; while its name is left as suggested the
  // Czech key is stored, so the item keeps following the interface language
  const [picked, setPicked] = usePl(null);
  const amountRef = React.useRef(null);
  const update = (i, patch) => setList(list.map((it, k) => k === i ? { ...it, ...patch } : it));
  const remove = (i) => setList(list.filter((_, k) => k !== i));
  const add = (nm, amt, rec) => {
    const a = faAmount(amt);
    if (!String(nm).trim() || !a) return false;
    setList([...list, { name: String(nm).trim(), amount: a, recurring: rec !== false }]);
    return true;
  };
  const commit = () => {
    const nm = picked && name.trim() === L(picked) ? picked : name;
    if (add(nm, amount, true)) { setName(''); setAmount(''); setPicked(null); }
  };
  const pickSuggestion = (s) => {
    // Suggestions are labels, not fixed-price presets. Let the user enter the
    // real amount instead of auto-adding a default like 90 Kč.
    setName(L(s)); setPicked(s);
    setAmount('');
    setTimeout(() => amountRef.current && amountRef.current.focus(), 0);
  };
  const used = new Set(list.map(it => it.name));
  const chips = (suggest || []).filter(s => !used.has(s) && !used.has(L(s)));

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
      {list.map((it, i) => (
        <div key={i} className="fa-item">
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontFamily: 'var(--sans)', fontSize: 13.5, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{faDataLabel(it.name)}</span>
            {it.recurring === false && <span className="fa-item-once">{L('jen tento měsíc')}</span>}
          </span>
          <button className={'fa-rec' + (it.recurring !== false ? ' on' : '')} title={L('Opakuje se měsíčně')} aria-label={Lf('Opakuje se měsíčně – {n}', { n: faDataLabel(it.name) })} aria-pressed={it.recurring !== false}
            onClick={() => update(i, { recurring: it.recurring === false })}>
            <Icon name="repeat" size={13} stroke={2} />
          </button>
          <PlanAmount value={it.amount} label={Lf('Částka – {n}', { n: faDataLabel(it.name) })} onChange={v => update(i, { amount: v })} />
          <button className="fa-item-del" onClick={() => remove(i)} aria-label={Lf('Smazat – {n}', { n: faDataLabel(it.name) })}><Icon name="trash" size={15} stroke={1.7} /></button>
        </div>
      ))}

      {chips.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
          <span style={{ fontFamily: 'var(--sans)', fontSize: 11, color: 'var(--ink-faint)', alignSelf: 'center' }}>{L('Návrhy')}:</span>
          {chips.map(s => (
            <button key={s} className="fa-chip" onClick={() => pickSuggestion(s)}>
              <Icon name="plus" size={11} stroke={2.4} /> {L(s)}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 7, marginTop: 4 }}>
        <input className="fa-input" value={name} placeholder={L('Název položky')} aria-label={L('Název položky')} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && commit()} style={{ flex: 1.4 }} />
        <input ref={amountRef} className="fa-input" type="text" inputMode="decimal" value={amount} placeholder={L('Částka (Kč)')} aria-label={L('Částka (Kč)')} onChange={e => setAmount(e.target.value)} onKeyDown={e => e.key === 'Enter' && commit()} style={{ flex: 1, minWidth: 0 }} />
        <button className="fa-input-btn" onClick={commit} style={{ ['--accent']: accentVar(accent) }}>{L('Přidat')}</button>
      </div>
    </div>
  );
}

// amount of a plan item, edited in place: tap it, type, then Enter or leave the field (Esc cancels)
function PlanAmount({ value, label, onChange }) {
  const [draft, setDraft] = usePl(null);
  const cancelRef = React.useRef(false);
  const shown = draft != null ? draft : fmt(value);
  const save = () => {
    const v = faAmount(draft);
    if (!cancelRef.current && draft != null && v > 0 && v !== value) onChange(v);
    cancelRef.current = false;
    setDraft(null);
  };
  return (
    <span className="fa-item-amt">
      <input type="text" inputMode="decimal" aria-label={label} value={shown}
        style={{ width: (Math.max(String(shown).length, 3) + 0.5) + 'ch' }}
        onFocus={e => { const el = e.target; setDraft(String(value)); setTimeout(() => el.select(), 0); }}
        onChange={e => setDraft(e.target.value.replace(/[^\d.,\s]/g, ''))}
        onBlur={save}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') { cancelRef.current = true; e.currentTarget.blur(); }
        }} />
      Kč
    </span>
  );
}

Object.assign(window, { Plan, PlanRibbon, StructureBar, ItemEditor });
