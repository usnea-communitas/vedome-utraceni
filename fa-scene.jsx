// fa-scene.jsx — the place the app stands in: a beech wood in the morning (Forest Calm)
// or an astronomer's study at night (Wizard), one wide picture each. The tabs are places
// in that picture: moving to another tab moves the view along it, so the way back is
// always on the same side. Over it only a few drifting motes; with reduced motion the
// view does not slide and nothing drifts, with Save-Data only the 2 kB preview loads.

const FA_SCENES = { forest: 'assets/scene-forest', wizard: 'assets/scene-study' };

// the picture for this window (a phone never loads the wide one); the glass uses the same
function faSceneSrc(wizard) {
  const c = navigator.connection, tall = window.innerHeight * Math.min(window.devicePixelRatio || 1, 2);
  const size = c && c.saveData ? '-s' : tall > 1300 && window.innerWidth > 700 ? '' : '-m';
  return (wizard ? FA_SCENES.wizard : FA_SCENES.forest) + size + '.webp';
}

function SceneBackground({ wizard, still, saveData, at = 0 }) {
  const base = wizard ? FA_SCENES.wizard : FA_SCENES.forest;
  const src = faSceneSrc(wizard);
  const [ready, setReady] = React.useState(null);
  return (
    <div className="fa-scene" data-still={still ? 'true' : 'false'} aria-hidden="true">
      <div className="fa-scene-pan" style={{ ['--at']: at }}>
        <img key={base} className="fa-scene-img" src={base + '-s.webp'} alt="" decoding="async" />
        {!saveData && <img key={src} className="fa-scene-img" data-ready={ready === src} src={src} alt="" decoding="async" fetchpriority="low" onLoad={() => setReady(src)} />}
      </div>
      <div className="fa-scene-shade" />
      {!still && (
        <div className="fa-motes">{Array.from({ length: 9 }).map((_, i) => (
          <span key={i} className="fa-mote" style={{ left: (6 + i * 11.3) + '%', ['--s']: 2 + (i * 7 % 4) + 'px', animationDuration: 19 + (i * 5 % 13) + 's', animationDelay: -i * 4.7 + 's' }} />
        ))}</div>
      )}
    </div>
  );
}

// where an element lies in the backdrop's picture (offset and size, 0–1): the glass
// shows and mirrors the very place it stands in
function faSceneMap(el) {
  const im = document.querySelector('.fa-scene-img');
  if (!im) return [0.4, 0.3, 0.2, 0.2];
  const a = im.getBoundingClientRect(), b = el.getBoundingClientRect();
  return [(b.left - a.left) / a.width, (b.top - a.top) / a.height, b.width / a.width, b.height / a.height];
}

Object.assign(window, { SceneBackground, faSceneSrc, faSceneMap });
