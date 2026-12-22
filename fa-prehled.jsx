// fa-prehled.jsx — the Přehled (overview) screen: the month in glass standing on the
// card with its numbers, the latest expenses, the goals as trees and the income.

function Prehled({ go, ratios, month, setMonth, expenses = [], deleteExpense, onEditExpense, onAllExpenses, allExpenses = [], profile, setProfile, onDefaultPlan, onAdd, onPay, onPour, onChanged }) {
  const a = APP;
  const real = !!(profile && !profile.demo), first = faFirstMonth();
  if (real && first && month < first) return (
    <div className="fa-screen">
      <ScreenHeader title={L('Přehled')} right={<MonthPill month={month} setMonth={setMonth} ratios={ratios} go={go} />} />
      <MonthAway month={month} setMonth={setMonth} />
      <Card style={{ textAlign: 'center' }}>
        <h2 className="fa-cardtitle">{L('Tady ještě nic není')}</h2>
        <p className="fa-glass-key">{Lf('Začínáš měsícem {m}. Starší výdaj sem dostaneš, když mu v zápisu změníš datum.', { m: faMonthInText(first) })}</p>
      </Card>
    </div>
  );
  // an empty plan: the split chosen in onboarding goes into it in one tap
  const offer = !!onDefaultPlan && !a.allocated && faCanUseDefaultPlan(month);
  const glass = faMonthGlass();
  return (
    <div className="fa-screen">
      <ScreenHeader
        title={L('Přehled')}
        right={<MonthPill month={month} setMonth={setMonth} ratios={ratios} go={go} />}
      />

      <MonthAway month={month} setMonth={setMonth} />
      {real && month === faCurrentMonth() && <MonthTurn expenses={allExpenses} go={go} />}
      <BackupReminder />

      {/* ── The month in glass, standing on the card that says it in numbers ── */}
      <FaStageSlot>{wide => <MoneyGlass parts={glass} wide={wide} onPick={k => (k === 'free' ? go('plan') : onAllExpenses(k))} />}</FaStageSlot>
      <Card pad={0} style={{ overflow: 'hidden', marginBottom: 26 }} className="fa-slab fa-slab-hero">
        <div style={{ padding: '16px 18px 18px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
            <h2 className="fa-cardtitle" style={{ fontSize: 20 }}>{faLabel(L('Tvůj měsíc ve skle'), L('Lektvary měsíce'))}</h2>
            <MonthChip />
          </div>
          <FirstTime id="nadoby" after={<p className="fa-glass-key">{a.allocated
            ? L('Šířka nádoby je podíl z příjmu, hladina to, co zbývá. Budoucí já se naopak plní.')
            : L('Nádoby jsou široké podle tvého rozdělení. Naplní se, až měsíci dáš plán.')}</p>} />
          {(a.allocated > 0 || a.spentTotal > 0) && <div className="fa-plan-actual" style={{ marginTop: 14 }}><PlanActualRows month={month} glass onPour={real ? onPour : null} /></div>}
          <div className="fa-allot">
            <span>{L('Rozděleno')} <strong>{kc(a.allocated)}</strong></span>
            <span>{L('Zbývá rozdělit')} <strong>{kc(a.remaining)}</strong></span>
          </div>
          {offer ? (
            <div className="fa-plan-offer">
              <p>{Lf('Plán na {m} je zatím prázdný. Začni svým rozdělením — po položkách ho rozepíšeš později.', { m: faMonthInText(month) })}</p>
              <button className="fa-cta fa-cta-solid fa-plan-offer-btn" onClick={ev => onDefaultPlan(ev.detail === 0)}>
                <Icon name="check" size={16} stroke={2.2} /> {Lf('Zapsat {r} do plánu', { r: faRatioText(ratios) })}
              </button>
            </div>
          ) : !a.allocated && (
            <p style={{ textAlign: 'center', margin: '10px auto 0', maxWidth: 270, fontFamily: 'var(--sans)', fontSize: 12.5, lineHeight: 1.45, color: 'var(--ink-soft)' }}>
              {L('Další krok: v Plánu rozepiš, co patří do Potřebných — nájem, energie, jídlo.')}
            </p>
          )}
        </div>
        <button className="fa-cta" onClick={() => go('plan')}>
          {a.allocated ? L('Upravit měsíční plán') : L('Rozepsat měsíční plán')} <Icon name="chevron" size={16} stroke={2} />
        </button>
      </Card>

      {real && <Payments month={month} expenses={expenses} onPay={onPay} onChanged={onChanged} />}

      {/* ── Poslední výdaje (uživatelské one-off) ─────────────── */}
      <RecentExpenses expenses={expenses} all={allExpenses.length} onDelete={deleteExpense} onEdit={onEditExpense} onAll={onAllExpenses} month={month} />

      {real && month === faCurrentMonth() && <WishShelf onBuy={w => onAdd({ name: w.name, amount: w.amount, cat: w.cat, wish: w.id })} />}

      {/* ── The goals as a small stand of trees, with their list ── */}
      <div className="fa-duo">
        <GoalForest goals={a.reserves.goals} height={2.05} onPick={() => go('cile')} />
        <YearGoals go={go} real={!!(profile && !profile.demo)} onChanged={() => setProfile && setProfile(loadFaProfile())} />
      </div>

      {/* ── Zdroje příjmu (roční, sloupcový graf); one source has nothing to compare ── */}
      {a.incomeSources.length > 1 && <React.Fragment>
      <SectionLabel>{L('Zdroje příjmu')}</SectionLabel>
      <Card style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontFamily: 'var(--sans)', fontSize: 12, color: 'var(--ink-soft)' }}>{L('Celkem')} · {L('ročně')}</span>
          <span style={{ fontFamily: 'var(--title)', fontSize: 23, fontWeight: 600, color: 'var(--ink)' }}>{kc(a.incomeSources.reduce((s, x) => s + faYearly(x), 0))}</span>
        </div>
        <SourceBars sources={a.incomeSources} />
      </Card>
      </React.Fragment>}
    </div>
  );
}

