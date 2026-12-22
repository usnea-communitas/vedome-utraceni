// fa-screens.jsx — Cíle, Plán, Tipy, Reflexe, Více screens.

const { useState: useS2 } = React;

// ════════════════════════════════════════════════════════════════════
// CÍLE — reserves & savings goals, each a "growing plant"
// ════════════════════════════════════════════════════════════════════
function Cile({ ratios, profile, onToast, onReached, onChanged }) {
  const real = profile && !profile.demo;
  const [, bump] = useS2(0);
  const [adding, setAdding] = useS2(false);
  const [openId, setOpenId] = useS2(null);
  const r = APP.reserves;
  const totalPct = r.goalTotal > 0 ? Math.round(r.total / r.goalTotal * 100) : 0;
  const empty = r.goals.length === 0;
  const mutate = (fn) => { if (!real) return; saveFaGoals(fn(loadFaGoals())); faHydrate(ratios); bump(x => x + 1); };
  const addGoal = (g) => mutate(list => [...list, g]);
  const removeGoal = (id) => { mutate(list => list.filter(g => g.id !== id)); setOpenId(null); };
  const editGoal = (id, patch) => mutate(list => list.map(g => g.id === id ? { ...g, ...patch } : g));
  // puts money into a goal, or takes some out (amount below zero); Undo is on the toast
  const deposit = (g, amount) => {
    const id = g.id;
    if (!real) return;
    // dated today like an expense, so it counts towards "Future me" of this month
    const entry = faMoveGoalMoney(id, amount, faTodayIso());
    if (!entry) return;
    if (faJustReached(id, entry)) onReached(id);
    faHydrate(ratios); bump(x => x + 1);
    if (onToast) onToast({ kind: 'goal', entry, name: g.name, at: entry.ts });
    if (amount > 0) try { window.dispatchEvent(new CustomEvent('fa-goal-deposit', { detail: { id } })); } catch (e) {}
  };
  const deposits = real ? loadFaDeposits() : [];
  const plant = (id, day) => { mutate(list => list.map(g => { const { done, ...rest } = g; return g.id !== id ? g : day ? { ...rest, done: day } : rest; })); setOpenId(null); if (onChanged) onChanged(); };
  // a tap on a tree opens its card and brings it into view
  const toGoal = (g) => {
    const id = g.id || g.name;
    if (real) setOpenId(id);
    setTimeout(() => { const el = document.querySelector('[data-goal="' + id + '"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: faStill() ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); } }, 30);
  };
  return (
    <div className="fa-screen">
      <ScreenHeader title={L('Cíle')} />

      <FaStageSlot>{wide => <GoalForest goals={r.goals} wide={wide} height={empty ? 1.7 : 2.6} onPick={toGoal} />}</FaStageSlot>
      {empty ? (
      <Card pad={0} className="fa-slab fa-slab-hero" style={{ overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '22px 22px 24px', textAlign: 'center' }}>
          <h2 className="fa-cardtitle">{L('Zasaď svůj první cíl')}</h2>
          <p style={{ fontFamily: 'var(--sans)', fontSize: 13, color: 'var(--ink-soft)', margin: '8px auto 0', maxWidth: 260, lineHeight: 1.5 }}>{L('Každý cíl je strom. Poroste s každou naspořenou korunou, až dosáhne vrcholu své tyče.')}</p>
          {real && !adding && (
            <button className="fa-cta fa-cta-solid" style={{ marginTop: 16 }} onClick={() => setAdding(true)}>
              {L('Přidat cíl')} <Icon name="chevron" size={16} stroke={2} />
            </button>
          )}
        </div>
      </Card>
      ) : (
      <Card pad={0} className="fa-slab fa-slab-hero" style={{ overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '14px 20px 18px', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--title)', fontSize: 40, color: 'var(--ink)', fontWeight: 600, lineHeight: 1 }}>{fmt(r.total)}<span style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 600, color: 'var(--ink-soft)' }}> Kč</span></div>
          <div style={{ fontFamily: 'var(--sans)', fontSize: 13, color: 'var(--ink-soft)', margin: '6px 0 14px' }}>{Lf('z cíle {v}', { v: kc(r.goalTotal) })}</div>
          <Bar pct={totalPct} color="var(--brand)" h={11} />
        </div>
        <div style={{ height: 1, margin: '0 20px', background: 'linear-gradient(90deg, transparent, var(--card-line) 18%, var(--card-line) 82%, transparent)' }} />
        <div style={{ display: 'flex', padding: '14px 8px' }}>
          <HeroStat label={L('Aktivní cíle')} value={r.goals.length} />
          <div style={{ width: 1, background: 'var(--card-line)' }} />
          {r.investPct > 0 && <React.Fragment><HeroStat label={L('Investováno')} value={r.investPct + '\u00A0%'} accent="honey" />
          <div style={{ width: 1, background: 'var(--card-line)' }} /></React.Fragment>}
          <HeroStat label={L('Zbývá splnit')} value={kc(r.remainingToGoal)} />
        </div>
      </Card>
      )}

      <FirstTime id="strom" level={2} card />
      {!empty && (
        <SectionLabel action={real ? L('Přidat cíl') : null} onAction={real ? () => setAdding(true) : undefined}>{faLabel(L('Tvůj malý les'), L('Tvé malé trezory'))}</SectionLabel>
      )}
      {adding && <AddGoalForm onAdd={addGoal} onClose={() => setAdding(false)} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        {r.goals.map((g, i) => (
          <GoalCard key={g.id || g.name} g={g} i={i} real={real}
            open={openId === (g.id || g.name)}
            onToggle={() => setOpenId(openId === (g.id || g.name) ? null : (g.id || g.name))}
            pace={real ? faGoalPace(g, deposits, faCurrentMonth()) : null}
            onDeposit={(v) => deposit(g, v)}
            onEdit={(patch) => editGoal(g.id, patch)}
            onPlant={() => plant(g.id, faTodayIso())}
            onDelete={() => removeGoal(g.id)} />
        ))}
      </div>

      {real && <Grove goals={r.grove || []} onBack={g => plant(g.id, null)} />}

      {APP.extra.total > 0 && (<React.Fragment>
      <SectionLabel>{L('Mimořádné příjmy')}</SectionLabel>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Medallion icon="sun" accent="honey" />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 24, color: 'var(--ink)', fontWeight: 500 }}>{kc(APP.extra.total)}</div>
            <div style={{ fontFamily: 'var(--sans)', fontSize: 12, color: 'var(--ink-soft)', marginTop: 2 }}>{L(APP.extra.note)}</div>
          </div>
        </div>
      </Card>
      </React.Fragment>)}
    </div>
  );
}

// inline add-goal form (presets shared with onboarding)
function AddGoalForm({ onAdd, onClose }) {
  const presets = window.OB_GOALS || [];
  const [key, setKey] = useS2(null);
  const [name, setName] = useS2('');
  const [target, setTarget] = useS2('');
  const pick = (g) => { setKey(g.key); setName(g.key === 'custom' ? '' : L(g.name)); };
  const valid = key && name.trim() && faAmount(target) > 0;
  const commit = () => {
    if (!valid) return;
    const g = presets.find(x => x.key === key);
    onAdd({ id: Date.now(), name: name.trim(), target: faAmount(target), saved: 0, icon: g.icon, accent: g.accent, kind: g.kind });
    onClose();
  };
  return (
    <Card pad={16} style={{ marginBottom: 12 }}>
      <h3 className="fa-cardtitle" style={{ fontSize: 17, marginBottom: 11 }}>{L('Nový cíl')}</h3>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 11 }}>
        {presets.map(g => (
          <button key={g.key} className="fa-onb-chip" data-on={key === g.key} aria-pressed={key === g.key} onClick={() => pick(g)}>{L(g.name)}</button>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <input className="fa-onb-input" type="text" value={name} maxLength={28} placeholder={L('Název cíle')} aria-label={L('Název cíle')}
          onChange={e => setName(e.target.value)} style={{ padding: '11px 13px', fontSize: 14.5 }} />
        <div className="fa-onb-money">
          <input className="fa-onb-input" type="text" inputMode="decimal" value={target} placeholder={L('Cílová částka')} aria-label={L('Cílová částka')}
            onChange={e => setTarget(e.target.value)} style={{ textAlign: 'right', padding: '11px 13px', fontSize: 14.5 }} />
          <span>Kč</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 9, marginTop: 13 }}>
        <button className="fa-cta fa-cta-solid" style={{ flex: 1 }} disabled={!valid} onClick={commit}>{L('Přidat')}</button>
        <button className="fa-ghostbtn" onClick={onClose}>{L('Zrušit')}</button>
      </div>
    </Card>
  );
}

function GoalCard({ g, i, real, open, pace, onToggle, onDeposit, onEdit, onPlant, onDelete }) {
  const pct = g.target > 0 ? Math.round(g.saved / g.target * 100) : 0;
  const [amt, setAmt] = useS2('');
  const [armed, setArmed] = useS2(false); // deleting a goal asks once more
  const [draft, setDraft] = useS2(null);   // { name, target } while the goal is being changed
  React.useEffect(() => { if (!open) { setArmed(false); setDraft(null); } }, [open]);
  const saved = Math.max(0, +g.saved || 0);
  const v = faAmount(amt);
  const commit = () => { if (v > 0) { onDeposit(v); setAmt(''); } };
  const withdraw = () => { if (v > 0 && v <= saved) { onDeposit(-v); setAmt(''); } };
  const draftOk = draft && draft.name.trim() && faAmount(draft.target) > 0;
  const saveDraft = () => {
    if (!draftOk) return;
    // a name left as it was keeps its stored key, so it still follows the language
    const name = draft.name.trim() === faDataLabel(g.name) ? g.name : draft.name.trim();
    onEdit({ name, target: faAmount(draft.target) });
    setDraft(null);
  };
  return (
    <Card pad={16}>
      <div className="fa-goal-head" data-goal={g.id || g.name} role={real ? 'button' : undefined} tabIndex={real ? 0 : undefined} aria-expanded={real ? !!open : undefined}
        onClick={real ? onToggle : undefined}
        onKeyDown={real ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }) : undefined}
        style={{ cursor: real ? 'pointer' : 'default' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <GoalSprout g={g} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontFamily: 'var(--serif)', fontSize: 18, color: 'var(--ink)', fontWeight: 500, margin: 0 }}>{faDataLabel(g.name)}</h3>
          <div style={{ fontFamily: 'var(--sans)', fontSize: 12, color: 'var(--ink-soft)', marginTop: 2 }}>{Lf('{a} z {b}', { a: kc(g.saved), b: kc(g.target) })}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 20, color: accentText(g.accent), lineHeight: 1 }}>{pct} %</div>
          <div style={{ fontFamily: 'var(--sans)', fontSize: 10.5, color: 'var(--ink-faint)', marginTop: 4, whiteSpace: 'nowrap' }}>{g.target > 0 && g.saved >= g.target ? L('splněno') : Lf('zbývá {v}', { v: kc(Math.max(g.target - g.saved, 0)) })}</div>
        </div>
      </div>
      <Bar pct={Math.min(pct, 100)} color={accentVar(g.accent)} delay={160 + i * 90} />
      {pace && <p className="fa-goal-pace">{Lf('Když budeš dál odkládat {v} měsíčně, vychází to na {m}.', { v: kc(pace.monthly), m: faMonthInText(pace.month) })}</p>}
      </div>
      {real && open && !draft && (
        <div className="fa-goal-money">
          <input className="fa-onb-input" type="text" inputMode="decimal" value={amt} placeholder={L('Částka v Kč')} aria-label={L('Částka v Kč')}
            onChange={e => setAmt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') commit(); }} style={{ flex: '1 1 110px', padding: '9px 12px', fontSize: 14, minWidth: 0 }} />
          <button className="fa-ghostbtn" onClick={commit}><Icon name="plus" size={14} stroke={2} /> {L('Vložit')}</button>
          {saved > 0 && <button className="fa-ghostbtn" onClick={withdraw} aria-disabled={v > saved ? 'true' : undefined}>{L('Vybrat')}</button>}
          {v > saved && saved > 0 && <p className="fa-goal-hint" role="status">{Lf('V cíli je {v}, víc z něj vybrat nejde.', { v: kc(saved) })}</p>}
        </div>
      )}
      {real && open && !draft && !armed && (
        <div className="fa-goal-more">
          {g.target > 0 && saved >= g.target && <button className="fa-textbtn" onClick={onPlant}>{L('Přesadit do háje')}</button>}
          <button className="fa-textbtn" onClick={() => setDraft({ name: faDataLabel(g.name), target: String(g.target) })}>{L('Upravit cíl')}</button>
          <button className="fa-textbtn" onClick={() => setArmed(true)} style={{ color: 'var(--clay)' }}>{L('Smazat')}</button>
        </div>
      )}
      {real && open && draft && (
        <form className="fa-goal-edit" onSubmit={e => { e.preventDefault(); saveDraft(); }}>
          <input className="fa-onb-input" type="text" autoFocus value={draft.name} maxLength={28} placeholder={L('Název cíle')} aria-label={L('Název cíle')}
            onChange={e => setDraft({ ...draft, name: e.target.value })} style={{ padding: '10px 13px', fontSize: 14.5 }} />
          <div className="fa-onb-money">
            <input className="fa-onb-input" type="text" inputMode="decimal" value={draft.target} placeholder={L('Cílová částka')} aria-label={L('Cílová částka')}
              onChange={e => setDraft({ ...draft, target: e.target.value })} style={{ textAlign: 'right', padding: '10px 13px', fontSize: 14.5 }} />
            <span>Kč</span>
          </div>
          <div className="fa-goal-money" style={{ marginTop: 0 }}>
            <button type="submit" className="fa-cta fa-cta-solid" style={{ flex: 1 }} disabled={!draftOk}>{L('Uložit změny')}</button>
            <button type="button" className="fa-ghostbtn" onClick={() => setDraft(null)}>{L('Zrušit')}</button>
          </div>
        </form>
      )}
      {real && open && armed && (
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
          <button className="fa-textbtn" onClick={onDelete} style={{ color: 'var(--clay)' }}>{L('Opravdu smazat? Nejde vrátit')}</button>
          <button className="fa-textbtn" onClick={() => setArmed(false)}>{L('Zrušit')}</button>
        </div>
      )}
    </Card>
  );
}

