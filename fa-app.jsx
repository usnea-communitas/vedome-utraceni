// fa-app.jsx — app shell: bottom nav, animated screen transitions,
// Tweaks panel, and mount.

const { useState: useA, useEffect: useAE, useRef: useAR } = React;

const NAV = [
  { key: 'prehled', label: 'Přehled', icon: 'home' },
  { key: 'plan',    label: 'Plán',    icon: 'plan' },
  { key: 'cile',    label: 'Cíle',    icon: 'mountain' },
  { key: 'tipy',    label: 'Tipy',    icon: 'bulb' },
  { key: 'reflexe', label: 'Reflexe', icon: 'book' },
  { key: 'vice',    label: 'Více',    icon: 'more' },
];
// in a workshop (?workshop=1) its tasks lead the navigation, in place of Tips
const NAV_WORKSHOP = [{ key: 'workshop', label: 'Workshop', icon: 'tasks' }].concat(NAV.filter(n => n.key !== 'tipy'));

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "lesní",
  "motion": "gentle",
  "card": "layered",
  "accent": "classic"
}/*EDITMODE-END*/;

// "Reduce motion" and Save-Data both keep the backdrop still; with Save-Data only
// its tiny preview loads. Both are read live.
function faMotionPrefs() {
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  return { reduce, saveData };
}
// a phone, a narrow window or the installed app: the app fills the window
function faIsBare() {
  const mq = q => !!(window.matchMedia && window.matchMedia(q).matches);
  return mq('(display-mode: standalone)') || window.navigator.standalone === true || mq('(max-width: 620px)');
}
// ?add=1: read once, then dropped from the address, so a reload does not open the sheet again
function faWantsAdd() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.get('add') !== '1' || FA_IN_WORKSHOP) return false;
    params.delete('add');
    const rest = params.toString();
    history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    return true;
  } catch (e) { return false; }
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  // a workshop opens on its tasks; the demo, on the Overview of its story
  const [screen, setScreen] = useA(FA_IN_WORKSHOP && !FA_DEMO ? 'workshop' : 'prehled');
  // English by default; a chosen language is kept in localStorage ('fa.lang') and restored on load
  const [lang, setLang] = useA(loadFaLang);
  const [entered, setEntered] = useA(false);
  const scrollRef = useAR(null);

  // A phone gets the whole window; a larger one gets the app as a column in the scene.
  // Decided before the first render, so nothing is drawn twice.
  const [bare, setBare] = useA(faIsBare);
  const [profile, setProfile] = useA(() => {
    faMigrateYearGoals(); faMigratePlan();
    // the demo starts its story at once (only into the workshop's own data)
    if (FA_DEMO && !loadFaProfile()) faStartWorkshop(FA_WORKSHOP_STORIES[0].id);
    return loadFaProfile();
  });
  const [locked, setLocked] = useA(() => !!(loadFaProfile() && loadFaSecurity()));
  const [theme, setTheme] = useA(() => { try { return faStorage.get('fa.theme') || TWEAK_DEFAULTS.theme; } catch (e) { return TWEAK_DEFAULTS.theme; } });
  const [ratios, setRatios] = useA(() => { try { return JSON.parse(faStorage.get('fa.ratios')) || { nutne: 50, budouci: 20, radost: 30 }; } catch (e) { return { nutne: 50, budouci: 20, radost: 30 }; } });
  // always open on the current month; the picker lets you look back or ahead
  const [month, setMonth] = useA(faCurrentMonth);
  const [expenses, setExpenses] = useA(loadFaExpenses);
  const [addOpen, setAddOpen] = useA(false);
  // an expense the add sheet offers filled in (a workshop task), else null
  const [addPreset, setAddPreset] = useA(null);
  const [addEdit, setAddEdit] = useA(null);     // a recorded expense opened for a change, else null
  const [listOpen, setListOpen] = useA(false);  // every expense of the month
  const backToList = useAR(false);
  // a closed sheet hands the keyboard focus back to what opened it
  const sheetOpener = useAR(null);
  const giveBack = () => {
    const el = sheetOpener.current;
    if (!el) return;
    setTimeout(() => { try { (el.isConnected ? el : document.querySelector(el.dataset.edit ? `[data-edit="${el.dataset.edit}"]` : '.fa-exp-all') || document.body).focus(); } catch (e) {} }, 0);
  };
  // the month may have turned while the app stayed open in the background: whoever
  // was looking at the current month keeps looking at the current month
  const nowMonth = useAR(faCurrentMonth());
  const catchUpMonth = () => {
    const now = faCurrentMonth(), was = nowMonth.current;
    if (now === was) return;
    nowMonth.current = now;
    setMonth(m => (m === was ? now : m));
  };
  useAE(() => {
    const onShow = () => { if (!document.hidden) catchUpMonth(); };
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', onShow);
    return () => { document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', onShow); };
  }, []);
  const openAdd = (preset) => { catchUpMonth(); setToast(null); sheetOpener.current = document.activeElement; setAddEdit(null); setAddPreset(preset || null); setAddOpen(true); };
  const openEdit = (e) => {
    if (!listOpen) sheetOpener.current = document.activeElement;
    backToList.current = listOpen;
    setListOpen(false); setAddPreset(null); setAddEdit(e); setAddOpen(true);
  };
  const closeAdd = () => {
    setAddOpen(false);
    if (backToList.current) { backToList.current = false; setListOpen('back'); } else giveBack();
  };
  const openList = (cat) => { setToast(null); sheetOpener.current = document.activeElement; setListOpen(typeof cat === 'string' ? cat : true); };
  const closeList = () => { setListOpen(false); giveBack(); };
  useAE(() => { saveFaExpenses(expenses); }, [expenses]);
  const saveExpense = (e) => {
    if (!addEdit) { addExpense(e, addPreset); return; }
    const before = expenses.find(x => x.ts === e.ts);
    if (!before || JSON.stringify(before) === JSON.stringify(e)) return;
    setExpenses(list => list.map(x => (x.ts === e.ts ? e : x)));
    setToast({ kind: 'edited', expense: e, before, at: Date.now() });
  };
  const addExpense = (e, preset) => {
    setExpenses(list => [...list, e]);
    // a wish from the shelf that was bought after all leaves it; Undo puts it back
    const wishes = preset && preset.wish ? loadFaWishes() : null;
    if (wishes) saveFaWishes(wishes.filter(w => w.id !== preset.wish));
    setToast({ kind: 'added', expense: e, wishes });
  };
  // money for "Future me" that goes into a goal: a deposit, never an expense as well
  const intoGoal = (id, amount, day) => {
    const goal = loadFaGoals().find(g => g.id === id), entry = faMoveGoalMoney(id, amount, day);
    if (!entry) return;
    setPlanVersion(v => v + 1);
    setToast({ kind: 'goal', entry, name: goal.name, at: entry.ts });
    if (faJustReached(id, entry)) setReached(id);
  };
  const pay = (p) => (p.goal ? intoGoal(p.goal.id, p.amount, faTodayIso()) : addExpense({ name: p.name, amount: p.amount, cat: p.cat, ts: Date.now(), day: faTodayIso() }));
  const addWish = (w) => { saveFaWishes(loadFaWishes().concat([w])); setPlanVersion(v => v + 1); setToast({ kind: 'wish', wish: w, at: w.id }); };
  const openPour = (to) => { setToast(null); sheetOpener.current = document.activeElement; setPouring(to); };
  // deleting offers Undo, which puts the exact expense back in its place
  const deleteExpense = (ts, fromKeyboard) => {
    const { list, undo } = faRemoveExpense(expenses, ts);
    if (!undo) return;
    setExpenses(list);
    setToast({ ...undo, focus: !!fromKeyboard });
  };
  const [toast, setToast] = useA(null);
  const [pouring, setPouring] = useA(null); // the vessel being topped up, true for any, else null
  const [reached, setReached] = useA(null); // the goal just reached, by id
  // the plan in one tap (Overview and Plan offer it while the month's plan is
  // empty); a change in version re-reads the stored plan
  const [planVersion, setPlanVersion] = useA(0);
  const applyDefaultPlan = (fromKeyboard) => {
    const before = faApplyDefaultPlan(month, ratios);
    setPlanVersion(v => v + 1);
    setToast({ kind: 'plan', month, ratios: { ...ratios }, before, at: Date.now(), focus: !!fromKeyboard });
  };
  const undoToast = (t) => {
    if (t.kind === 'goal') { faUndoGoalMoney(t.entry); setPlanVersion(v => v + 1); return; }
    if (t.kind === 'wish') { saveFaWishes(loadFaWishes().filter(w => w.id !== t.wish.id)); setPlanVersion(v => v + 1); return; }
    if (t.wishes) { saveFaWishes(t.wishes); setPlanVersion(v => v + 1); }
    if (t.kind === 'plan' || t.kind === 'pour') { faRestorePlans(t.before); setPlanVersion(v => v + 1); return; }
    setExpenses(list => faUndoExpense(list, t));
  };
  const [prefs, setPrefs] = useA(faMotionPrefs);
  useAE(() => {
    const update = () => setPrefs(faMotionPrefs());
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const conn = navigator.connection;
    if (mq && mq.addEventListener) mq.addEventListener('change', update);
    if (conn && conn.addEventListener) conn.addEventListener('change', update);
    return () => {
      if (mq && mq.removeEventListener) mq.removeEventListener('change', update);
      if (conn && conn.removeEventListener) conn.removeEventListener('change', update);
    };
  }, []);
  // Another tab or window of the app changed the data: show it here too, so a
  // change made here never writes over it (this tab keeps its expenses in memory).
  useAE(() => {
    const onStorage = (ev) => {
      if (ev.storageArea && ev.storageArea !== window.localStorage) return;
      if (ev.key != null && !ev.key.startsWith('fa.')) return;
      setExpenses(loadFaExpenses());
      setProfile(loadFaProfile());
      try { const r = JSON.parse(faStorage.get('fa.ratios')); if (r) setRatios(r); } catch (e) {}
      setPlanVersion(v => v + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // once there is something to lose, ask the browser to keep it (silently, where it does not prompt)
  useAE(() => { if (profile && !profile.demo) faKeepQuietly(); }, [profile, expenses.length > 0]);
  // the browser refused to store a change: say so instead of losing it silently
  const [storageErr, setStorageErr] = useA(false);
  useAE(() => {
    const onErr = () => setStorageErr(true);
    window.addEventListener('fa-storage-error', onErr);
    return () => window.removeEventListener('fa-storage-error', onErr);
  }, []);
  // the home-screen icon's shortcut (?add=1, manifest.webmanifest) opens a new
  // expense, once the app is unlocked; the parameter then leaves the address
  const wantsAdd = useAR(faWantsAdd());
  useAE(() => {
    if (!wantsAdd.current || !profile || locked) return;
    wantsAdd.current = false;
    openAdd(null);
  }, [profile, locked]);
  useAE(() => { try { faStorage.set('fa.theme', theme); } catch (e) {} }, [theme]);
  useAE(() => {
    saveFaLang(lang);
    try { document.documentElement.lang = lang; } catch (e) {}
  }, [lang]);
  // a split is stored once it is chosen or changed; opening the app (even locked by the
  // PIN) writes nothing, so the defaults never land in storage on their own
  const ratiosLoaded = useAR(true);
  useAE(() => {
    const first = ratiosLoaded.current;
    ratiosLoaded.current = false;
    try {
      const stored = faStorage.get('fa.ratios');
      if (first && stored == null) return;
      const value = JSON.stringify(ratios);
      if (stored !== value) faStorage.set('fa.ratios', value);
    } catch (e) {}
  }, [ratios]);
  useAE(() => {
    const check = () => {
      setBare(faIsBare());
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // entrance: resting DOM is visible; we briefly start hidden then release.
  // setTimeout (not rAF) so it fires even if the iframe is backgrounded.
  useAE(() => {
    setEntered(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const id = setTimeout(() => setEntered(true), 30);
    return () => clearTimeout(id);
  }, [screen]);

  // the tabs lie side by side in the scene: the new screen comes from its own side
  const tabs = (FA_IN_WORKSHOP ? NAV_WORKSHOP : NAV).map(n => n.key);
  const dir = useAR(0);
  const place = useAR(0);
  // The Reflection looks at a month of its own: the one waiting to be closed, or the one
  // the other screens show. Browsing the past there never moves the Overview.
  const [lookMonth, setLookMonth] = useA(null);
  const go = (key, at) => {
    if (key === 'reflexe' && (at || screen !== 'reflexe')) setLookMonth(at || (month === faCurrentMonth() && faClosableNow(expenses)) || month);
    if (key === screen) return;
    dir.current = Math.sign(tabs.indexOf(key) - tabs.indexOf(screen));
    setScreen(key);
  };
  if (tabs.includes(screen)) place.current = tabs.indexOf(screen) / (tabs.length - 1);
  const wide = useFaWide();

  // ── onboarding / data-mode handlers ──
  const finishOnboarding = (p) => {
    faSeedFreshUser(p);
    if (p.theme) setTheme(p.theme);
    setRatios(p.ratios);
    setExpenses([]);
    setProfile(loadFaProfile());
    setScreen('prehled');
  };
  const resetAll = () => {
    faResetAll();
    setExpenses([]);
    setToast(null);
    setRatios({ nutne: 50, budouci: 20, radost: 30 });
    setProfile(null);
    setScreen('prehled');
  };
  // workshop: a story seeds the workshop's own data; the end deletes it and
  // opens the app without ?workshop, on the participant's own data
  const startWorkshop = (id) => {
    if (!faStartWorkshop(id)) return;
    setRatios(faLoad('fa.ratios', { nutne: 50, budouci: 20, radost: 30 }));
    setExpenses(loadFaExpenses());
    setToast(null);
    setProfile(loadFaProfile());
    setScreen('workshop');
  };
  const endWorkshop = () => {
    faClearWorkshop();
    location.replace(location.pathname);
  };
  const loadDemo = () => {
    faLoadDemo();
    setExpenses([]);
    setToast(null);
    setProfile(loadFaProfile());
  };

  const isWizard = theme === 'kouzelnický';
  const still = prefs.reduce || prefs.saveData;
  // apply editable 50/30/20 ratios onto the shared data model before render
  const targets = faSplitIncome(APP.income, ratios);
  APP.categories.forEach(c => { if (ratios[c.key] != null) { c.targetPct = ratios[c.key]; c.target = targets[c.key]; } });
  // real-data mode: rewrite APP from the user's stores for the month shown (no-op for demo profile)
  const shown = screen === 'reflexe' ? lookMonth || month : month;
  const showMonth = screen === 'reflexe' ? setLookMonth : setMonth;
  faHydrate(ratios, shown);
  // then the month's expenses and goal deposits: they use up the plan, they never raise it
  const monthExpenses = expenses.filter(e => faExpenseMonth(e) === shown);
  applyFaExpenses(monthExpenses, faDepositsIn(shown));
  faDerive();
  setFaTheme(isWizard ? 'wizard' : 'forest');
  setFaLang(lang);

  // apply theme tweaks to the root
  const rootAttrs = {
    'data-theme': isWizard ? 'wizard' : 'forest',
    'data-card': t.card, 'data-accent': t.accent,
  };

  const Screen = { prehled: Prehled, plan: Plan, cile: Cile, tipy: Tipy, reflexe: Reflexe, vice: Vice, workshop: Workshop, lektor: WorkshopGuideScreen }[screen] || Prehled;

  const inner = (
    <div style={{ position: 'absolute', inset: 0 }}>
      {!profile && FA_IN_WORKSHOP ? (
        <WorkshopWelcome lang={lang} setLang={setLang} onStart={startWorkshop} />
      ) : !profile ? (
        <Onboarding onTheme={setTheme} onFinish={finishOnboarding} defaultRatios={ratios} initialTheme={theme} lang={lang} setLang={setLang} />
      ) : (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', zIndex: 1 }}
        {...(locked ? { inert: '', 'aria-hidden': 'true' } : {})}>
        {storageErr && <StorageAlert onClose={() => setStorageErr(false)} />}
        {FA_DEMO && <DemoBar onEnd={endWorkshop} />}
        {/* scrollable content */}
        <main ref={scrollRef} className="fa-scroll" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          <div className="fa-content">
            <div key={screen + '|' + shown + '|' + planVersion} className={'fa-stage' + (entered ? ' is-in' : '')} data-dir={dir.current}>
              <Screen go={go} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} ratios={ratios} setRatios={setRatios} month={shown} setMonth={showMonth} expenses={monthExpenses} deleteExpense={deleteExpense} allExpenses={expenses} onEditExpense={openEdit} onAllExpenses={openList} onToast={setToast} profile={profile} setProfile={setProfile} resetAll={resetAll} onDefaultPlan={applyDefaultPlan} onAdd={openAdd} endWorkshop={endWorkshop}
                onGoal={intoGoal} onPay={pay} onPour={openPour} onReached={setReached} onChanged={() => setPlanVersion(v => v + 1)} />
            </div>
          </div>
          {/* sync APP.month so static reads stay in step */}
          {(() => { APP.month = shown; return null; })()}
        </main>
        {/* add expense: floating + button & sheet */}
        {['prehled', 'plan', 'cile', 'workshop'].includes(screen) && <AddFab key={screen} scroller={scrollRef} onClick={() => openAdd(null)} />}
        <AddSheet open={addOpen} onClose={closeAdd} onSave={saveExpense} onGoal={intoGoal} onWish={addWish} expenses={expenses} month={shown} preset={addPreset} edit={addEdit} />
        <MonthExpensesSheet open={listOpen} onClose={closeList} expenses={monthExpenses} all={expenses} month={shown} onEdit={openEdit} onDelete={deleteExpense} />
        {pouring && <PourSheet to={pouring} month={shown} onClose={() => { setPouring(null); giveBack(); }}
          onPour={(plan, amount, to) => {
            let before = null;
            try { before = faStorage.get('fa.plans'); } catch (e) {}
            faSetPlanFor(shown, plan);
            setPlanVersion(v => v + 1);
            setToast({ kind: 'pour', before, amount, to, at: Date.now() });
          }} />}
        {reached && loadFaGoals().some(g => g.id === reached) && <GoalReached goal={loadFaGoals().find(g => g.id === reached)} onClose={() => setReached(null)}
          onPlant={goal => { setToast(null); saveFaGoals(loadFaGoals().map(g => (g.id === goal.id ? { ...g, done: faTodayIso() } : g))); setPlanVersion(v => v + 1); }} />}
        <FaToast toast={reached ? null : toast} onUndo={undoToast} onHide={() => setToast(null)} />
        {/* bottom nav */}
        <BottomNav items={FA_IN_WORKSHOP ? NAV_WORKSHOP : NAV} active={screen} go={go} lang={lang} />
      </div>
      )}
      {profile && locked && (
        <LockScreen security={loadFaSecurity()} userName={profile.name} onUnlock={() => setLocked(false)}
          onReset={() => { resetAll(); setLocked(false); }} />
      )}
    </div>
  );

  return (
    <div className="fa-root" data-bare={bare ? 'true' : 'false'} {...rootAttrs}>
      <SceneBackground wizard={isWizard} still={still || t.motion === 'off'} saveData={prefs.saveData} at={place.current} />
      {/* on a wide window the month (or the goals) stands large beside the app */}
      {wide && !locked && (
        <div className="fa-stage3d" id="fa-stage3d">
          {!profile ? <MoneyGlass wide parts={APP.categories.map(c => ({ key: c.key, name: L(c.name), accent: c.accent, share: c.targetPct, pct: c.targetPct, level: 1, note: '' }))} />
            : !['prehled', 'plan', 'cile'].includes(screen) && <MoneyGlass wide parts={faMonthGlass()} onPick={k => (k === 'free' ? go('plan') : openList(k))} />}
        </div>
      )}
      <div className={bare ? 'fa-bare' : 'fa-column'}>{inner}</div>

      <TweaksPanel>
        <TweakSection label={L('Téma')} />
        <TweakRadio label={L('Styl')} value={theme} options={['lesní', 'kouzelnický']} onChange={v => { setTheme(v); setTweak('theme', v); }} />
        <TweakSection label={L('Pozadí')} />
        <TweakRadio label={L('Pohyb')} value={t.motion} options={['off', 'gentle']} onChange={v => setTweak('motion', v)} />
        <TweakSection label={L('Atmosféra')} />
        <TweakRadio label={L('Karty')} value={t.card} options={['soft', 'layered']} onChange={v => setTweak('card', v)} />
        {!isWizard && <TweakRadio label={L('Akcent')} value={t.accent} options={['classic', 'blossom', 'amber']} onChange={v => setTweak('accent', v)} />}
        <TweakSection label={L('Data (náhled)')} />
        <TweakButton label={L('Načíst ukázková data')} onClick={loadDemo} />
        <TweakButton label={L('Smazat data → onboarding')} onClick={resetAll} />
      </TweaksPanel>
    </div>
  );
}

function BottomNav({ items, active, go, lang }) {
  // one marker slides under the active tab, so the eye follows where the app went
  const box = useAR(null);
  const [mark, setMark] = useA(null);
  React.useLayoutEffect(() => {
    const put = () => { const el = box.current && box.current.querySelector('[data-on="true"] .fa-tab-ico'); setMark(el ? el.offsetLeft : null); };
    put();
    window.addEventListener('resize', put);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(put);
    return () => window.removeEventListener('resize', put);
  }, [active, lang]);
  return (
    <nav className="fa-nav" aria-label={L('Hlavní navigace')}>
      <div className="fa-nav-inner" ref={box}>
        {mark != null && <span className="fa-tab-mark" style={{ transform: `translateX(${mark}px)` }} />}
        {items.map(n => {
          const on = active === n.key;
          return (
            <button key={n.key} className="fa-tab" data-on={on} aria-current={on ? 'page' : undefined} onClick={() => go(n.key)}>
              <span className="fa-tab-ico"><Icon name={n.icon} size={22} stroke={on ? 1.9 : 1.6} /></span>
              <span className="fa-tab-label">{L(n.label)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// shown when the browser refused to store a change (storage full or blocked)
function StorageAlert({ onClose }) {
  const [msg, setMsg] = useA('');
  return (
    <div className="fa-alert" role="alert">
      <Icon name="alert" size={18} stroke={2} />
      <div className="fa-alert-body">
        <p>{L('Poslední změnu se nepodařilo uložit: prohlížeč odmítl zápis. Bývá to plným úložištěm nebo zákazem ukládání dat webů v nastavení. Dokud to trvá, změny se neuloží.')}</p>
        <div className="fa-alert-actions">
          <button type="button" className="fa-ghostbtn" onClick={() => setMsg(faSaveBackup() ? L('Záloha se stáhla. Ulož si ji na bezpečné místo.') : L('Zálohu se nepodařilo vytvořit.'))}>{L('Zálohovat data do souboru')}</button>
          <button type="button" className="fa-textbtn" onClick={onClose}>{L('Zavřít')}</button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </div>
    </div>
  );
}

// If rendering ever fails (for example on damaged data), show a calm page that
// can still save the raw data to a file, restore a backup or start over,
// instead of a blank screen.
class FaErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null, armed: false, msg: '', locked: '', pw: '' }; this.file = React.createRef(); }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { try { console.error('Vědomé utrácení could not render', error, info && info.componentStack); } catch (e) {} }
  render() {
    if (!this.state.error) return this.props.children;
    const save = () => {
      const ok = faSaveBackup();
      this.setState({ msg: ok ? L('Záloha se stáhla. Ulož si ji na bezpečné místo.') : L('Zálohu se nepodařilo vytvořit.') });
    };
    // a backup replaces the damaged data; one with a password asks for it here
    const restored = (res) => {
      if (res.ok) { this.setState({ msg: L('Data obnovena. Načítám…'), locked: '', pw: '' }); setTimeout(() => location.reload(), 700); return; }
      this.setState({ msg: res.error === 'password' ? L('Heslo nesedí. Data zůstala beze změny.')
        : res.error === 'shape' ? L('Záloha je poškozená nebo upravená. Data zůstala beze změny.')
        : L('Tenhle soubor nevypadá jako záloha Vědomého utrácení.') });
    };
    const pick = (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        if (faBackupKind(text) === 'encrypted') { this.setState({ locked: text, pw: '', msg: '' }); return; }
        restored(faImportData(text));
      };
      reader.onerror = () => this.setState({ msg: L('Soubor se nepodařilo přečíst.') });
      reader.readAsText(f);
    };
    const unlock = async (e) => {
      e.preventDefault();
      restored(await faImportEncrypted(this.state.locked, this.state.pw));
    };
    const reset = () => {
      if (!this.state.armed) { this.setState({ armed: true }); return; }
      faResetAll();
      location.reload();
    };
    return (
      <div className="fa-crash" role="alert">
        <div className="fa-crash-card">
          <h1>{L('Něco se pokazilo')}</h1>
          <p>{L('Aplikace se nedokázala zobrazit, nejspíš kvůli poškozeným datům. Data jsou pořád v tomto prohlížeči. Nejdřív si je ulož do souboru, pak můžeš začít znovu.')}</p>
          <button className="fa-cta fa-cta-solid" onClick={save}>{L('Zálohovat data do souboru')}</button>
          <button className="fa-crash-restore" onClick={() => this.file.current && this.file.current.click()}>{L('Obnovit ze zálohy')}</button>
          <input ref={this.file} type="file" accept="application/json,.json" hidden onChange={pick} />
          {this.state.locked && (
            <form className="fa-crash-pw" onSubmit={unlock}>
              <label htmlFor="fa-crash-pw">{L('Heslo k záloze')}</label>
              <input id="fa-crash-pw" type="password" autoComplete="current-password" value={this.state.pw} onChange={e => this.setState({ pw: e.target.value })} />
              <button type="submit" className="fa-ghostbtn">{L('Obnovit data')}</button>
            </form>
          )}
          <button className="fa-crash-reset" onClick={reset}>{this.state.armed ? L('Opravdu smazat? Nejde vrátit') : L('Smazat data a začít znovu')}</button>
          <button className="fa-textbtn" onClick={() => location.reload()}>{L('Zkusit znovu')}</button>
          {this.state.msg && <p role="status">{this.state.msg}</p>}
        </div>
      </div>
    );
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(<FaErrorBoundary><App /></FaErrorBoundary>);