// one word on the month: within its plan, over it, or not planned yet
function MonthChip() {
  // spending past the plan; putting more aside for "Future me" is not
  const anyOver = APP.categories.some(c => c.key !== 'budouci' && c.spent > c.planned);
  // with no plan yet nothing can be over it, even once there are expenses
  const nothing = !APP.allocated, past = APP.month < faCurrentMonth();
  return (
    <Chip tone={nothing ? 'calm' : anyOver ? 'over' : 'ok'}>
      <Icon name={nothing ? 'leaf' : anyOver ? 'alert' : 'check'} size={13} stroke={2.2} /> {nothing ? L('zatím bez plánu') : anyOver ? L('nad plán') : past ? L('vešel se do plánu') : L('v plánu')}
    </Chip>
  );
}

// ── Plán a skutečnost — the month's plan per category and what was used of it.
// Expenses use up the plan; for "Future me" the expenses and goal deposits are
// what was put aside, and more than planned is good news, not a warning.
// The Overview and the Reflection show these same rows, so their numbers agree.
function PlanActual({ month }) {
  if (!APP.allocated && !APP.spentTotal) return null;
  return (
    <div style={{ marginBottom: 22 }}>
      <Card>
        <h2 className="fa-cardtitle" style={{ fontSize: 19, marginBottom: 14 }}>{L('Plán a skutečnost')}</h2>
        <div className="fa-plan-actual"><PlanActualRows month={month} /></div>
      </Card>
    </div>
  );
}