// 3-up stat inside a hero card footer
function HeroStat({ label, value, accent }) {
  return (
    <div style={{ flex: 1, textAlign: 'center', padding: '0 6px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div style={{ fontFamily: 'var(--sans)', fontSize: 'clamp(10px, 3.2vw, 10.5px)', letterSpacing: 0.1, lineHeight: 1.25, color: 'var(--ink-soft)', marginBottom: 3 }}>{label}</div>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 16, color: accent === 'honey' ? 'var(--honey-deep)' : 'var(--ink)', fontWeight: 500, whiteSpace: 'nowrap' }}>{value}</div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// PLÁN lives in fa-plan.jsx (interactive: expandable income + categories,
// add/delete items, recurring, descriptions, structure graphics).
// ════════════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════════════
// TIPY — gentle conscious-spending tips
// ════════════════════════════════════════════════════════════════════
// deeper category explanations (Tipy) — keyed by category key
const CAT_EXPLAIN = {
  nutne: 'Pevný základ života. Patří sem nájem, energie, jídlo, doprava — výdaje, které se opakují a drží tě v bezpečí. Pravidlo 50 / 30 / 20 jim dává polovinu příjmu; když potřebují výrazně víc, podívej se, kde uvolnit tlak.',
  budouci: 'Tvoje budoucí svoboda. Spoření, rezerva a investice, které dnes odkládáš pro sebe zítra. Díky složenému úročení může s časem růst i malá částka — jak, ukáže simulátor.',
  radost: 'Tvoje dnešní radost. Kavárny, výlety, koníčky a drobnosti, co ti dělají život hezčí. Když má radost v plánu své místo, víš, kolik si na ni můžeš dovolit.',
};

function Tipy() {
  return (
    <div className="fa-screen">
      <ScreenHeader title={L('Tipy')} />
      <div style={{ marginTop: 8 }}>
        <SectionLabel>{faLabel(L('Síla složeného úročení'), L('Kouzlo složeného úročení'))}</SectionLabel>
        <div className="fa-invest-note" style={{ marginTop: 0, marginBottom: 12 }}>
          <Icon name="bulb" size={15} stroke={1.7} />
          <div>
          <p style={{ margin: 0 }}>
            {L('Složené úročení znamená, že výnosy samy vydělávají další výnosy. Americký index S&P\u00a0500 vynesl s reinvesticí dividend v letech 1928–2025 průměrně asi 10\u00a0% ročně, před započtením inflace. Graf je zjednodušená ilustrace: minulé výnosy nezaručují budoucí a nejde o investiční doporučení.')}
          </p>
          <SourceLine ids={FA_SECTION_SOURCES.invest} />
          </div>
        </div>
        <InvestSim />
      </div>

      <div style={{ marginTop: 22 }}>
        <SectionLabel>{L('Laskavé rady')}</SectionLabel>
        <p className="fa-lede" style={{ marginTop: 0, marginBottom: 10 }}>{L('Malé návyky s penězi. Klepni na kartu a otoč ji — čeká tě malá zajímavost.')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {APP.tipy.map((t, i) => <TipFlip key={i} t={t} />)}
        </div>
      </div>

      {/* ── Tři kategorie, tři role — hlubší vysvětlení ── */}
      <div style={{ marginTop: 22 }}>
        <SectionLabel>{L('Tři kategorie, tři role')}</SectionLabel>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {APP.categories.map(c => (
            <Card key={c.key} pad={18}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 11 }}>
                <Medallion icon={c.icon} accent={c.accent} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ fontFamily: 'var(--serif)', fontSize: 19, color: 'var(--ink)', fontWeight: 500, margin: 0 }}>{L(c.name)}</h3>
                  <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 1 }}>{L('cíl')} {c.targetPct} % {L('z příjmu')}</div>
                </div>
              </div>
              <p style={{ fontFamily: 'var(--sans)', fontSize: 13.5, lineHeight: 1.55, color: 'var(--ink-soft)', margin: 0 }}>{L(CAT_EXPLAIN[c.key])}</p>
            </Card>
          ))}
        </div>
        <SourceLine ids={FA_SECTION_SOURCES.categories} className="fa-src-pill" />
      </div>

      <p className="fa-note fa-disclaimer">
        {L('Vědomé utrácení je vzdělávací pomůcka, ne finanční poradenství.')} {L('U každého tipu je zdroj a den, kdy jsme ho naposledy ověřili.')}
      </p>
    </div>
  );
}

