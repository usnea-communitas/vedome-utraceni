// fa-guide.jsx — every feature explains itself once, where it is first met, and can be
// tried there on made-up numbers. The same explanations stay in More → How it works.
// A new feature needs an entry in FA_GUIDE and a <FirstTime id="…" /> beside it; the unit
// test guide.test.mjs checks that every entry is translated and placed somewhere.

const { useState: useGu } = React;

// ── things to try: the app's own jars, trees and rings on numbers of nobody ──
const faGuidePart = (key, share, level, over) => {
  const c = APP.categories.find(x => x.key === key);
  return { key, name: L(c.name), accent: c.accent, share, pct: Math.round(share), level: Math.max(0, Math.min(1, level)), note: '', over: !!over };
};
function GuideTry({ label, value, set, max, step = 1, says, accent, children }) {
  return (
    <div className="fa-try">
      <div className="fa-try-show">{children}</div>
      <label className="fa-try-move"><span>{label}</span>
        <input type="range" className="fa-range" min={0} max={max} step={step} value={value} aria-valuetext={says} style={{ ['--accent']: accentVar(accent) }} onChange={e => set(+e.target.value)} />
      </label>
      <p aria-live="polite">{says}</p>
    </div>
  );
}
function TryVessels() {
  const [day, setDay] = useGu(10);
  const joy = 1 - day / 27, over = day > 27;
  return (
    <GuideTry label={L('Posuň měsícem')} value={day} set={setDay} max={30} accent="blush"
      says={over ? L('Radost je přes plán a budoucí já plné.') : day > 25 ? L('Radost je skoro prázdná, budoucí já skoro plné.') : day < 4 ? L('Začátek měsíce: Radost je plná, budoucí já čeká.') : L('Radosti ubývá, budoucí já se plní.')}>
      <MoneyGlass own parts={[faGuidePart('radost', 60, joy, over), faGuidePart('budouci', 40, day / 30)]} />
    </GuideTry>
  );
}
function TryPlan() {
  const [joy, setJoy] = useGu(30);
  return (
    <GuideTry label={L('Přidej nebo uber Radosti')} value={joy} set={v => setJoy(Math.max(10, v))} max={50} step={5} accent="blush" says={Lf('Radost dostane {p} % příjmu.', { p: joy })}>
      <MoneyGlass own parts={[faGuidePart('nutne', 80 - joy, 1), faGuidePart('radost', joy, 1), faGuidePart('budouci', 20, 0.4)]} />
    </GuideTry>
  );
}
function TryPour() {
  const [v, setV] = useGu(0);
  return (
    <GuideTry label={L('Zkus přelít')} value={v} set={setV} max={20} accent="blush" says={v < 8 ? L('Radosti chybí. Vezmi jí kousek z Potřebného.') : L('Radost se vešla a součet zůstal stejný.')}>
      <MoneyGlass own parts={[faGuidePart('nutne', 60 - v, (30 - v) / (60 - v)), faGuidePart('radost', 40 + v, (v - 8) / (40 + v), v < 8)]} />
    </GuideTry>
  );
}
function TryTree() {
  const [pct, setPct] = useGu(35);
  return (
    <GuideTry label={L('Zkus přikládat')} value={pct} set={setPct} max={100} step={5} accent="honey" says={pct >= 100 ? L('Cíl je splněný a strom kvete.') : Lf('Naspořeno {p} % cíle.', { p: pct })}>
      <GoalForest goals={[{ id: 99007, name: '', accent: 'blush', saved: pct, target: 100 }]} height={2.3} />
    </GuideTry>
  );
}
const FA_TRY_SHARES = [0.08, 0.2, 0.14, 0.3, 0.05, 0.22, 0.26, 0.1, 0.18, 0.34, 0.2, 0.24];
function TryRings() {
  const [n, setN] = useGu(6);
  const rings = FA_TRY_SHARES.slice(0, Math.max(1, n)).map((share, i) => ({ month: String(i), share, band: { accent: ['honey', 'moss', 'sage', 'moss', 'blush', 'sage'][i % 6] } }));
  return (
    <GuideTry label={L('Zavírej měsíce')} value={Math.max(1, n)} set={setN} max={12} accent="moss" says={Lf('Zavřené měsíce: {n}', { n: rings.length })}>
      <RingsPicture rings={rings} id="fa-wood-try" box={92} />
    </GuideTry>
  );
}