// glass: the vessels above already show how full each part is, so no bars repeat it
function PlanActualRows({ month, glass, onPour }) {
  const a = APP;
  // the days left in the month shown, today included (only while it is the current one)
  const today = new Date();
  // a month begun in its middle has part of the money already spent, unwritten: no daily figure yet
  const daysLeft = month === faCurrentMonth() && !faBegunLate(month) ? new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate() + 1 : 0;
  return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: glass ? 11 : 14 }}>
        {a.categories.map((c, i) => {
          const future = c.key === 'budouci';
          const over = c.spent > c.planned;
          const pct = c.planned > 0 ? Math.round(c.spent / c.planned * 100) : c.spent > 0 ? 101 : 0;
          const note = faLeftNote(c);
          const tone = over && a.allocated ? (future ? 'var(--moss-deep)' : 'var(--clay)') : 'var(--ink-soft)';
          return (
            <div key={c.key} data-cat={c.key}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: glass ? 0 : 6 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: accentVar(c.accent), flexShrink: 0 }} />
                  <span style={{ fontFamily: 'var(--sans)', fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>{L(c.name)}</span>
                </span>
                <span className="fa-pa-note" style={{ fontFamily: 'var(--sans)', fontSize: 12, fontWeight: 600, color: tone, whiteSpace: 'nowrap' }}>{note}</span>
              </div>
              {!glass && <Bar pct={future ? Math.min(pct, 100) : pct} color={accentVar(c.accent)} h={7} delay={140 + i * 80} />}
              <div className="fa-pa-used" style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', marginTop: glass ? 2 : 5, marginLeft: glass ? 16 : 0 }}>
                {future ? Lf('odloženo {a} z {b}', { a: kc(c.spent), b: kc(c.planned) }) : Lf('utraceno {a} z {b}', { a: kc(c.spent), b: kc(c.planned) })}
              </div>
              {over && !future && a.allocated > 0 && onPour && faPourSources(c.key).length > 0 && (
                <button type="button" className="fa-ghostbtn fa-pour-open" onClick={() => onPour(c.key)}>{L('Dolít z jiné nádoby')}</button>
              )}
              {c.key === 'radost' && daysLeft > 1 && Math.floor(c.left / daysLeft) > 0 && (
                <div className="fa-pa-day" style={glass ? { marginLeft: 16 } : null}>{Lf('Do konce měsíce to vychází na {v} denně.', { v: kc(Math.floor(c.left / daysLeft)) })}</div>
              )}
            </div>
          );
        })}
      </div>
  );
}

// the app was first opened in this month, after its first days
function faBegunLate(month) {
  const p = loadFaProfile(), d = p && !p.workshop && p.created ? new Date(p.created) : null;
  return !!d && faMonthKey(d) === month && d.getDate() > 5;
}

// ── Category row (inside the merged "Měsíční rozhodnutí" card) ──────────
function CategoryRow({ c, index }) {
  const overflow = c.ofTarget > 100;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <Medallion icon={c.icon} accent={c.accent} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 style={{ fontFamily: 'var(--serif)', fontSize: 19, color: 'var(--ink)', fontWeight: 500, margin: 0, whiteSpace: 'nowrap' }}>{L(c.name)}</h3>
            <Chip tone={c.tone}>{L(c.status)}</Chip>
          </div>
          <div style={{ fontFamily: 'var(--sans)', fontSize: 12, color: 'var(--ink-soft)', marginTop: 2, whiteSpace: 'nowrap' }}>{Lf('Cíl {p} % · {v}', { p: c.targetPct, v: kc(c.target) })}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 21, color: 'var(--ink)', lineHeight: 1 }}>{fmt(c.actual)}</div>
          <div style={{ fontFamily: 'var(--sans)', fontSize: 11, color: 'var(--ink-soft)', marginTop: 3, whiteSpace: 'nowrap' }}>{Lf('{p} % z příjmu', { p: c.incomePct })}</div>
        </div>
      </div>
      <Bar pct={c.ofTarget} color={accentVar(c.accent)} delay={180 + index * 80} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 9 }}>
        <Icon name={overflow ? 'alert' : 'check'} size={14} stroke={2}
          color={overflow ? 'var(--clay)' : c.tone === 'under' ? 'var(--honey-deep)' : 'var(--moss)'} />
        <span style={{ fontFamily: 'var(--sans)', fontSize: 12.5, color: 'var(--ink-soft)' }}>{faCatNote(c)}</span>
      </div>
    </div>
  );
}

// ── Small bits ──────────────────────────────────────────────────────────
function Stat({ label, value, accent }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', marginBottom: 3 }}>{label}</div>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 19, color: accent ? 'var(--moss-deep)' : 'var(--ink)', fontWeight: 500 }}>{value}</div>
    </div>
  );
}