// flip card: front = tip, back = playful fact / financial literacy
function TipFlip({ t }) {
  const [flipped, setFlipped] = useS2(false);
  const faceBase = { padding: 18 };
  const toggle = () => setFlipped(f => !f);
  return (
    <div className="fa-tip">
    <div className="fa-flip" data-flipped={flipped} role="button" tabIndex={0} aria-pressed={flipped}
      onClick={toggle} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }} style={{ height: 180 }}>
      <div className="fa-flip-inner" style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
        {/* front */}
        <div className="fa-flip-face fa-flip-front" aria-hidden={flipped ? 'true' : undefined} style={{ ...faceBase, justifyContent: 'center', gap: 15, opacity: flipped ? 0 : 1, background: 'var(--card)', border: '1px solid var(--card-line)', boxShadow: 'var(--shadow-card)' }}>
          <div style={{ display: 'flex', gap: 14 }}>
            <Medallion icon={t.icon} accent={t.accent} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 style={{ fontFamily: 'var(--serif)', fontSize: 20, color: 'var(--ink)', fontWeight: 500, margin: '2px 0 6px' }}>{L(t.t)}</h3>
              <p style={{ fontFamily: 'var(--sans)', fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink-soft)', margin: 0 }}>{L(t.d)}</p>
            </div>
          </div>
          <div className="fa-flip-hint"><Icon name="arrow" size={15} stroke={1.9} /> {L('Otoč pro zajímavost')}</div>
        </div>
        {/* back */}
        <div className="fa-flip-face fa-flip-back" aria-hidden={flipped ? undefined : 'true'} style={{ ...faceBase, justifyContent: 'space-between', opacity: flipped ? 1 : 0, background: accentSoft(t.accent), border: '1px solid color-mix(in oklab, ' + accentVar(t.accent) + ', transparent 72%)', boxShadow: 'var(--shadow-card)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
              <Icon name="bulb" size={19} stroke={1.7} color={accentVar(t.accent)} />
              <span style={{ fontFamily: 'var(--sans)', fontSize: 11.5, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: accentText(t.accent) }}>{L(t.factTitle)}</span>
            </div>
            <p style={{ fontFamily: 'var(--serif)', fontSize: 16.5, lineHeight: 1.5, color: 'var(--ink)', margin: 0 }}>{L(t.fact)}</p>
          </div>
          <div className="fa-flip-hint" style={{ color: accentText(t.accent) }}><Icon name="leaf" size={15} stroke={1.8} /> {L('Zpět na tip')}</div>
        </div>
      </div>
    </div>
    <SourceLine ids={t.src} className="fa-src-flap" />
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// REFLEXE — monthly quiz with A/B/C/D answers + a graphic month review
// Each option scores 0–3; total maps to an assessment + tailored tip.
const REFLEX_QUIZ = [
  { q: 'Když tento měsíc přišly peníze, co se dělo?', icon: 'coins', accent: 'honey', opts: [
    { t: 'Hned se rozkutálely, ani nevím kam', s: 0 },
    { t: 'Něco se utratilo, něco zůstalo náhodou', s: 1 },
    { t: 'Většina šla podle plánu', s: 2 },
    { t: 'Nejdřív stranou pro budoucí já, pak zbytek', s: 3 },
  ] },
  { q: 'Jaké to bylo u větších výdajů?', icon: 'blossom', accent: 'blush', opts: [
    { t: 'S úzkostí, často je lituju', s: 0 },
    { t: 'Napětí, ale nějak to šlo', s: 1 },
    { t: 'Klidně — byly promyšlené', s: 2 },
    { t: 'S radostí — bylo jasné, že si je můžu dovolit', s: 3 },
  ] },
  { q: 'Kolik šlo do „Budoucí já" (spoření a investice)?', icon: 'sprout', accent: 'moss', opts: [
    { t: 'Nic, nezbylo', s: 0 },
    { t: 'Pár korun na konci měsíce', s: 1 },
    { t: 'Skoro podle cíle', s: 2 },
    { t: 'Celý cíl, hned po výplatě', s: 3 },
  ] },
  { q: 'Jak to bylo s radostí a drobným potěšením?', icon: 'sun', accent: 'honey', opts: [
    { t: 'Buď vina, nebo úplné odříkání', s: 0 },
    { t: 'Náhodně, bez plánu', s: 1 },
    { t: 'Občas naplánované', s: 2 },
    { t: 'Vědomě naplánovaná, bez výčitek', s: 3 },
  ] },
];

const REFLEX_RESULT = {
  tense:   { key: 'tense',  label: 'Stísněně',   accent: 'clay',  tip: 'Zkus jedinou změnu: hned po výplatě odlož 10 % stranou, než cokoli utratíš. V příští reflexi uvidíš, jak to šlo.' },
  balance: { key: 'balance', label: 'V rovnováze', accent: 'honey', tip: 'Máš pevný základ. Tento měsíc zkus pojmenovat jeden konkrétní cíl a posílat na něj pravidelnou částku. V příští reflexi uvidíš, kam se cíl posunul.' },
  joy:     { key: 'joy',    label: 'S radostí',  accent: 'moss',  tip: 'Krásná práce. Udrž si to: zautomatizuj spoření a dopřej si bez výčitek jednu naplánovanou radost. Můžeš zvážit i mírné zvýšení investic.' },
};
function reflexBand(score, max) {
  const pct = score / max;
  if (pct < 0.42) return REFLEX_RESULT.tense;
  if (pct < 0.75) return REFLEX_RESULT.balance;
  return REFLEX_RESULT.joy;
}

// ── the last six months side by side: what went where, and how each felt ──
// One column per month, stacked by part (the parts keep their colours; the gold
// one sits between the green and the plum, which look alike to some eyes). The
// month shown has its numbers in words under the chart; tapping a column shows
// another month. It appears once two months have something in them.
function MonthsCard({ month, setMonth, expenses }) {
  const list = faRecentMonths(expenses, loadFaDeposits(), loadFaReflexe(), faCurrentMonth(), 6);
  const full = list.filter(m => m.total > 0 || m.answers.length);
  if (full.length < 2) return null;
  const rows = list.slice(list.indexOf(full[0])); // empty months before the first one stay out
  const max = Math.max(...rows.map(m => m.total), 1);
  const cats = ['nutne', 'budouci', 'radost'].map(k => APP.categories.find(c => c.key === k));
  const felt = m => (m.answers.length === REFLEX_QUIZ.length
    ? L(reflexBand(m.answers.reduce((s, a) => s + (+a.s || 0), 0), REFLEX_QUIZ.length * 3).label) : null);
  const inWords = m => cats.map(c => L(c.name) + ' ' + kc(m[c.key])).concat(felt(m) == null ? [] : [L('Reflexe') + ' ' + felt(m)]).join(', ');
  const short = faDateFormat({ month: 'short' });
  const name = key => { const p = faMonthParts(key); return short ? short.format(new Date(p.y, p.m - 1, 1)).replace(/\.$/, '') : String(p.m); };
  const shown = rows.find(m => m.month === month);
  return (
    <Card style={{ marginBottom: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <Icon name="book" size={17} stroke={1.7} color="var(--brand)" />
        <h2 className="fa-cardtitle" style={{ fontSize: 17 }}>{L('Poslední měsíce')}</h2>
      </div>
      <p className="fa-months-lead">{L('Kolik šlo kam. Klepni na měsíc a podívej se na něj zblízka.')}</p>
      <div className="fa-months" role="group" aria-label={L('Poslední měsíce')}>
        {rows.map(m => (
          <button type="button" key={m.month} className="fa-month-col" aria-pressed={m.month === month} title={inWords(m)}
            onClick={() => setMonth(m.month)}>
            <span className="fa-month-stack">
              {cats.map(c => m[c.key] > 0 && <span key={c.key} style={{ height: (m[c.key] / max * 100) + '%', background: accentVar(c.accent) }} />)}
            </span>
            <span className="fa-month-name">{name(m.month)}</span>
            <span className="fa-sr"> – {faMonthLabel(m.month)}: {inWords(m)}</span>
          </button>
        ))}
      </div>
      <dl className="fa-months-legend">
        {cats.map(c => (
          <div key={c.key}>
            <dt><span className="fa-exp-dot" style={{ background: accentVar(c.accent) }} />{L(c.name)}</dt>
            <dd>{shown ? kc(shown[c.key]) : ''}</dd>
          </div>
        ))}
        {shown && felt(shown) != null && (
          <div>
            <dt><span className="fa-exp-dot" />{L('Pocit z reflexe')}</dt>
            <dd>{felt(shown)}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

function Reflexe({ go, month, setMonth, ratios, allExpenses, onGoal }) {
  const mKey = month || APP.month;
  const [answers, setAnswersRaw] = useS2(() => { try { const s = loadFaReflexe(); return (s[mKey] && s[mKey].answers) || {}; } catch (e) { return {}; } });
  const setAnswers = (next) => { setAnswersRaw(next); faNoteMonth(mKey, { answers: next }); };
  const firstOpen = a => REFLEX_QUIZ.findIndex((_, i) => !a[i]);
  const [openQ, setOpenQ] = useS2(() => firstOpen(answers));
  // the answer shows for a moment before its card folds; the keyboard goes on to the next question
  const folding = React.useRef(0);
  React.useEffect(() => () => clearTimeout(folding.current), []);
  const answer = (qi, a) => {
    const next = { ...answers, [qi]: a };
    setAnswers(next);
    clearTimeout(folding.current);
    folding.current = setTimeout(() => {
      const to = firstOpen(next);
      setOpenQ(to);
      const el = document.getElementById('fa-quiz-' + (to < 0 ? qi : to));
      if (el) el.focus({ preventScroll: true });
    }, 260);
  };
  const [fresh, setFresh] = useS2(null); // the month just closed: its ring grows in
  const [, redraw] = useS2(0);
  const now = faMonthNumbers(mKey, allExpenses), before = faMonthNumbers(faAddMonths(mKey, -1), allExpenses);
  const read = now && faMonthFacts(now, before), prev = faAddMonths(mKey, -1), past = loadFaReflexe()[prev];
  const qKeys = Object.keys(answers);
  const answered = qKeys.length;
  const maxScore = REFLEX_QUIZ.length * 3;
  const score = Object.values(answers).reduce((a, b) => a + b.s, 0);
  const done = answered === REFLEX_QUIZ.length;
  const band = reflexBand(score, maxScore);
  return (
    <div className="fa-screen">
      <ScreenHeader title={L('Reflexe')} right={<MonthPill month={mKey} setMonth={setMonth} ratios={ratios} go={go} />} />
      <p className="fa-lede">{L('Odpověz na pár otázek a podívej se, jak ti tento měsíc bylo s penězi.')}</p>
      {past && past.note && <MonthLetter month={prev} note={past.note} />}

      {/* the month in numbers, the same card as on the Overview */}
      <div style={{ marginTop: 10 }}><PlanActual month={mKey} /></div>
      {read && read.facts.length > 0 && (
        <Card style={{ marginBottom: 22 }}>
          <h2 className="fa-cardtitle" style={{ fontSize: 19 }}>{L('Co říkají čísla')}</h2>
          <ul className="fa-facts">{read.facts.map(f => <li key={f}>{f}</li>)}</ul>
        </Card>
      )}

      {/* one question at a time: an answered one folds into a line and the next opens */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
        {REFLEX_QUIZ.map((q, qi) => {
          const a = answers[qi], isOpen = qi === openQ;
          return (
            <Card key={qi} pad={0} className="fa-quiz">
              <h2>
                <button type="button" id={'fa-quiz-' + qi} className="fa-quiz-head" aria-expanded={isOpen} onClick={() => setOpenQ(isOpen ? -1 : qi)}>
                  <Medallion icon={q.icon} accent={q.accent} size={38} />
                  <span>{L(q.q)}{!isOpen && a && <em>{L(q.opts[a.sel].t)}</em>}</span>
                  {a && <Icon name="check" size={17} stroke={2.2} color="var(--brand)" />}
                </button>
              </h2>
              {isOpen && (
                <div role="group" aria-labelledby={'fa-quiz-' + qi} className="fa-quiz-opts">
                  {q.opts.map((o, oi) => {
                    const sel = !!a && a.sel === oi;
                    return (
                      <button key={oi} className="fa-quiz-opt" data-on={sel} aria-pressed={sel} onClick={() => answer(qi, { s: o.s, sel: oi })}>
                        <span className="fa-quiz-letter">{'ABCD'[oi]}</span>
                        <span className="fa-quiz-text">{L(o.t)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* progress + result */}
      <div style={{ marginTop: 22 }}>
        <SectionLabel>{L('Shrnutí měsíce')}</SectionLabel>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {!done ? (
            <p className="fa-quiz-count" role="status"><strong>{answered}/{REFLEX_QUIZ.length}</strong> {L('Odpověz na všechny otázky a ukáže se, jak ti s penězi bylo, i tip na příští měsíc.')}</p>
          ) : (
            <div>
              <div style={{ padding: '22px 20px 18px', textAlign: 'center' }}>
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 15px', borderRadius: 999, background: accentSoft(band.accent), color: accentText(band.accent) }}>
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: accentVar(band.accent) }} />
                    <span style={{ fontFamily: 'var(--sans)', fontSize: 14, fontWeight: 600 }}>{L('Tento měsíc:')} {L(band.label)}</span>
                  </div>
                </div>
              </div>
              <div style={{ padding: '4px 18px 20px' }}>
                <div className="fa-invest-note" style={{ marginTop: 0 }}>
                  <Icon name="bulb" size={16} stroke={1.7} />
                  <div>
                    <div style={{ fontFamily: 'var(--sans)', fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--brand)', marginBottom: 4 }}>{L('Tip na příští měsíc')}</div>
                    <p style={{ margin: 0 }}>{read ? read.tip : L(band.tip)}</p>
                    <p className="fa-advice-note">{L('Vědomé utrácení je vzdělávací pomůcka, ne finanční poradenství.')}</p>
                  </div>
                </div>
                <button className="fa-textbtn" style={{ marginTop: 12 }} onClick={() => { setAnswers({}); setOpenQ(0); }}>{L('Vyplnit znovu')}</button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div style={{ marginTop: 22 }}>
        <FirstTime id="letokruhy" level={2} card />
        <MonthClose key={mKey} month={mKey} expenses={allExpenses} done={done} band={band} onGoal={onGoal}
          onChange={closed => { setFresh(closed ? mKey : null); redraw(n => n + 1); if (closed) setTimeout(() => { const el = [...document.querySelectorAll('.fa-rings')].pop(); if (el) el.scrollIntoView({ block: 'center', behavior: faStill() ? 'auto' : 'smooth' }); }, 60); }} />
        <YearRings month={mKey} setMonth={setMonth} expenses={allExpenses} fresh={fresh} />
        <MonthsCard month={mKey} setMonth={setMonth} expenses={allExpenses} />
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// VÍCE — settings, warmly restyled
// ════════════════════════════════════════════════════════════════════
function Vice({ lang, setLang, theme, setTheme, ratios, setRatios, profile, setProfile, resetAll, go, endWorkshop }) {
  const real = profile && !profile.demo;
  const [sheet, setSheet] = useS2(null); // 'income' | 'security' | 'reminders' | 'home' | 'safety' | 'pwbackup' | 'pwrestore' | null
  const [, bump] = useS2(0);
  // a closed sheet hands the focus back to the row that opened it
  const opener = React.useRef(null);
  const openSheet = (name, el) => { opener.current = el || document.activeElement; setSheet(name); };
  const closeSheet = () => {
    setSheet(null);
    const el = opener.current;
    opener.current = null;
    if (el) setTimeout(() => { try { if (el.isConnected) el.focus(); } catch (e) {} }, 0);
  };
  const refresh = () => { if (setProfile) setProfile(loadFaProfile()); bump(n => n + 1); };
  const sec = loadFaSecurity();
  const rem = loadFaReminders();
  const secLabel = sec ? L('PIN kód') : L('Vypnuto');
  const remLabel = rem.on ? `${L('V kalendáři')} · ${L(rem.freq === 'denně' ? 'Denně' : rem.freq === 'měsíčně' ? 'Měsíčně' : 'Týdně')}` : L('Vypnuto');
  // backup / restore
  const fileRef = React.useRef(null);
  const [dataMsg, setDataMsg] = useS2('');
  const exportBackup = () => {
    const ok = faSaveBackup();
    setDataMsg(ok ? L('Záloha se stáhla. Ulož si ji na bezpečné místo.') : L('Zálohu se nepodařilo vytvořit.'));
  };
  // the quiet reminder on the Overview (faBackupDue in fa-store.jsx)
  const remindOn = !loadFaBackupReminder().off;
  const toggleRemind = () => { saveFaBackupReminder({ ...loadFaBackupReminder(), off: remindOn }); bump(n => n + 1); };
  // a backup with a password waits here while its password is asked for
  const [locked, setLocked] = useS2('');
  const onImportFile = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (faBackupKind(text) === 'encrypted') {
        if (!faCanEncrypt()) { setDataMsg(L('Tento prohlížeč šifrování neumí. Zkus zálohu obnovit v jiném prohlížeči.')); return; }
        setDataMsg(''); setLocked(text); setSheet('pwrestore');
        return;
      }
      const res = faImportData(text);
      if (res.ok) { setDataMsg(L('Data obnovena. Načítám…')); setTimeout(() => location.reload(), 700); }
      else setDataMsg(res.error === 'shape'
        ? L('Záloha je poškozená nebo upravená. Data zůstala beze změny.')
        : L('Tenhle soubor nevypadá jako záloha Vědomého utrácení.'));
    };
    reader.onerror = () => setDataMsg(L('Soubor se nepodařilo přečíst.'));
    reader.readAsText(f);
  };
  // every expense as a table for Excel, Numbers or LibreOffice
  const exportCsv = () => {
    const list = loadFaExpenses();
    if (!list.length) { setDataMsg(L('Zatím tu nejsou žádné výdaje. Až nějaké zapíšeš, půjdou stáhnout jako tabulka.')); return; }
    const ok = faDownload('vedome-utraceni-vydaje-' + faTodayIso() + '.csv', faExpensesCsv(list), 'text/csv;charset=utf-8');
    setDataMsg(ok ? L('Tabulka výdajů se stáhla. Otevřeš ji v Excelu, Numbers nebo LibreOffice.') : L('Tabulku se nepodařilo vytvořit.'));
  };
  // a workshop shows its story, not the participant's lock, reminders or backups
  const workshop = FA_IN_WORKSHOP;
  const groups = [
    { h: 'Účet', rows: [
      { i: 'sprout', t: APP.user || L('Bez jména'), d: workshop ? L('Příběh z workshopu') : L('Změnit jméno'), raw: true, own: true, open: workshop || !real ? null : 'name' },
      { i: 'sun', t: L('Měsíční příjem'), d: kc(APP.income), raw: true, open: 'income' },
    ].concat(workshop ? [] : [{ i: 'shield', t: L('Zabezpečení'), d: secLabel, raw: true, open: 'security' }]) },
  ].concat([
    { h: 'Vědomé utrácení', rows: [
      { i: 'bulb', t: L('Jak to funguje'), d: L('Vysvětlení'), raw: true, open: 'guide' },
    ].concat(workshop ? [] : [
      { i: 'bell', t: L('Jemné připomínky'), d: remLabel, raw: true, open: 'reminders' },
      { i: 'phone', t: L('Na plochu telefonu'), d: faStandalone() ? L('Na ploše') : L('Návod'), raw: true, open: 'home' },
    ]) },
  ]);
  return (
    <div className="fa-screen">
      <ScreenHeader title={L('Více')} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {groups.map((grp, gi) => (
          <div key={gi}>
            <SectionLabel>{L(grp.h)}</SectionLabel>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {grp.rows.map((row, ri) => (
                <div key={ri} className="fa-row" style={{ borderTop: ri ? '1px solid var(--card-line)' : 'none', cursor: row.open ? 'pointer' : 'default' }}
                  role={row.open ? 'button' : undefined} tabIndex={row.open ? 0 : undefined}
                  onKeyDown={row.open ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet(row.open, e.currentTarget); } }) : undefined}
                  onClick={row.open ? (e => openSheet(row.open, e.currentTarget)) : undefined}>
                  <Medallion icon={row.i === 'bell' ? 'alert' : row.i} accent={['moss','honey','blush','sage'][ri % 4]} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* the app's words wrap; the person's own name keeps one line */}
                    <div style={{ fontFamily: 'var(--sans)', fontSize: 15, color: 'var(--ink)', fontWeight: 500, lineHeight: 1.3, ...(row.own ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : { overflowWrap: 'break-word' }) }}>{row.raw ? row.t : L(row.t)}</div>
                  </div>
                  <span style={{ fontFamily: 'var(--sans)', fontSize: 13, color: 'var(--ink-soft)', whiteSpace: 'nowrap', flexShrink: 0 }}>{row.raw ? row.d : L(row.d)}</span>
                  {row.open && <Icon name="chevron" size={16} stroke={1.8} color="var(--ink-faint)" />}
                </div>
              ))}
            </Card>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Vzhled')}</SectionLabel>
        <Card pad={14}>
          <div className="fa-lang">
            <button data-on={theme === 'lesní'} aria-pressed={theme === 'lesní'} onClick={() => setTheme('lesní')}>{L('Lesní klid')}</button>
            <button data-on={theme === 'kouzelnický'} aria-pressed={theme === 'kouzelnický'} onClick={() => setTheme('kouzelnický')}>{L('Kouzelnický')}</button>
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Poměry kategorií')}</SectionLabel>
        <RatioEditor ratios={ratios} setRatios={setRatios} />
      </div>

      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Jazyk')}</SectionLabel>
        <Card pad={14}>
          <div className="fa-lang">
            {FA_LANGS.map(l => (
              <button key={l.code} lang={l.code} data-on={lang === l.code} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>{l.name}</button>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Soukromí')}</SectionLabel>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <DataRow icon="shield" accent="sage" label={L('Jak chráníme tvoje data')}
            sub={L('Kde tvoje data jsou a co se nikam neposílá')} onClick={e => openSheet('safety', e.currentTarget)} />
        </Card>
      </div>

      {workshop ? (
      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Workshop')}</SectionLabel>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <DataRow icon="book" accent="sage" label={L('Pro lektora')} sub={L('Odkaz, QR kód, časový plán a otázky')} onClick={() => go && go('lektor')} />
          <div style={{ borderTop: '1px solid var(--card-line)' }}>
            <DangerRow label={L('Ukončit a smazat')} confirmLabel={L('Opravdu smazat workshop?')} onConfirm={endWorkshop} />
          </div>
        </Card>
      </div>
      ) : (
      <div style={{ marginTop: 18 }}>
        <SectionLabel>{L('Data')}</SectionLabel>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <DataRow icon="leaf" accent="moss" label={L('Zálohovat data do souboru')}
            sub={L('Data jsou jen v tomto prohlížeči. Záloha je pojistka i cesta na jiné zařízení.')} onClick={exportBackup} />
          <DataRow icon="key" accent="sage" label={L('Zálohovat s heslem')}
            sub={L('Zašifrovaná záloha, třeba do e-mailu nebo na sdílený disk')} onClick={e => openSheet('pwbackup', e.currentTarget)} border />
          <DataRow icon="sprout" accent="honey" label={L('Obnovit ze zálohy')}
            sub={L('Nahradí současná data obsahem souboru')} border
            onClick={e => { opener.current = e.currentTarget; if (fileRef.current) fileRef.current.click(); }} />
          <DataRow icon="table" accent="moss" label={L('Výdaje do tabulky')}
            sub={L('Soubor CSV pro Excel, Numbers nebo LibreOffice')} onClick={exportCsv} border />
          <div className="fa-row fa-remind-switch" style={{ borderTop: '1px solid var(--card-line)' }}>
            <Medallion icon="vault" accent="sage" size={36} />
            <div className="fa-inflation-text" style={{ flex: 1 }}>
              <span id="fa-remind-label" className="fa-inflation-label">{L('Připomínat zálohu')}</span>
              <span id="fa-remind-sub" className="fa-inflation-sub">{L('Na Přehledu, když záloha chybí nebo je starší než 30 dní')}</span>
            </div>
            <button type="button" role="switch" className="fa-switch" data-on={remindOn} aria-checked={remindOn ? 'true' : 'false'}
              aria-labelledby="fa-remind-label" aria-describedby="fa-remind-sub" onClick={toggleRemind}>
              <span className="fa-switch-knob" aria-hidden="true" />
            </button>
          </div>
          {real && (
            <div style={{ borderTop: '1px solid var(--card-line)' }}>
              <DangerRow label={L('Smazat všechna data')} confirmLabel={L('Opravdu smazat? Nejde vrátit')} onConfirm={resetAll} />
            </div>
          )}
        </Card>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={onImportFile} />
        {dataMsg && (
          <p role="status" style={{ fontFamily: 'var(--sans)', fontSize: 12.5, color: 'var(--ink-soft)', margin: '9px 6px 0', lineHeight: 1.45 }}>{dataMsg}</p>
        )}
      </div>
      )}

      <div style={{ textAlign: 'center', marginTop: 26, opacity: 0.7 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          <Icon name="leaf" size={15} stroke={1.7} />
          <span className="fa-footer-name" style={{ fontFamily: 'var(--serif)', fontSize: 15, color: 'var(--ink-soft)', fontStyle: 'italic' }}>Vědomé utrácení</span>
        </div>
        <div className="fa-footer-sub" style={{ fontFamily: 'var(--sans)', fontSize: 11, color: 'var(--ink-faint)', marginTop: 4, letterSpacing: 0.3 }}>{faLabel(L('Lesní klid'), L('Kouzelnický'))} · {Lf('verze {v}', { v: FA_VERSION })}</div>
      </div>

      <IncomeSheet open={sheet === 'income'} onClose={closeSheet} onChanged={refresh} demo={!real} />
      <NameSheet open={sheet === 'name'} onClose={closeSheet} onChanged={refresh} />
      <SecuritySheet open={sheet === 'security'} onClose={closeSheet} onChanged={refresh} />
      <RemindersSheet open={sheet === 'reminders'} onClose={closeSheet} onChanged={refresh} />
      <GuideSheet open={sheet === 'guide'} onClose={closeSheet} />
      <HomeScreenSheet open={sheet === 'home'} onClose={closeSheet} />
      <DataSafetySheet open={sheet === 'safety'} onClose={closeSheet} />
      <PasswordBackupSheet open={sheet === 'pwbackup'} onClose={closeSheet} />
      <PasswordRestoreSheet open={sheet === 'pwrestore'} text={locked} onClose={() => { setLocked(''); closeSheet(); }} />
    </div>
  );
}

// two-step destructive row (tap → arm → tap to confirm)
function DangerRow({ label, confirmLabel, onConfirm }) {
  const [armed, setArmed] = useS2(false);
  return (
    <div className="fa-row">
      <Medallion icon="alert" accent="blush" size={36} />
      <button type="button" className="fa-danger-btn" onClick={() => armed ? onConfirm() : setArmed(true)}>{armed ? confirmLabel : label}</button>
      {armed && <button type="button" className="fa-textbtn" onClick={() => setArmed(false)}>{L('Zrušit')}</button>}
      <Icon name="chevron" size={16} stroke={1.8} color="var(--ink-faint)" />
    </div>
  );
}

// plain action row inside a settings card (a real <button>)
function DataRow({ icon, accent, label, sub, onClick, border }) {
  return (
    <button type="button" className="fa-row fa-row-btn" onClick={onClick} style={{ borderTop: border ? '1px solid var(--card-line)' : 'none' }}>
      <Medallion icon={icon} accent={accent} size={36} />
      <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <span style={{ display: 'block', fontFamily: 'var(--sans)', fontSize: 15, color: 'var(--ink)', fontWeight: 500 }}>{label}</span>
        {sub && <span style={{ display: 'block', fontFamily: 'var(--sans)', fontSize: 12, color: 'var(--ink-soft)', marginTop: 2, lineHeight: 1.4 }}>{sub}</span>}
      </span>
      <Icon name="chevron" size={16} stroke={1.8} color="var(--ink-faint)" />
    </button>
  );
}

// editable 50/30/20 ratios — three steppers + live total
function RatioEditor({ ratios, setRatios }) {
  const cats = APP.categories;
  const total = cats.reduce((s, c) => s + (ratios[c.key] || 0), 0);
  const ok = total === 100;
  const set = (key, v) => { const n = Math.max(0, Math.min(100, Math.round(v))); setRatios({ ...ratios, [key]: n }); };
  return (
    <Card pad={16}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
        {cats.map(c => (
          <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <span style={{ width: 11, height: 11, borderRadius: 3, background: accentVar(c.accent), flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--sans)', fontSize: 14, color: 'var(--ink)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{L(c.name)}</span>
            <div className="fa-step">
              <button onClick={() => set(c.key, (ratios[c.key] || 0) - 5)} aria-label={Lf('Snížit – {n}', { n: L(c.name) })}>−</button>
              <span style={{ minWidth: 46, textAlign: 'center', fontFamily: 'var(--serif)', fontSize: 17, color: 'var(--ink)' }}>{ratios[c.key] || 0}&nbsp;%</span>
              <button onClick={() => set(c.key, (ratios[c.key] || 0) + 5)} aria-label={Lf('Zvýšit – {n}', { n: L(c.name) })}>+</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingTop: 13, borderTop: '1px solid var(--card-line)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'var(--sans)', fontSize: 13, fontWeight: 600, color: ok ? 'var(--moss-deep)' : 'var(--clay)' }}>
          <Icon name={ok ? 'check' : 'alert'} size={15} stroke={2} /> {L('Celkem')} {total}&nbsp;%
        </span>
        <button className="fa-textbtn" onClick={() => setRatios({ nutne: 50, budouci: 20, radost: 30 })}>{L('Obnovit 50 / 30 / 20')}</button>
      </div>
    </Card>
  );
}

Object.assign(window, { Cile, Tipy, Reflexe, Vice, RatioEditor, AddGoalForm, GoalCard, DangerRow, DataRow });