// ── the explanations, in the order in which a person meets the features ──
const FA_GUIDE = [
  { id: 'nadoby', icon: 'sprout', accent: 'moss', title: 'Tohle jsou tvoje nádoby', Try: TryVessels, text: [
    'Každá část příjmu má svou. Čím víc peněz dostane v plánu, tím je širší.',
    'Hladina ukazuje, co v ní ještě zbývá. Budoucí já se naopak plní tím, co odložíš.',
    'Prázdná nádoba spí. Když je výdajů víc než v plánu, jen vykulí oči, nic zlého se neděje.'] },
  { id: 'zapis', icon: 'plus', accent: 'blush', title: 'Zapsat výdaj stačí ve dvou krocích', text: [
    'Napiš částku a klepni na nádobu, ze které šla. Název ani datum vyplňovat nemusíš.',
    'Hladina hned klesne. Kdyby to byl omyl, dole se na chvíli ukáže Vrátit zpět.'] },
  { id: 'plan', icon: 'plan', accent: 'honey', title: 'Plán určuje, jak jsou nádoby široké', Try: TryPlan, text: [
    'Rozděl příjem mezi Potřebné, Radost a Budoucí já. Součet každé části dá její nádobě šířku.',
    'Položky, které se opakují, se samy přenesou do dalšího měsíce.'] },
  { id: 'platby', icon: 'repeat', accent: 'sage', title: 'Pravidelné platby na jedno klepnutí', text: [
    'Nájem a další položky plánu, které platíš najednou, tu čekají, dokud je nezapíšeš.',
    'Které to jsou, si upravíš přes Vybrat platby.'] },
  { id: 'prelevani', icon: 'potion', accent: 'blush', title: 'Když jedna nádoba nestačí, přelij z jiné', Try: TryPour, text: [
    'Vyber kam, odkud a kolik. Jedna nádoba se rozšíří, druhá zúží a součet zůstane stejný.',
    'Příští měsíc začne zase podle původního plánu.'] },
  { id: 'policka', icon: 'star', accent: 'honey', title: 'Přání si tu do zítřka odpočine', text: [
    'Co nespěchá, nech den uležet. Pak se rozhodneš, jestli to pořídit, nebo nechat být.',
    'Všechno, co necháš být, se ti za celý rok sečte.'] },
  { id: 'strom', icon: 'mountain', accent: 'sage', title: 'Takhle roste strom tvého cíle', Try: TryTree, text: [
    'Tyč vedle stromu je celá cílová částka. Strom je vždycky tak vysoký, kolik z ní už máš.',
    'S každým vkladem povyroste, a když dosáhne vrcholu tyče, rozkvete.'] },
  { id: 'haj', icon: 'leaf', accent: 'moss', title: 'Háj pamatuje, co se povedlo', text: [
    'Splněný cíl sem přesadíš, aby uvolnil místo novým. Kdykoliv ho můžeš vrátit.'] },
  { id: 'letokruhy', icon: 'book', accent: 'honey', title: 'Každý zavřený měsíc je jeden letokruh', Try: TryRings, text: [
    'Na konci měsíce se ohlédneš, napíšeš si vzkaz na příště a měsíc zavřeš. Nic se tím nezamkne.',
    'Čím víc dostalo Budoucí já, tím je kruh širší. Barva připomíná, jak ti ten měsíc bylo.'] },
];

// ── what was already explained (fa.seen: a list of ids) ──
const loadFaSeen = () => faList(faLoad('fa.seen', [])).filter(x => typeof x === 'string');
function faSawGuide(id) { const seen = loadFaSeen(); if (!seen.includes(id)) faSave('fa.seen', seen.concat(id)); }

// words: without the thing to try, where the real one stands right below
function GuideBody({ g, words }) {
  return <React.Fragment>{g.text.map(t => <p key={t}>{L(t)}</p>)}{g.Try && !words && <g.Try />}</React.Fragment>;
}

// The explanation beside its feature until "Got it" is pressed. A screen shows one at a
// time: the first claims the turn and keeps it until the screen is left, so closing one
// never opens the next. A sheet lies over the screen and has its own turn (sheet).
// after: what stands in its place once it is gone; card: on a card of its own.
let faGuideTurn = null;
function FirstTime({ id, level = 3, sheet, card, after = null }) {
  const [open, setOpen] = useGu(false), me = React.useRef({}), spot = React.useRef(null);
  // a workshop is led by its facilitator; the demo has nobody to ask
  React.useLayoutEffect(() => {
    if ((FA_IN_WORKSHOP && !FA_DEMO) || loadFaSeen().includes(id) || (!sheet && faGuideTurn)) return undefined;
    if (!sheet) faGuideTurn = me.current;
    setOpen(true);
    return () => { if (faGuideTurn === me.current) faGuideTurn = null; };
  }, [id]);
  const g = FA_GUIDE.find(x => x.id === id), H = 'h' + level;
  if (!open) return <React.Fragment><span ref={spot} tabIndex={-1} className="fa-guide-spot" />{after}</React.Fragment>;
  const close = () => { faSawGuide(id); setOpen(false); setTimeout(() => { if (spot.current) spot.current.focus({ preventScroll: true }); }, 0); };
  const box = (
    <section className="fa-guide" data-guide={id} aria-labelledby={'fa-guide-' + id}>
      <H id={'fa-guide-' + id}>{L(g.title)}</H>
      <GuideBody g={g} words={sheet} />
      <div className="fa-guide-end">
        <button type="button" className="fa-ghostbtn" onClick={close}><Icon name="check" size={15} stroke={2.2} /> {L('Rozumím')}</button>
        <span>{L('Najdeš to i v nabídce Více: Jak to funguje.')}</span>
      </div>
    </section>
  );
  return card ? <Card pad={0} style={{ overflow: 'hidden', marginBottom: 20 }}>{box}</Card> : box;
}

// More → How it works: all of them, one open at a time
function GuideSheet({ open, onClose }) {
  const [at, setAt] = useGu(FA_GUIDE[0].id);
  return (
    <SettingsSheet open={open} title={L('Jak to funguje')} onClose={onClose}>
      <div className="fa-guide-list">
        {FA_GUIDE.map(g => (
          <div key={g.id} data-open={at === g.id}>
            <h3><button type="button" aria-expanded={at === g.id} onClick={() => setAt(at === g.id ? null : g.id)}>
              <Medallion icon={g.icon} accent={g.accent} size={34} /><span>{L(g.title)}</span>
              <Icon name="chevron" size={16} stroke={1.8} color="var(--ink-faint)" style={{ transform: at === g.id ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }} />
            </button></h3>
            {at === g.id && <div className="fa-guide"><GuideBody g={g} /></div>}
          </div>
        ))}
      </div>
    </SettingsSheet>
  );
}

Object.assign(window, { FA_GUIDE, loadFaSeen, faSawGuide, FirstTime, GuideSheet });