function ScreenHeader({ title, right }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px 12px', margin: '4px 4px 16px' }}>
      <div style={{ minWidth: 0 }}>
        <h1 className="fa-title" style={{ fontFamily: 'var(--title)', fontSize: 'clamp(27px, 8.6vw, 33px)', fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: -0.4, overflowWrap: 'break-word' }}>{title}</h1>
      </div>
      {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
    </div>
  );
}

function MonthPill({ month, setMonth, ratios, go }) {
  const [open, setOpen] = React.useState(false);
  const current = faCurrentMonth();
  const shown = faParseMonth(month);
  const [year, setYear] = React.useState(() => faMonthParts(shown).y);
  React.useEffect(() => { if (open) setYear(faMonthParts(shown).y); }, [open, shown]);
  // Escape closes the picker, like every other sheet
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const first = open ? faFirstMonth() : null;
  const r = ratios || { nutne: 50, budouci: 20, radost: 30 };
  const pick = (key) => { setMonth(key); setOpen(false); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, position: 'relative' }}>
      <button className="fa-pill-btn" onClick={() => setMonth && setOpen(o => !o)} style={{ cursor: setMonth ? 'pointer' : 'default' }}
        aria-haspopup={setMonth ? 'true' : undefined} aria-expanded={setMonth ? open : undefined}>
        {faMonthLabel(shown)}{setMonth && <Icon name="chevron" size={13} stroke={2} style={{ transform: 'rotate(90deg)', marginLeft: 2 }} />}
      </button>
      <button className="fa-ratio-pill" onClick={() => go && go('vice')} style={{ cursor: go ? 'pointer' : 'default', border: 'none' }}>
        {r.nutne} / {r.radost} / {r.budouci}
      </button>
      {open && (
        <React.Fragment>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
          <div className="fa-month-pop" role="dialog" aria-label={L('Vyber měsíc')}>
            <div className="fa-month-year">
              <button onClick={() => setYear(y => y - 1)} aria-label={L('Předchozí rok')}>‹</button>
              <span>{year}</span>
              <button onClick={() => setYear(y => y + 1)} aria-label={L('Další rok')}>›</button>
            </div>
            {FA_MONTHS.map((mn, i) => {
              const key = year + '-' + String(i + 1).padStart(2, '0');
              return (
                <button key={mn} data-on={key === shown} data-now={key === current} data-before={!!first && key < first} onClick={() => pick(key)}>{faMonthName(i + 1)}</button>
              );
            })}
            {shown !== current && (
              <button className="fa-month-now" onClick={() => pick(current)}>{L('Zpět na aktuální měsíc')}</button>
            )}
          </div>
        </React.Fragment>
      )}
    </div>
  );
}

// ── Year goals: snake-fill progress bars, auto from Cíle + add your own ──
// fill renders at value immediately (robust); transition covers live changes
function SnakeBar({ pct, color, h = 13, delay = 140 }) {
  const w = Math.min(pct, 100);
  return (
    <div style={{ position: 'relative', height: h, borderRadius: 999, background: 'var(--bar-track)', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', top: 0, bottom: 0, left: 0, width: `${w}%`, borderRadius: 999,
        background: `linear-gradient(90deg, color-mix(in oklab, ${color}, #fff 14%), ${color})`,
        transition: 'width 1.1s cubic-bezier(.2,.8,.2,1)',
        boxShadow: `inset 0 1px 1px rgba(255,255,255,0.35)`,
      }}>
        <span style={{
          position: 'absolute', right: 2, top: '50%', width: h - 6, height: h - 6,
          transform: 'translateY(-50%)', borderRadius: '50%',
          background: 'color-mix(in oklab, ' + color + ', #fff 30%)',
          boxShadow: '0 0 5px color-mix(in oklab, ' + color + ', transparent 40%)',
          opacity: w > 4 ? 1 : 0,
        }} />
      </div>
    </div>
  );
}

// Year goals — the same goals as on the Cíle screen (fa.goals), shown as filling
// "snakes". Tapping one opens Cíle, where deposits are made; a new goal added here
// is a real goal too. (Older versions kept these in a separate store that could
// never grow; faMigrateYearGoals() moves them into fa.goals.)
function YearGoals({ go, real, onChanged }) {
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState('');
  const [target, setTarget] = React.useState('');
  const accents = ['blush', 'sage', 'honey', 'moss'];

  const goals = APP.reserves.goals;

  const commit = () => {
    const t = faAmount(target);
    if (!name.trim() || !t) return;
    const list = loadFaGoals();
    saveFaGoals([...list, { id: Date.now(), name: name.trim(), target: t, saved: 0, icon: 'mountain', accent: accents[list.length % accents.length], kind: 'custom' }]);
    setName(''); setTarget(''); setAdding(false);
    if (onChanged) onChanged();
  };
  const open = (e) => { if (e.type === 'click' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('cile'); } };

  return (
    <Card pad={0} className="fa-slab" style={{ overflow: 'hidden' }}>
      <div className="fa-goals-head">
        <h2 className="fa-cardtitle">{faLabel(L('Tvůj malý les'), L('Tvé malé trezory'))}</h2>
        <button className="fa-textbtn" onClick={() => go('cile')}>{L('Detail')}</button>
        <p>{goals.length ? <React.Fragment>{L('Naspořeno')} <strong>{kc(APP.reserves.total)}</strong> {Lf('z cíle {v}', { v: kc(APP.reserves.goalTotal) })}</React.Fragment> : L('Zasaď první cíl a strom začne růst.')}</p>
      </div>
      {goals.map((g, i) => {
        const pct = g.target > 0 ? Math.min(Math.round(g.saved / g.target * 100), 999) : 0;
        const done = pct >= 100;
        return (
          <div key={(g.id || g.name) + '|' + i} className="fa-listrow" role="button" tabIndex={0} onClick={open} onKeyDown={open}
            style={{ borderTop: '1px solid var(--card-line)', cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <Medallion icon={g.icon} accent={g.accent} size={34} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 16, color: 'var(--ink)', fontWeight: 500, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{faDataLabel(g.name)}</div>
                <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 1, whiteSpace: 'nowrap' }}>{Lf('{a} z {b}', { a: kc(g.saved), b: kc(g.target) })}</div>
              </div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 18, color: done ? 'var(--moss-deep)' : accentText(g.accent), whiteSpace: 'nowrap' }}>{pct}&nbsp;%</div>
            </div>
            <SnakeBar pct={pct} color={accentVar(g.accent)} delay={160 + i * 90} />
          </div>
        );
      })}

      {real && (adding ? (
        <div style={{ borderTop: goals.length ? '1px dashed var(--card-line)' : 'none', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input className="fa-input" autoFocus value={name} placeholder={L('Název cíle')} aria-label={L('Název cíle')}
            onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && commit()} />
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="fa-input" type="text" inputMode="decimal" value={target} placeholder={L('Cílová částka (Kč)')} aria-label={L('Cílová částka (Kč)')}
              onChange={e => setTarget(e.target.value)} onKeyDown={e => e.key === 'Enter' && commit()} style={{ flex: 1, minWidth: 0 }} />
            <button className="fa-input-btn" onClick={commit}>{L('Uložit')}</button>
            <button className="fa-input-btn ghost" onClick={() => { setAdding(false); setName(''); setTarget(''); }}>{L('Zrušit')}</button>
          </div>
        </div>
      ) : (
        <button className="fa-addgoal" onClick={() => setAdding(true)}>
          <span className="fa-addgoal-plus"><Icon name="plus" size={15} stroke={2.2} /></span>
          {L('Přidat cíl, který chceš sledovat')}
        </button>
      ))}
    </Card>
  );
}

// growth ring with sprout — used for reserves
function GrowthMark({ pct }) {
  const size = 52, r = 22, c = 2 * Math.PI * r;
  const grow = true; // resting state = drawn
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--bar-track)" strokeWidth={5} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--brand)" strokeWidth={5} strokeLinecap="round"
          strokeDasharray={`${grow ? (pct/100)*c : 0} ${c}`} style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="sprout" size={22} stroke={1.7} color="var(--brand)" />
      </div>
    </div>
  );
}

// ── income-source columns — tap a column to focus it (others dim) and see
// the monthly amount; tap again to go back to yearly view ───────────────
// a repeating income counts twelve times a year, a one-off once
const faYearly = s => s.amount * (s.recurring === false ? 1 : 12);
function SourceBars({ sources }) {
  const [sel, setSel] = React.useState(null);
  const tot = sources.reduce((s, x) => s + faYearly(x), 0) || 1;
  const max = Math.max(...sources.map(faYearly)) || 1;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, marginTop: 12, padding: '0 2px' }}>
      {sources.map((s, i) => {
        const h = Math.round(26 + (faYearly(s) / max) * 74);
        const on = sel === i;
        return (
          <button type="button" key={i} className="fa-bar-col" data-dim={sel != null && !on} aria-pressed={on}
            onClick={() => setSel(on ? null : i)}
            style={{ flex: 1, minWidth: 0 }}>
            <span className="fa-bar-pct" style={on ? { color: 'var(--ink)', fontWeight: 700 } : null}>{Math.round(faYearly(s) / tot * 100)}&nbsp;%</span>
            <span className="fa-bar-track2">
              <span className="fa-bar-fill" data-on={on} style={{ height: `${h}%`, ['--c']: `var(--src-${i % 4 + 1})` }}>
                <span className="fa-bar-cap" />
              </span>
            </span>
            <span className="fa-bar-name">{faDataLabel(s.name)}</span>
            <span className="fa-bar-amt" style={on ? { color: 'var(--brand)', fontWeight: 700 } : null}>
              {on && s.recurring !== false ? `${fmt(s.amount)}\u00A0${L('Kč/měs')}` : `${fmt(faYearly(s))}\u00A0Kč`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

Object.assign(window, { Prehled, PlanActual, MonthChip, ScreenHeader, GrowthMark, YearGoals, SnakeBar, SourceBars });

// ── a quiet reminder to save a backup (rules: faBackupDue in fa-store.jsx) ──
// In Safari on an iPhone it also points to the home screen, where the app keeps
// its data apart from Safari's seven-day clean-up.
function BackupReminder() {
  const [due, setDue] = React.useState(() => faBackupReminderNow());
  const [msg, setMsg] = React.useState('');
  const [home, setHome] = React.useState(false);
  const opener = React.useRef(null);
  if (!due && !msg) return null;
  const safari = faDevicePlatform() === 'ios' && !faStandalone();
  const save = () => {
    const ok = faSaveBackup();
    setMsg(ok ? L('Záloha se stáhla. Ulož si ji na bezpečné místo.') : L('Zálohu se nepodařilo vytvořit.'));
    if (ok) setDue(null);
  };
  const hide = () => { saveFaBackupReminder({ ...loadFaBackupReminder(), hiddenAt: Date.now() }); setDue(null); };
  return (
    <div className="fa-remind-wrap">
      {due && (
        <section className="fa-remind" aria-labelledby="fa-remind-t">
          <Medallion icon="vault" accent="sage" size={36} />
          <div className="fa-remind-body">
            <h2 id="fa-remind-t" className="fa-remind-t">{due.never ? L('Zatím nemáš zálohu') : Lf('Naposledy zálohováno před {n} dny', { n: due.days })}</h2>
            <p className="fa-remind-s">{safari
              ? L('Safari může data webu smazat, když ho sedm dní neotevřeš. Záloha a aplikace na ploše je ochrání.')
              : L('Data jsou jen v tomto prohlížeči. Záloha je pojistka i cesta na jiné zařízení.')}</p>
            <div className="fa-remind-actions">
              <button type="button" className="fa-ghostbtn" onClick={save}><Icon name="leaf" size={15} stroke={1.9} /> {L('Zálohovat')}</button>
              {safari && <button type="button" className="fa-textbtn" onClick={e => { opener.current = e.currentTarget; setHome(true); }}>{L('Na plochu telefonu')}</button>}
            </div>
          </div>
          <button type="button" className="fa-remind-x" aria-label={L('Skrýt připomínku zálohy')} onClick={hide}>
            <Icon name="close" size={16} stroke={2} />
          </button>
        </section>
      )}
      {msg && <p className="fa-remind-msg" role="status">{msg}</p>}
      {safari && <HomeScreenSheet open={home} onClose={() => { setHome(false); const el = opener.current; if (el) setTimeout(() => { try { el.isConnected && el.focus(); } catch (e) {} }, 0); }} />}
    </div>
  );
}
